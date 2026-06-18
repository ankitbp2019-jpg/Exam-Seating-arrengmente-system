import { useState } from 'react';

const SchedulePreview = ({ data, layout, onClose, onConfirm, loading }) => {
  const { schedules, totalStudents, branchGroups, summary } = data;
  const [selectedSchedule, setSelectedSchedule] = useState(0);
  
  const currentSchedule = schedules[selectedSchedule];
  const [defaultStudents, setDefaultStudents] = useState([]);
  const [manualDefaultInput, setManualDefaultInput] = useState('');

  const handleDefaultDragOver = (e) => {
    e.preventDefault();
  };

  const handleDefaultDrop = (e) => {
    e.preventDefault();
    // read text/plain data (roll number or JSON)
    const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text') || '';
    const cleaned = String(text).trim();
    if (!cleaned) return;
    // Avoid duplicates
    setDefaultStudents(prev => prev.includes(cleaned) ? prev : [...prev, cleaned]);
  };

  const addManualDefault = () => {
    const val = String(manualDefaultInput || '').trim();
    if (!val) return;
    setDefaultStudents(prev => prev.includes(val) ? prev : [...prev, val]);
    setManualDefaultInput('');
  };

  const removeDefault = (val) => {
    setDefaultStudents(prev => prev.filter(x => x !== val));
  };
  
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getSeatStatus = (row, col) => {
    const seatNumber = (row - 1) * layout.cols + col;
    const assignedSeats = currentSchedule?.layout?.assignedSeats || 0;
    
    if (seatNumber <= assignedSeats) {
      return 'assigned';
    }
    return 'empty';
  };

  const getSeatLabel = (row, col) => {
    const seatNumber = (row - 1) * layout.cols + col;
    return seatNumber;
  };

  return (
    <div className="modal-overlay preview-overlay" onClick={onClose}>
      <div className="modal-content preview-modal" onClick={e => e.stopPropagation()}>
        <div className="preview-header">
          <h2>Seating Layout Preview</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        
        <div className="preview-content">
          {/* Left Panel - Schedule List */}
          <div className="preview-sidebar">
            <h3>Exam Schedule Plan</h3>
            
            <div className="preview-summary">
              <div className="summary-item">
                <span className="label">Total Students:</span>
                <span className="value">{totalStudents}</span>
              </div>
              <div className="summary-item">
                <span className="label">Exam Dates:</span>
                <span className="value">{summary?.examDates || 0}</span>
              </div>
              <div className="summary-item">
                <span className="label">Sessions/Day:</span>
                <span className="value">{summary?.sessionsPerDay || 0}</span>
              </div>
              <div className="summary-item">
                <span className="label">Room Capacity:</span>
                <span className="value">{summary?.roomCapacity || 0}</span>
              </div>
            </div>
            
            <div className="schedule-list">
              {schedules.map((schedule, idx) => (
                <div 
                  key={idx}
                  className={`schedule-item ${selectedSchedule === idx ? 'active' : ''}`}
                  onClick={() => setSelectedSchedule(idx)}
                >
                  <div className="schedule-date">{formatDate(schedule.date)}</div>
                  <div className="schedule-session">{schedule.session}</div>
                  <div className="schedule-branches">
                    {schedule.branches?.map(b => b.branchCode).join(', ')}
                  </div>
                  <div className="schedule-stats">
                    {schedule.layout?.assignedSeats} students / {schedule.layout?.emptySeats} empty
                  </div>
                </div>
              ))}
            </div>
            
            {/* Default Student Drop Box */}
            <div
              className="default-student-box"
              onDragOver={handleDefaultDragOver}
              onDrop={handleDefaultDrop}
              aria-label="Default Student dropbox"
            >
              <div className="default-student-header">Default Student</div>
              <div className="default-student-instructions">Drop rejected roll numbers here or add manually</div>
              <div className="default-student-list">
                {defaultStudents.length === 0 && (
                  <div className="default-empty">No default students added</div>
                )}
                {defaultStudents.map((d) => (
                  <div key={d} className="default-item">
                    <span className="roll">{d}</span>
                    <button className="remove-default" onClick={() => removeDefault(d)}>Remove</button>
                  </div>
                ))}
              </div>

              <div className="default-add">
                <input value={manualDefaultInput} onChange={(e) => setManualDefaultInput(e.target.value)} placeholder="Enter roll number" />
                <button onClick={addManualDefault}>Add</button>
              </div>
            </div>
          </div>
          
          {/* Right Panel - 2D Grid Layout */}
          <div className="preview-main">
            {currentSchedule && (
              <>
                <div className="schedule-info">
                  <h4>
                    {formatDate(currentSchedule.date)} - {currentSchedule.session}
                  </h4>
                  <p className="room-name">{currentSchedule.layout?.roomName}</p>
                  <div className="branch-badges">
                    {currentSchedule.branches?.map((branch, idx) => (
                      <span key={idx} className="branch-badge">
                        {branch.branchCode} ({branch.studentCount} students)
                      </span>
                    ))}
                  </div>
                </div>
                
                <div className="seating-grid-container">
                  <div className="grid-legend">
                    <div className="legend-item">
                      <div className="legend-box assigned"></div>
                      <span>Assigned ({currentSchedule.layout?.assignedSeats})</span>
                    </div>
                    <div className="legend-item">
                      <div className="legend-box empty"></div>
                      <span>Empty ({currentSchedule.layout?.emptySeats})</span>
                    </div>
                  </div>
                  
                  <div className="seating-grid">
                    {/* Column Headers */}
                    <div className="grid-header-row">
                      <div className="corner-cell"></div>
                      {Array.from({ length: layout.cols }, (_, c) => (
                        <div key={`col-${c}`} className="col-header">
                          Col {c + 1}
                        </div>
                      ))}
                    </div>
                    
                    {/* Grid Rows */}
                    {Array.from({ length: layout.rows }, (_, r) => (
                      <div key={`row-${r}`} className="grid-row">
                        <div className="row-header">Row {r + 1}</div>
                        {Array.from({ length: layout.cols }, (_, c) => {
                          const status = getSeatStatus(r + 1, c + 1);
                          const seatNum = getSeatLabel(r + 1, c + 1);
                          return (
                            <div 
                              key={`seat-${r}-${c}`}
                              className={`grid-seat ${status}`}
                              title={`Seat ${seatNum}`}
                            >
                              {seatNum}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
                
                <div className="preview-actions">
                  <button 
                    className="confirm-btn"
                    onClick={onConfirm}
                    disabled={loading}
                  >
                    {loading ? 'Generating...' : '✓ Generate All Schedules'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SchedulePreview;
