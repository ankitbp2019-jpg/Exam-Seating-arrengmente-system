import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import { getExamPlan, updateExamPlan } from '../api/examPlanner.api';

const ExamScheduler = ({ branches, subjects, onNext, onBack, planId }) => {
  const { addToast } = useToast();
  
  // Multiple rooms configuration
  const [rooms, setRooms] = useState([
    { roomId: 'room-1', roomNumber: '101', block: 'A', rows: 6, cols: 8, sessions: ['morning'] }
  ]);
  const [defaultBlock, setDefaultBlock] = useState('A');
  const [globalSessions, setGlobalSessions] = useState(['morning']);
  const [showAllRooms, setShowAllRooms] = useState(false);
  
  // Auto scheduling
  const [planMode, setPlanMode] = useState('auto');
  const [autoGap, setAutoGap] = useState(3);
  const [startDate, setStartDate] = useState('');
  
  // Per-branch gap configuration
  const [branchGaps, setBranchGaps] = useState({});
  
  // Schedule data
  const [schedule, setSchedule] = useState({});

  // Load from database on mount
  useEffect(() => {
    const loadData = async () => {
      if (planId) {
        try {
          const response = await getExamPlan(planId);
          if (response.success && response.data?.plan) {
            const plan = response.data.plan;
            if (plan.rooms && plan.rooms.length > 0) {
              // Migrate old room data (roomName -> roomNumber) and add block if missing
              const migratedRooms = plan.rooms.map((room, idx) => ({
                ...room,
                roomId: room.roomId || `room-${Date.now()}-${idx}`,
                roomNumber: room.roomNumber || room.roomName || String(101 + idx).padStart(3, '0'),
                block: room.block || 'A'
              }));
              setRooms(migratedRooms);
            }
            if (plan.planMode) {
              setPlanMode(plan.planMode);
            }
            if (plan.gapDays) {
              setAutoGap(plan.gapDays);
            }
            if (plan.subjects && plan.subjects.length > 0) {
              const loadedSchedule = {};
              plan.subjects.forEach(subj => {
                if (subj.examDate) {
                  if (!loadedSchedule[subj.branchCode]) {
                    loadedSchedule[subj.branchCode] = {};
                  }
                  const branchSubjects = subjects[subj.branchCode] || [];
                  const matchingSubject = branchSubjects.find(s => s.code === subj.subjectCode);
                  if (matchingSubject) {
                    loadedSchedule[subj.branchCode][matchingSubject.id] = new Date(subj.examDate).toISOString().split('T')[0];
                  }
                }
              });
              setSchedule(loadedSchedule);
            }
          }
        } catch (error) {
          console.error('Failed to load from database:', error);
        }
      }
    };
    
    loadData();
  }, [planId]);

  // Auto-save schedule to database
  useEffect(() => {
    if (planId && Object.keys(schedule).length > 0) {
      const timeoutId = setTimeout(async () => {
        try {
          const planSubjects = [];
          Object.entries(schedule).forEach(([branchCode, subjectDates]) => {
            Object.entries(subjectDates).forEach(([subjectId, date]) => {
              const subject = subjects[branchCode]?.find(s => s.id.toString() === subjectId);
              if (subject && date) {
                planSubjects.push({
                  branchCode,
                  subjectCode: subject.code,
                  subjectName: subject.name,
                  examDate: new Date(date)
                });
              }
            });
          });
          
          await updateExamPlan(planId, { 
            subjects: planSubjects,
            rooms,
            planMode,
            gapDays: autoGap
          });
        } catch (error) {
          console.error('Failed to auto-save schedule:', error);
        }
      }, 3000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [schedule, rooms, planMode, autoGap, planId]);

  // Calculate total seats across all rooms per day
  const calculateTotalSeats = () => {
    return rooms.reduce((total, room) => {
      const roomCapacity = room.rows * room.cols;
      const roomSessions = room.sessions?.length || globalSessions.length || 1;
      return total + (roomCapacity * roomSessions);
    }, 0);
  };

  const seatsPerDay = calculateTotalSeats();

  // Get all scheduled dates with their student counts
  const getDateAnalysis = () => {
    const dateMap = {};
    
    Object.entries(schedule).forEach(([branchCode, subjectDates]) => {
      const branchData = branches.find(b => b.branchCode === branchCode);
      const studentCount = branchData?.totalStudents || 0;
      
      Object.entries(subjectDates).forEach(([subjectId, date]) => {
        if (!date) return;
        
        if (!dateMap[date]) {
          dateMap[date] = {
            date,
            totalStudents: 0,
            branches: [],
            subjects: []
          };
        }
        
        // Check if this branch is already on this date
        const existing = dateMap[date].branches.find(b => b.branchCode === branchCode);
        if (!existing) {
          dateMap[date].branches.push({
            branchCode,
            studentCount
          });
          dateMap[date].totalStudents += studentCount;
        }
        
        const subject = subjects[branchCode]?.find(s => s.id.toString() === subjectId);
        if (subject) {
          dateMap[date].subjects.push({
            branchCode,
            subjectCode: subject.code,
            subjectName: subject.name
          });
        }
      });
    });

    return Object.values(dateMap).sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  // Auto schedule with gaps - supports different gaps per branch
  const handleAutoSchedule = () => {
    if (!startDate) {
      addToast('Please select a start date', 'error');
      return;
    }

    const newSchedule = {};

    branches.forEach(branch => {
      let currentDate = new Date(startDate);
      const branchSubjects = subjects[branch.branchCode] || [];
      newSchedule[branch.branchCode] = {};
      
      // Get gap for this branch (use branch-specific or default)
      const branchGap = branchGaps[branch.branchCode] || autoGap;

      branchSubjects.forEach((subject, idx) => {
        const dateStr = currentDate.toISOString().split('T')[0];
        newSchedule[branch.branchCode][subject.id] = dateStr;
        
        // Add gap after each subject
        currentDate.setDate(currentDate.getDate() + branchGap);
      });
    });

    setSchedule(newSchedule);
    addToast('Auto-scheduled all subjects with branch gaps', 'success');
  };

  // Get next room number in series for a block
  const getNextRoomNumber = (block) => {
    const blockRooms = rooms.filter(r => r.block === block);
    if (blockRooms.length === 0) return '101';
    
    // Find the highest room number in this block
    const roomNums = blockRooms
      .map(r => parseInt(r.roomNumber) || 0)
      .filter(n => n > 0);
    
    const maxNum = roomNums.length > 0 ? Math.max(...roomNums) : 100;
    return String(maxNum + 1).padStart(3, '0');
  };

  // Add new room with series-wise number
  const addRoom = () => {
    const newRoomNumber = getNextRoomNumber(defaultBlock);
    const newRoomId = `room-${Date.now()}-${rooms.length + 1}`;
    setRooms([...rooms, {
      roomId: newRoomId,
      roomNumber: newRoomNumber,
      block: defaultBlock,
      rows: 6,
      cols: 8,
      sessions: [...globalSessions]
    }]);
  };

  // Remove room
  const removeRoom = (roomId) => {
    if (rooms.length > 1) {
      setRooms(rooms.filter(r => r.roomId !== roomId));
    }
  };

  // Update room
  const updateRoom = (roomId, updates) => {
    setRooms(rooms.map(room => 
      room.roomId === roomId ? { ...room, ...updates } : room
    ));
  };

  // Check if date has capacity for this branch
  const checkDateCapacity = (date, branchCode) => {
    const dateData = getDateAnalysis().find(d => d.date === date);
    const totalSeats = calculateTotalSeats();
    
    const branchData = branches.find(b => b.branchCode === branchCode);
    const studentsToAdd = branchData?.totalStudents || 0;
    
    // Check if this branch is already scheduled on this date
    if (dateData) {
      const existingBranchOnDate = dateData.branches.find(b => b.branchCode === branchCode);
      if (existingBranchOnDate) {
        return { 
          fits: false, 
          remaining: 0, 
          error: `${branchCode} already has an exam on this date` 
        };
      }
    }

    const currentlyUsed = dateData?.totalStudents || 0;
    const remaining = totalSeats - currentlyUsed;
    
    return { 
      fits: studentsToAdd <= remaining, 
      remaining,
      total: totalSeats,
      error: studentsToAdd > remaining ? `Only ${remaining} seats remaining across all rooms` : null
    };
  };

  // Update subject date
  const updateSubjectDate = (branchCode, subjectId, date) => {
    const check = checkDateCapacity(date, branchCode);
    
    if (!check.fits) {
      addToast(check.error, 'error');
      return;
    }

    setSchedule(prev => ({
      ...prev,
      [branchCode]: {
        ...prev[branchCode],
        [subjectId]: date
      }
    }));
  };

  // Clear all schedules
  const handleClear = () => {
    if (confirm('Clear all scheduled dates?')) {
      setSchedule({});
      addToast('Schedule cleared', 'info');
    }
  };

  const handleNext = () => {
    const unscheduled = [];
    branches.forEach(branch => {
      const branchSubjects = subjects[branch.branchCode] || [];
      branchSubjects.forEach(subject => {
        if (!schedule[branch.branchCode]?.[subject.id]) {
          unscheduled.push(`${branch.branchCode} - ${subject.code}`);
        }
      });
    });

    if (unscheduled.length > 0) {
      addToast(`Please schedule dates for: ${unscheduled.slice(0, 3).join(', ')}${unscheduled.length > 3 ? '...' : ''}`, 'error');
      return;
    }

    const analysis = getDateAnalysis();

    if (onNext) {
      onNext({ schedule, rooms, globalSessions, dateAnalysis: analysis, branches, subjects });
    }
  };

  const dateAnalysis = getDateAnalysis();

  return (
    <div className="student-entry-page">
      <div className="page-header">
        <h1>Step 3: Schedule Exam Dates</h1>
        <p>Assign dates to each subject with capacity checking</p>
      </div>

      <div className="scheduler-container">
        {/* Multiple Rooms Config */}
        <div className="config-card">
          <div className="rooms-header">
            <h3>Room Configuration ({rooms.length} rooms)</h3>
            <div className="default-block-selector">
              <label>New rooms in Block:</label>
              <select 
                value={defaultBlock} 
                onChange={(e) => setDefaultBlock(e.target.value)}
              >
                {['A','B','C','D','E','F','G','H','I','J'].map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>
          
          {/* Show only last 2 rooms */}
          {rooms.slice(-2).map((room, index) => {
            const actualIndex = rooms.indexOf(room);
            return (
              <div key={room.roomId} className="room-config-item">
                <div className="room-header">
                  <span className="room-number">Room {room.roomNumber}-{room.block}</span>
                  {rooms.length > 1 && (
                    <button 
                      className="remove-room-btn" 
                      onClick={() => removeRoom(room.roomId)}
                    >
                      ×
                    </button>
                  )}
                </div>
                
                <div className="config-grid">
                  <div className="form-group">
                    <label>Room Number</label>
                    <input
                      type="text"
                      maxLength="3"
                      value={room.roomNumber}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                        updateRoom(room.roomId, { roomNumber: val });
                      }}
                      placeholder="101"
                    />
                  </div>
                  <div className="form-group">
                    <label>Block</label>
                    <select
                      value={room.block}
                      onChange={(e) => updateRoom(room.roomId, { block: e.target.value })}
                    >
                      {['A','B','C','D','E','F','G','H','I','J'].map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Rows</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={room.rows}
                      onChange={(e) => updateRoom(room.roomId, { rows: parseInt(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Cols</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={room.cols}
                      onChange={(e) => updateRoom(room.roomId, { cols: parseInt(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Capacity</label>
                    <div className="capacity-value">
                      {room.rows * room.cols} seats
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          
          {/* View All Rooms Button (if more than 2) */}
          {rooms.length > 2 && (
            <button className="view-all-rooms-btn" onClick={() => setShowAllRooms(true)}>
              View All Rooms ({rooms.length})
            </button>
          )}
          
          {/* Add Room Button at Bottom */}
          <button className="add-room-btn bottom" onClick={addRoom}>+ Add Room</button>
          
          <div className="capacity-display total">
            <span>Total Capacity: <strong>{seatsPerDay}</strong> seats/day</span>
            <span className="rooms-count">({rooms.length} rooms)</span>
          </div>
        </div>

        {/* All Rooms Modal */}
        {showAllRooms && (
          <div className="rooms-modal-overlay" onClick={() => setShowAllRooms(false)}>
            <div className="rooms-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>All Rooms ({rooms.length})</h3>
                <button className="close-btn" onClick={() => setShowAllRooms(false)}>×</button>
              </div>
              <div className="rooms-list">
                {rooms.map((room, index) => (
                  <div key={room.roomId} className="room-config-item compact">
                    <div className="room-header">
                      <span className="room-number">Room {room.roomNumber}-{room.block}</span>
                      {rooms.length > 1 && (
                        <button 
                          className="remove-room-btn" 
                          onClick={() => removeRoom(room.roomId)}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    <div className="config-grid compact">
                      <div className="form-group">
                        <label>Room #</label>
                        <input
                          type="text"
                          maxLength="3"
                          value={room.roomNumber}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                            updateRoom(room.roomId, { roomNumber: val });
                          }}
                        />
                      </div>
                      <div className="form-group">
                        <label>Block</label>
                        <select
                          value={room.block}
                          onChange={(e) => updateRoom(room.roomId, { block: e.target.value })}
                        >
                          {['A','B','C','D','E','F','G','H','I','J'].map(b => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Rows</label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={room.rows}
                          onChange={(e) => updateRoom(room.roomId, { rows: parseInt(e.target.value) || 1 })}
                        />
                      </div>
                      <div className="form-group">
                        <label>Cols</label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={room.cols}
                          onChange={(e) => updateRoom(room.roomId, { cols: parseInt(e.target.value) || 1 })}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Auto/Manual Toggle */}
        <div className="plan-mode-card">
          <div className="plan-mode-toggle">
            <button 
              className={planMode === 'auto' ? 'active' : ''}
              onClick={() => setPlanMode('auto')}
            >
              Auto Schedule (Gap)
            </button>
            <button 
              className={planMode === 'manual' ? 'active' : ''}
              onClick={() => setPlanMode('manual')}
            >
              Manual Dates
            </button>
          </div>

          {planMode === 'auto' && (
            <div className="auto-controls">
              <div className="form-group">
                <label>Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label>Default Gap Between Exams (days)</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={autoGap}
                  onChange={(e) => setAutoGap(parseInt(e.target.value) || 1)}
                />
              </div>
              
              {/* Per-branch gap configuration */}
              {branches.length > 1 && (
                <div className="branch-gaps-section">
                  <h4>Branch-Specific Gaps (Optional)</h4>
                  {branches.map(branch => (
                    <div key={branch.branchCode} className="branch-gap-row">
                      <span className="branch-label">{branch.branchCode}:</span>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={branchGaps[branch.branchCode] || autoGap}
                        onChange={(e) => setBranchGaps(prev => ({
                          ...prev,
                          [branch.branchCode]: parseInt(e.target.value) || autoGap
                        }))}
                        placeholder={`Default: ${autoGap}`}
                      />
                      <span className="gap-label">days</span>
                    </div>
                  ))}
                </div>
              )}
              
              <button className="auto-schedule-btn" onClick={handleAutoSchedule}>
                Auto Schedule All
              </button>
            </div>
          )}
        </div>

        {/* Schedule Table */}
        <div className="schedule-table-card">
          <h3>Subject Schedule</h3>
          
          {branches.map(branch => {
            const branchSubjects = subjects[branch.branchCode] || [];
            return (
              <div key={branch.branchCode} className="branch-schedule">
                <div className="branch-schedule-header">
                  <span className="branch-name">{branch.branchCode}</span>
                  <span className="student-count">{branch.totalStudents} students</span>
                </div>
                
                <div className="subject-date-list">
                  {branchSubjects.map(subject => {
                    const currentDate = schedule[branch.branchCode]?.[subject.id];
                    const check = currentDate ? checkDateCapacity(currentDate, branch.branchCode) : null;
                    
                    return (
                      <div key={subject.id} className="subject-date-row">
                        <span className="subject-info">
                          <span className="subject-code">{subject.code}</span>
                          <span className="subject-name">{subject.name}</span>
                        </span>
                        <div className="date-input-wrapper">
                          <input
                            type="date"
                            value={currentDate || ''}
                            onChange={(e) => updateSubjectDate(branch.branchCode, subject.id, e.target.value)}
                            className={currentDate && !check?.fits ? 'error' : ''}
                          />
                          {currentDate && check && (
                            <span className={`capacity-badge ${check.fits ? 'fits' : 'overflow'}`}>
                              {check.fits ? `✓ ${check.remaining} left` : `✗ ${check.error}`}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Date Analysis */}
        {dateAnalysis.length > 0 && (
          <div className="analysis-card">
            <h3>Date Analysis</h3>
            <div className="date-list">
              {dateAnalysis.map(dateData => (
                <div 
                  key={dateData.date} 
                  className={`date-item ${dateData.totalStudents > seatsPerDay ? 'overflow' : ''}`}
                >
                  <span className="date">{dateData.date}</span>
                  <span className="student-count">
                    {dateData.totalStudents} / {seatsPerDay} students
                  </span>
                  <span className="branch-list">
                    {dateData.branches.map(b => b.branchCode).join(', ')}
                  </span>
                  {dateData.totalStudents > seatsPerDay && (
                    <span className="overflow-warning">OVERFLOW!</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="page-footer">
        <div className="total-summary">
          <span>Scheduled Dates: <strong>{dateAnalysis.length}</strong></span>
          <button className="clear-btn" onClick={handleClear}>Clear All</button>
        </div>
        <div className="footer-actions">
          <button className="back-btn" onClick={onBack}>
            ← Back
          </button>
          <button 
            className="next-btn"
            onClick={handleNext}
          >
            Next: Preview →
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExamScheduler;
