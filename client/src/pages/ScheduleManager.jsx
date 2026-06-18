import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import { 
  getSchedules, 
  deleteSchedule,
  planBranchBasedSchedules,
  checkScheduleCapacity,
  generateBranchBasedSchedules 
} from '../api/schedule.api';
import SchedulePreview from '../components/SchedulePreview';

const ScheduleManager = () => {
  const { addToast } = useToast();
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  
  // Planning mode: 'auto' or 'manual'
  const [planMode, setPlanMode] = useState('auto');
  
  // Branch entries - each entry is one branch from one college
  const [branchEntries, setBranchEntries] = useState([]);
  
  // Form state
  const [formData, setFormData] = useState({
    startDate: '',
    gapDays: 3,
    sessions: ['morning'],
    roomConfig: {
      roomName: 'A101',
      rows: 6,
      cols: 8
    },
    manualDates: []
  });

  // Temporary entry being added
  const [newEntry, setNewEntry] = useState({
    branchCode: 'CS',
    collegeCode: 'TEST',
    year: '24',
    studentCount: 60
  });

  useEffect(() => {
    fetchSchedules();
  }, []);

  const fetchSchedules = async () => {
    try {
      setLoading(true);
      const response = await getSchedules();
      setSchedules(response.data?.data?.schedules || []);
    } catch (error) {
      addToast('Failed to load schedules', 'error');
    } finally {
      setLoading(false);
    }
  };

  const addBranchEntry = () => {
    if (!newEntry.branchCode || !newEntry.collegeCode) {
      addToast('Branch code and college code are required', 'error');
      return;
    }
    
    setBranchEntries(prev => [...prev, {
      ...newEntry,
      id: Date.now(),
      branchCode: newEntry.branchCode.toUpperCase(),
      collegeCode: newEntry.collegeCode.toUpperCase()
    }]);
    
    // Clear form but keep college code for convenience
    setNewEntry(prev => ({
      ...prev,
      branchCode: '',
      studentCount: 60
    }));
  };

  const removeBranchEntry = (id) => {
    setBranchEntries(prev => prev.filter(e => e.id !== id));
  };

  // Group entries by branch code for display
  const getGroupedByBranch = () => {
    const groups = {};
    branchEntries.forEach(entry => {
      if (!groups[entry.branchCode]) {
        groups[entry.branchCode] = {
          branchCode: entry.branchCode,
          colleges: [],
          totalStudents: 0
        };
      }
      groups[entry.branchCode].colleges.push(entry);
      groups[entry.branchCode].totalStudents += parseInt(entry.studentCount) || 0;
    });
    return Object.values(groups);
  };

  const getTotalStudents = () => {
    return branchEntries.reduce((sum, e) => sum + (parseInt(e.studentCount) || 0), 0);
  };

  const checkCapacity = async () => {
    if (branchEntries.length === 0) {
      addToast('Please add at least one branch entry', 'error');
      return null;
    }

    try {
      const response = await checkScheduleCapacity({
        branches: branchEntries.map(e => ({
          branchCode: e.branchCode,
          collegeCode: e.collegeCode,
          studentCount: parseInt(e.studentCount) || 0
        })),
        roomConfig: formData.roomConfig,
        sessions: formData.sessions
      });
      
      return response.data?.data;
    } catch (error) {
      addToast('Capacity check failed', 'error');
      return null;
    }
  };

  const handlePreviewPlan = async () => {
    if (branchEntries.length === 0) {
      addToast('Please add at least one branch entry', 'error');
      return;
    }

    if (planMode === 'auto' && !formData.startDate) {
      addToast('Please select a start date', 'error');
      return;
    }

    // First check capacity
    const capacity = await checkCapacity();
    if (!capacity) return;

    if (!capacity.isViable) {
      addToast(`Capacity issue: ${capacity.branchAnalysis.find(b => !b.fitsInOneDay)?.branchCode} requires ${capacity.branchAnalysis.find(b => !b.fitsInOneDay)?.requiredDays} days`, 'error');
    }

    try {
      setLoading(true);
      
      const planParams = {
        branches: branchEntries.map(e => ({
          branchCode: e.branchCode,
          collegeCode: e.collegeCode,
          year: e.year,
          studentCount: parseInt(e.studentCount) || 0
        })),
        roomConfig: formData.roomConfig,
        sessions: formData.sessions,
        autoCalculate: planMode === 'auto',
        gapDays: parseInt(formData.gapDays) || 3
      };

      if (planMode === 'auto') {
        planParams.startDate = formData.startDate;
      } else {
        planParams.manualDates = formData.manualDates.filter(d => d);
      }

      const response = await planBranchBasedSchedules(planParams);
      const plan = response.data?.data;

      if (plan) {
        setPreviewData(plan);
        setShowPreview(true);
        
        if (plan.summary?.warnings?.length > 0) {
          plan.summary.warnings.forEach(w => addToast(w.message, 'warning'));
        }
      }
    } catch (error) {
      addToast(error.message || 'Failed to create plan', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSchedules = async () => {
    try {
      setLoading(true);
      
      const params = {
        branches: branchEntries.map(e => ({
          branchCode: e.branchCode,
          collegeCode: e.collegeCode,
          year: e.year,
          studentCount: parseInt(e.studentCount) || 0
        })),
        roomConfig: formData.roomConfig,
        sessions: formData.sessions,
        autoCalculate: planMode === 'auto',
        gapDays: parseInt(formData.gapDays) || 3,
        strictMode: false
      };

      if (planMode === 'auto') {
        params.startDate = formData.startDate;
      } else {
        params.manualDates = formData.manualDates.filter(d => d);
      }

      const response = await generateBranchBasedSchedules(params);
      const result = response.data?.data;

      if (result) {
        addToast(`Generated ${result.summary?.generatedCount || 0} schedules`, 'success');
        if (result.skipped?.length > 0) {
          addToast(`Skipped ${result.skipped.length} (already exist)`, 'warning');
        }
        setShowCreateModal(false);
        setShowPreview(false);
        fetchSchedules();
      }
    } catch (error) {
      addToast(error.message || 'Failed to generate schedules', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSchedule = async (id) => {
    if (!confirm('Are you sure you want to delete this schedule?')) return;
    
    try {
      await deleteSchedule(id);
      addToast('Schedule deleted', 'success');
      fetchSchedules();
    } catch (error) {
      addToast('Failed to delete schedule', 'error');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const groupedBranches = getGroupedByBranch();

  return (
    <div className="schedule-manager">
      <div className="schedule-header">
        <h1>Branch-Based Exam Scheduler</h1>
        <p>Same branch = Same exam day (across all colleges) • Capacity-aware planning</p>
        <button 
          className="generate-btn"
          onClick={() => setShowCreateModal(true)}
        >
          + Plan New Exam Schedule
        </button>
      </div>

      {/* Schedules Grid */}
      <div className="schedules-section">
        <h2>Scheduled Exams</h2>
        
        {loading ? (
          <div className="loading">Loading schedules...</div>
        ) : schedules.length === 0 ? (
          <div className="empty-state">
            <p>No schedules found.</p>
            <button onClick={() => setShowCreateModal(true)}>
              Create Your First Schedule
            </button>
          </div>
        ) : (
          <div className="schedules-grid">
            {schedules.map((schedule) => (
              <div key={schedule._id} className="schedule-card">
                <div className="schedule-card-header">
                  <h3>{formatDate(schedule.date)}</h3>
                  <span className={`session-badge ${schedule.session}`}>
                    {schedule.session?.charAt(0).toUpperCase() + schedule.session?.slice(1)}
                  </span>
                </div>
                
                <div className="college-info">
                  <strong>College:</strong> {schedule.collegeCode}
                </div>
                
                <div className="branches-list">
                  <strong>Branches ({schedule.branches?.length || 0}):</strong>
                  <div className="branch-tags">
                    {schedule.branches?.map((branch, idx) => (
                      <span key={idx} className="branch-tag">
                        {branch.branchCode}
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="schedule-actions">
                  <button 
                    className="view-btn"
                    onClick={() => window.location.href = `/generator?scheduleId=${schedule._id}`}
                  >
                    Generate Seating
                  </button>
                  <button 
                    className="delete-btn"
                    onClick={() => handleDeleteSchedule(schedule._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content modal-large" onClick={e => e.stopPropagation()}>
            <h2>Plan Branch-Based Exam Schedule</h2>
            
            <div className="schedule-form-grid">
              {/* Left Column - Branch Entry Form */}
              <div className="form-section">
                <h3>Add Branch Entries</h3>
                <p className="section-help">Same branch students take exam together</p>
                
                <div className="entry-form">
                  <div className="form-row">
                    <div className="form-group">
                      <label>Branch</label>
                      <select
                        value={newEntry.branchCode}
                        onChange={(e) => setNewEntry({...newEntry, branchCode: e.target.value})}
                      >
                        <option value="">Select Branch</option>
                        <option value="CS">CS - Computer Science</option>
                        <option value="EC">EC - Electronics</option>
                        <option value="ME">ME - Mechanical</option>
                        <option value="CE">CE - Civil</option>
                        <option value="AI">AI - Artificial Intelligence</option>
                        <option value="EE">EE - Electrical</option>
                        <option value="IT">IT - Information Tech</option>
                        <option value="CH">CH - Chemical</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>College</label>
                      <select
                        value={newEntry.collegeCode}
                        onChange={(e) => setNewEntry({...newEntry, collegeCode: e.target.value})}
                      >
                        <option value="">Select College</option>
                        <option value="0537">0537-(SISTEC-R)</option>
                        <option value="0536">0536-(SISTEC-E)</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="form-row">
                    <div className="form-group">
                      <label>Year</label>
                      <select
                        value={newEntry.year}
                        onChange={(e) => setNewEntry({...newEntry, year: e.target.value})}
                      >
                        <option value="25">25 (2025-26)</option>
                        <option value="24">24 (2024-25)</option>
                        <option value="23">23 (2023-24)</option>
                        <option value="22">22 (2022-23)</option>
                        <option value="21">21 (2021-22)</option>
                        <option value="26">26 (2026-27)</option>
                      </select>
                    </div>
                    
                    <div className="form-group">
                      <label>Students</label>
                      <input
                        type="number"
                        value={newEntry.studentCount}
                        onChange={(e) => setNewEntry({...newEntry, studentCount: parseInt(e.target.value) || 0})}
                        min="1"
                      />
                    </div>
                  </div>
                  
                  <button 
                    type="button" 
                    className="add-entry-btn"
                    onClick={addBranchEntry}
                  >
                    + Add Entry
                  </button>
                </div>
                
                {/* Added Entries List */}
                <div className="entries-list">
                  <h4>Added Entries ({branchEntries.length})</h4>
                  {branchEntries.length === 0 ? (
                    <p className="no-entries">No entries added yet</p>
                  ) : (
                    branchEntries.map(entry => (
                      <div key={entry.id} className="entry-item">
                        <span className="entry-branch">{entry.branchCode}</span>
                        <span className="entry-college">{entry.collegeCode}</span>
                        <span className="entry-count">{entry.studentCount} students</span>
                        <button 
                          className="remove-entry-btn"
                          onClick={() => removeBranchEntry(entry.id)}
                        >
                          ×
                        </button>
                      </div>
                    ))
                  )}
                </div>
                
                {/* Grouped by Branch Summary */}
                {groupedBranches.length > 0 && (
                  <div className="grouped-summary">
                    <h4>Grouped by Branch</h4>
                    {groupedBranches.map(group => (
                      <div key={group.branchCode} className="group-item">
                        <span className="group-branch">{group.branchCode}</span>
                        <span className="group-colleges">{group.colleges.length} colleges</span>
                        <span className="group-students">{group.totalStudents} students</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              {/* Middle Column - Date Planning */}
              <div className="form-section">
                <h3>Date Planning</h3>
                
                <div className="plan-mode-toggle">
                  <button 
                    className={planMode === 'auto' ? 'active' : ''}
                    onClick={() => setPlanMode('auto')}
                  >
                    Auto Gap
                  </button>
                  <button 
                    className={planMode === 'manual' ? 'active' : ''}
                    onClick={() => setPlanMode('manual')}
                  >
                    Manual Dates
                  </button>
                </div>
                
                {planMode === 'auto' ? (
                  <>
                    <div className="form-group">
                      <label>Start Date</label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({...formData, startDate: e.target.value})}
                      />
                    </div>
                    
                    <div className="form-group">
                      <label>Gap Between Exams (days)</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={formData.gapDays}
                        onChange={(e) => setFormData({...formData, gapDays: parseInt(e.target.value) || 3})}
                      />
                    </div>
                  </>
                ) : (
                  <div className="manual-dates">
                    <p className="section-help">Enter dates for each branch exam</p>
                    {groupedBranches.map((group, idx) => (
                      <div key={group.branchCode} className="form-group">
                        <label>{group.branchCode} Exam Date</label>
                        <input
                          type="date"
                          value={formData.manualDates[idx] || ''}
                          onChange={(e) => {
                            const newDates = [...formData.manualDates];
                            newDates[idx] = e.target.value;
                            setFormData({...formData, manualDates: newDates});
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="form-group">
                  <label>Sessions</label>
                  <div className="checkbox-group">
                    {['morning', 'afternoon', 'evening'].map(session => (
                      <label key={session} className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={formData.sessions.includes(session)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setFormData({...formData, sessions: [...formData.sessions, session]});
                            } else {
                              setFormData({...formData, sessions: formData.sessions.filter(s => s !== session)});
                            }
                          }}
                        />
                        {session.charAt(0).toUpperCase() + session.slice(1)}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              
              {/* Right Column - Room Configuration */}
              <div className="form-section">
                <h3>Room Configuration</h3>
                
                <div className="form-group">
                  <label>Room Name</label>
                  <input
                    type="text"
                    value={formData.roomConfig.roomName}
                    onChange={(e) => setFormData({
                      ...formData, 
                      roomConfig: {...formData.roomConfig, roomName: e.target.value}
                    })}
                  />
                </div>
                
                <div className="form-row">
                  <div className="form-group">
                    <label>Rows</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={formData.roomConfig.rows}
                      onChange={(e) => setFormData({
                        ...formData, 
                        roomConfig: {...formData.roomConfig, rows: parseInt(e.target.value) || 1}
                      })}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label>Columns</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={formData.roomConfig.cols}
                      onChange={(e) => setFormData({
                        ...formData, 
                        roomConfig: {...formData.roomConfig, cols: parseInt(e.target.value) || 1}
                      })}
                    />
                  </div>
                </div>
                
                <div className="capacity-summary">
                  <div className="layout-stat">
                    <span className="stat-label">Seats per Session:</span>
                    <span className="stat-value">{formData.roomConfig.rows * formData.roomConfig.cols}</span>
                  </div>
                  <div className="layout-stat">
                    <span className="stat-label">Total per Day:</span>
                    <span className="stat-value">
                      {formData.roomConfig.rows * formData.roomConfig.cols * formData.sessions.length}
                    </span>
                  </div>
                  <div className="layout-stat">
                    <span className="stat-label">Total Students:</span>
                    <span className={`stat-value ${getTotalStudents() > (formData.roomConfig.rows * formData.roomConfig.cols * formData.sessions.length * groupedBranches.length) ? 'error' : 'success'}`}>
                      {getTotalStudents()}
                    </span>
                  </div>
                  <div className="layout-stat">
                    <span className="stat-label">Unique Branches:</span>
                    <span className="stat-value">{groupedBranches.length}</span>
                  </div>
                </div>
                
                {groupedBranches.length > 0 && (
                  <div className="branch-capacity-check">
                    <h4>Branch Capacity Check</h4>
                    {groupedBranches.map(group => {
                      const seatsPerDay = formData.roomConfig.rows * formData.roomConfig.cols * formData.sessions.length;
                      const fits = group.totalStudents <= seatsPerDay;
                      return (
                        <div key={group.branchCode} className={`capacity-item ${fits ? 'fits' : 'overflow'}`}>
                          <span>{group.branchCode}:</span>
                          <span>{group.totalStudents} / {seatsPerDay} seats</span>
                          <span className="status">{fits ? '✓' : '✗'}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            
            <div className="form-actions">
              <button type="button" onClick={() => setShowCreateModal(false)}>
                Cancel
              </button>
              <button 
                type="button" 
                className="preview-btn"
                onClick={handlePreviewPlan}
                disabled={branchEntries.length === 0 || loading}
              >
                Preview Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreview && previewData && (
        <SchedulePreview 
          data={previewData}
          layout={formData.roomConfig}
          onClose={() => setShowPreview(false)}
          onConfirm={handleGenerateSchedules}
          loading={loading}
        />
      )}
    </div>
  );
};

export default ScheduleManager;
