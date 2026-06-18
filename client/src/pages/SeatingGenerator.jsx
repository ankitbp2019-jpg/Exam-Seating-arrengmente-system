import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/Toast';
import './SeatingGenerator.css';

const SeatingGenerator = () => {
  const { getAuthHeaders } = useAuth();
  const { showToast } = useToast();
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  // State
  const [schedules, setSchedules] = useState([]);
  const [selectedSchedule, setSelectedSchedule] = useState('');
  const [availableBranches, setAvailableBranches] = useState([]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [seatingStyle, setSeatingStyle] = useState('sequential');
  const [roomCapacity, setRoomCapacity] = useState(60);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedData, setGeneratedData] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  // Seating style options
  const seatingStyles = [
    { value: 'sequential', label: 'Sequential (Row by Row)', description: 'Fill seats left to right, top to bottom' },
    { value: 'alternating', label: 'Alternating (Zigzag)', description: 'Alternate direction per row to prevent adjacent seating' },
    { value: 'chessboard', label: 'Chessboard (Separated)', description: 'Skip adjacent seats for maximum separation' }
  ];

  // Fetch schedules on mount
  useEffect(() => {
    fetchSchedules();
    fetchBranches();
  }, []);

  const fetchSchedules = async () => {
    try {
      const response = await fetch(`${API_URL}/schedules`, {
        headers: getAuthHeaders()
      });
      const data = await response.json();
      if (data.success) {
        setSchedules(data.data.schedules || []);
      }
    } catch (error) {
      console.error('Error fetching schedules:', error);
      showToast('Failed to load schedules', 'error');
    }
  };

  const fetchBranches = async () => {
    try {
      const response = await fetch(`${API_URL}/students/branches`, {
        headers: getAuthHeaders()
      });
      const data = await response.json();
      if (data.success) {
        setAvailableBranches(data.data.branches || []);
      }
    } catch (error) {
      console.error('Error fetching branches:', error);
    }
  };

  const handleBranchToggle = (branch) => {
    setSelectedBranches(prev =>
      prev.includes(branch)
        ? prev.filter(b => b !== branch)
        : [...prev, branch]
    );
  };

  const selectAllBranches = () => {
    setSelectedBranches(availableBranches);
  };

  const clearBranches = () => {
    setSelectedBranches([]);
  };

  const handleGenerate = async () => {
    if (!selectedSchedule) {
      showToast('Please select a schedule', 'error');
      return;
    }

    if (selectedBranches.length === 0) {
      showToast('Please select at least one branch', 'error');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch(`${API_URL}/seating-arrangements/auto-generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({
          scheduleId: selectedSchedule,
          selectedBranches,
          seatingStyle,
          roomCapacity
        })
      });

      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'Failed to generate seating arrangement');
      }

      setGeneratedData(data.data);
      setShowPreview(true);
      showToast('Seating arrangement generated successfully!', 'success');
    } catch (error) {
      showToast(error.message, 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const selectedScheduleData = schedules.find(s => s._id === selectedSchedule);
  const studentCount = selectedScheduleData?.totalStudents || 0;
  const roomsNeeded = Math.ceil(studentCount / roomCapacity);

  return (
    <div className="seating-generator-page">
      <div className="generator-container">
        <h1 className="page-title">Seating Generator - Phase 2</h1>
        <p className="page-subtitle">Auto-generate optimized seating arrangements for exams</p>

        {!showPreview ? (
          <div className="generation-panel">
            {/* Schedule Selection */}
            <div className="form-section">
              <h2>Step 1: Select Exam Schedule</h2>
              <div className="form-group">
                <label htmlFor="schedule-select">Schedule:</label>
                <select
                  id="schedule-select"
                  value={selectedSchedule}
                  onChange={(e) => {
                    setSelectedSchedule(e.target.value);
                    setSelectedBranches([]);
                  }}
                  className="form-input"
                >
                  <option value="">-- Choose Schedule --</option>
                  {schedules.map(schedule => (
                    <option key={schedule._id} value={schedule._id}>
                      {schedule.title} - {schedule.totalStudents || 0} students
                    </option>
                  ))}
                </select>
              </div>

              {selectedScheduleData && (
                <div className="schedule-info">
                  <div className="info-item">
                    <span className="label">Total Students:</span>
                    <span className="value">{studentCount}</span>
                  </div>
                  <div className="info-item">
                    <span className="label">Exams:</span>
                    <span className="value">{selectedScheduleData.exams?.length || 0}</span>
                  </div>
                  <div className="info-item">
                    <span className="label">Branches:</span>
                    <span className="value">{selectedScheduleData.branches?.length || 0}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Branch Selection */}
            <div className="form-section">
              <h2>Step 2: Select Branches</h2>
              <div className="branch-actions">
                <button onClick={selectAllBranches} className="btn-action">
                  Select All
                </button>
                <button onClick={clearBranches} className="btn-action">
                  Clear All
                </button>
              </div>
              <div className="branch-checkboxes">
                {availableBranches.map(branch => (
                  <label key={branch} className="branch-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedBranches.includes(branch)}
                      onChange={() => handleBranchToggle(branch)}
                    />
                    <span>{branch}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Seating Style Selection */}
            <div className="form-section">
              <h2>Step 3: Choose Seating Style</h2>
              <div className="seating-style-options">
                {seatingStyles.map(style => (
                  <label key={style.value} className="style-option">
                    <input
                      type="radio"
                      name="seatingStyle"
                      value={style.value}
                      checked={seatingStyle === style.value}
                      onChange={(e) => setSeatingStyle(e.target.value)}
                    />
                    <div className="style-content">
                      <strong>{style.label}</strong>
                      <small>{style.description}</small>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Room Configuration */}
            <div className="form-section">
              <h2>Step 4: Room Configuration</h2>
              <div className="room-config">
                <div className="config-item">
                  <label htmlFor="room-capacity">Room Capacity:</label>
                  <input
                    id="room-capacity"
                    type="number"
                    min="20"
                    max="200"
                    value={roomCapacity}
                    onChange={(e) => setRoomCapacity(parseInt(e.target.value))}
                    className="form-input"
                  />
                </div>
                <div className="config-stats">
                  <div className="stat-box">
                    <span className="stat-label">Students to Accommodate:</span>
                    <span className="stat-value">{studentCount}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Rooms Needed:</span>
                    <span className="stat-value highlight">{roomsNeeded}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Avg per Room:</span>
                    <span className="stat-value">{roomsNeeded > 0 ? Math.ceil(studentCount / roomsNeeded) : 0}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Generate Button */}
            <div className="form-section button-section">
              <button
                onClick={handleGenerate}
                disabled={!selectedSchedule || selectedBranches.length === 0 || isGenerating}
                className="btn-generate"
              >
                {isGenerating ? 'Generating...' : '🎯 Generate Seating Arrangement'}
              </button>
            </div>
          </div>
        ) : (
          /* Preview Section */
          <div className="preview-panel">
            <div className="preview-header">
              <h2>✅ Seating Arrangement Generated</h2>
              <button
                onClick={() => setShowPreview(false)}
                className="btn-back"
              >
                ← Back to Generation
              </button>
            </div>

            {/* Summary Statistics */}
            <div className="summary-section">
              <h3>Summary Statistics</h3>
              <div className="summary-grid">
                <div className="summary-card">
                  <span className="summary-label">Total Exams</span>
                  <span className="summary-value">{generatedData?.statistics?.totalExams || 0}</span>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Total Students</span>
                  <span className="summary-value">{generatedData?.totalStudents || 0}</span>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Total Rooms</span>
                  <span className="summary-value">{generatedData?.totalRooms || 0}</span>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Avg Students/Room</span>
                  <span className="summary-value">
                    {generatedData?.totalRooms ? Math.ceil(generatedData.totalStudents / generatedData.totalRooms) : 0}
                  </span>
                </div>
              </div>
            </div>

            {/* Branch Statistics */}
            {generatedData?.statistics?.branchStats && (
              <div className="branch-stats-section">
                <h3>Branch-wise Distribution</h3>
                <div className="branch-stats-grid">
                  {Object.entries(generatedData.statistics.branchStats).map(([branch, stats]) => (
                    <div key={branch} className="branch-stat-card">
                      <div className="branch-code">{branch}</div>
                      <div className="stat-row">
                        <span className="stat-name">Students:</span>
                        <span className="stat-val">{stats.count}</span>
                      </div>
                      <div className="stat-row">
                        <span className="stat-name">Exams:</span>
                        <span className="stat-val">{stats.exams}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Arrangements Details */}
            <div className="arrangements-section">
              <h3>Exam Arrangements</h3>
              <div className="arrangements-list">
                {generatedData?.arrangements?.map((arr, idx) => (
                  <div key={idx} className="arrangement-card">
                    <div className="arrangement-header">
                      <div className="exam-info">
                        <strong>{arr.subject}</strong>
                        <span className="code">{arr.subjectCode}</span>
                      </div>
                      <div className="exam-meta">
                        <span className="date">{arr.examDate}</span>
                        <span className="time">{arr.examTime}</span>
                        <span className="branch">{arr.branch}</span>
                      </div>
                    </div>
                    <div className="arrangement-stats">
                      <div className="stat">
                        <span>Students:</span>
                        <strong>{arr.totalStudents}</strong>
                      </div>
                      <div className="stat">
                        <span>Rooms:</span>
                        <strong>{arr.totalRooms}</strong>
                      </div>
                      <div className="stat">
                        <span>Seating Style:</span>
                        <strong>{arr.seatingStyle}</strong>
                      </div>
                    </div>
                    <div className="room-breakdown">
                      <strong>Rooms:</strong>
                      <div className="rooms-list">
                        {arr.rooms?.map((room, ridx) => (
                          <span key={ridx} className="room-badge">
                            {room.roomNumber} ({room.allocatedSeats}↑)
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="action-section">
              <button className="btn-primary">💾 Save Arrangement</button>
              <button className="btn-primary">📥 Download PDF</button>
              <button className="btn-secondary" onClick={() => setShowPreview(false)}>
                Regenerate
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SeatingGenerator;
