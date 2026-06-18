import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import './SeatingLookup.css';

const SeatingLookup = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rollNumber, setRollNumber] = useState(searchParams.get('rollNumber') || '');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [selectedExam, setSelectedExam] = useState(null);

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

  useEffect(() => {
    const queryRoll = searchParams.get('rollNumber');
    if (queryRoll) {
      handleSearch(queryRoll);
    }
  }, [searchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!rollNumber.trim()) return;
    setSearchParams({ rollNumber: rollNumber.trim() });
    handleSearch(rollNumber.trim());
  };

  const handleSearch = async (queryRoll) => {
    setLoading(true);
    setError('');
    setResults(null);
    setSelectedExam(null);

    try {
      const res = await fetch(`${API_URL}/public/lookup/${encodeURIComponent(queryRoll)}`);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Lookup failed. Student roll number not found.');
      }

      if (data.success && data.data.totalExams > 0) {
        setResults(data.data);
        setSelectedExam(data.data.assignments[0]); // default to first exam
      } else {
        throw new Error('No active seating arrangements found for this roll number.');
      }
    } catch (err) {
      setError(err.message || 'An error occurred during search.');
    } finally {
      setLoading(false);
    }
  };

  // Helper to get group colors (matching SeatingPreview)
  const getGroupColor = (groupKey) => {
    if (!groupKey) return '#e2e8f0';
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', 
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
      '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D5A6BD',
      '#A9DFBF', '#F9E79F', '#D7BDE2', '#AED6F1', '#FAD7A0'
    ];
    let hash = 0;
    for (let i = 0; i < groupKey.length; i++) {
      const char = groupKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return colors[Math.abs(hash) % colors.length];
  };

  // Build room grid seats matching dimensions
  const renderRoomGrid = (exam) => {
    const { rows, cols } = exam.roomConfig;
    const seatGrid = Array(rows).fill(null).map(() => Array(cols).fill(null));

    // Populate seat grid
    exam.allRoomSeats.forEach(seat => {
      if (seat.row <= rows && seat.col <= cols) {
        seatGrid[seat.row - 1][seat.col - 1] = seat;
      }
    });

    return (
      <div className="lookup-room-grid">
        <div className="room-front">👤 INSTRUCTORS / FRONT OF CLASS</div>
        <div className="lookup-grid-scroll">
          <div className="lookup-grid-body">
            {seatGrid.map((row, rowIndex) => (
              <div key={rowIndex} className="lookup-row">
                {row.map((seat, colIndex) => {
                  const isMySeat = seat && seat.rollNumber.toUpperCase() === exam.rollNumber.toUpperCase();
                  const seatNo = seat ? seat.seatNumber : `${exam.roomNumber}-R${rowIndex + 1}C${colIndex + 1}`;
                  const branchKey = seat ? `${seat.branchCode}-${seat.collegeCode || 'N/A'}` : '';
                  const groupColor = seat ? getGroupColor(seat.branchCode) : '#f1f5f9';

                  return (
                    <div 
                      key={colIndex} 
                      className={`lookup-seat-box ${isMySeat ? 'highlighted-my-seat' : seat ? 'occupied' : 'empty'}`}
                      style={{
                        backgroundColor: isMySeat ? undefined : (seat ? groupColor : 'rgba(255,255,255,0.03)')
                      }}
                      title={seat ? `${seat.rollNumber} (${seat.branchCode})` : 'Empty Seat'}
                    >
                      <span className="seat-num">{seatNo.split('-').pop()}</span>
                      {seat && (
                        <>
                          <span className="roll-hint">{seat.rollNumber.slice(-4)}</span>
                          <span className="branch-hint">{seat.branchCode}</span>
                        </>
                      )}
                      {isMySeat && <div className="seat-pulse-ring"></div>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="seating-lookup-page">
      <div className="lookup-wrapper">
        <div className="lookup-header">
          <h1 className="glowing-text">📍 Seating arrangement Finder</h1>
          <p>Find your exam room, date, session, and exact seat number instantly</p>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="lookup-search-form">
          <input
            type="text"
            placeholder="Enter Roll Number (e.g. 0537CS231001)"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            className="lookup-search-input"
            disabled={loading}
          />
          <button type="submit" className="lookup-search-btn" disabled={loading}>
            {loading ? 'Searching...' : 'Find My Seat'}
          </button>
        </form>

        {error && <div className="lookup-error-msg">⚠️ {error}</div>}

        {results && (
          <div className="lookup-results-section">
            <div className="student-badge">
              👨‍🎓 Student: <strong>{results.rollNumber}</strong> ({results.totalExams} exam schedules found)
            </div>

            <div className="lookup-layout-grid">
              {/* Left Column: Scheduled Exams List */}
              <div className="exams-panel">
                <h3>Exam Schedules</h3>
                <div className="exam-cards-list">
                  {results.assignments.map((exam, idx) => {
                    const isSelected = selectedExam === exam;
                    const examDate = new Date(exam.date).toLocaleDateString('en-IN', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    });

                    return (
                      <div 
                        key={idx} 
                        onClick={() => setSelectedExam(exam)}
                        className={`exam-card ${isSelected ? 'active' : ''}`}
                      >
                        <div className="card-top">
                          <span className="subject-code">{exam.subjectCode}</span>
                          <span className="exam-session">{exam.session.toUpperCase()}</span>
                        </div>
                        <h4 className="subject-name">{exam.subjectName}</h4>
                        <div className="card-bottom">
                          <span className="exam-date">{examDate}</span>
                          <span className="room-name">Room: <strong>{exam.roomNumber}</strong></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Visual Layout & Seating Card */}
              {selectedExam && (
                <div className="visuals-panel">
                  <div className="seating-ticket-card">
                    <h3 className="ticket-title">Your Assigned Seat Ticket</h3>
                    <div className="ticket-body">
                      <div className="ticket-item">
                        <span className="lbl">SUBJECT</span>
                        <span className="val">{selectedExam.subjectName} ({selectedExam.subjectCode})</span>
                      </div>
                      <div className="ticket-item">
                        <span className="lbl">DATE & SESSION</span>
                        <span className="val">
                          {new Date(selectedExam.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} • {selectedExam.session.toUpperCase()}
                        </span>
                      </div>
                      <div className="ticket-row-split">
                        <div className="ticket-item">
                          <span className="lbl">ROOM</span>
                          <span className="valHighlight">{selectedExam.roomNumber}</span>
                        </div>
                        <div className="ticket-item">
                          <span className="lbl">SEAT NUMBER</span>
                          <span className="valHighlight yellow">{selectedExam.seatNumber}</span>
                        </div>
                      </div>
                      <div className="ticket-row-split">
                        <div className="ticket-item">
                          <span className="lbl">ROW</span>
                          <span className="val">{selectedExam.row}</span>
                        </div>
                        <div className="ticket-item">
                          <span className="lbl">COLUMN</span>
                          <span className="val">{selectedExam.col}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="room-layout-card">
                    <h3>Room Seating Map</h3>
                    <p className="room-layout-subtitle">
                      Your seat is highlighted in glowing gold. Find it relative to the instructor's desk.
                    </p>
                    {renderRoomGrid(selectedExam)}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SeatingLookup;
