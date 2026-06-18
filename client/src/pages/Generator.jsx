import { useState } from 'react';
import { useToast } from '../components/Toast';
import SeatingGrid from '../components/SeatingGrid';
import { generateSeating } from '../api/seating.api';

// Utility: Generate enrollment numbers from range
// Format: {collegeCode(4)}{branchCode(2)}{year(2)}{roll(4 with +1000 offset)}
// Example: 0537CS231001 (college=0537, branch=CS, year=23, roll=1001)
const generateEnrollments = (collegeCode, branchCode, year, startRoll, endRoll) => {
  const students = [];
  const yearSuffix = year.toString().slice(-2);
  const formattedBranch = branchCode.toUpperCase();
  
  for (let roll = parseInt(startRoll); roll <= parseInt(endRoll); roll++) {
    // Add +1000 offset to roll number (so 1 becomes 1001, 17 becomes 1017)
    const rollWithOffset = roll + 1000;
    const rollStr = rollWithOffset.toString().padStart(4, '0');
    // Format: collegeCode + branchCode + year + roll(4 digits with offset)
    const enrollment = `${collegeCode}${formattedBranch}${yearSuffix}${rollStr}`;
    students.push({
      enrollment,
      collegeCode,
      branchCode: formattedBranch,
      year,
      rollNumber: roll,
      rollWithOffset
    });
  }
  
  return students;
};

const Generator = () => {
  const { addToast } = useToast();
  
  // Branch form state
  const [branchForm, setBranchForm] = useState({
    collegeCode: '',
    branchCode: '',
    year: '',
    startRoll: '',
    endRoll: ''
  });
  
  // Room form state
  const [roomForm, setRoomForm] = useState({
    roomNumber: '',
    rows: '',
    cols: ''
  });
  
  // Stored data
  const [branches, setBranches] = useState([]);
  const [rooms, setRooms] = useState([]);
  
  // Result state
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [idCounter, setIdCounter] = useState(1);

  // Generate unique ID
  const generateId = () => {
    const count = idCounter;
    setIdCounter(prev => prev + 1);
    return `${Date.now()}-${count}`;
  };

  // Handle branch form changes
  const handleBranchChange = (e) => {
    const { name, value } = e.target;
    setBranchForm(prev => ({ ...prev, [name]: value }));
  };

  // Handle room form changes
  const handleRoomChange = (e) => {
    const { name, value } = e.target;
    setRoomForm(prev => ({ ...prev, [name]: value }));
  };

  // Add branch to list
  const addBranch = () => {
    if (!branchForm.collegeCode || !branchForm.branchCode || !branchForm.year || 
        !branchForm.startRoll || !branchForm.endRoll) {
      addToast('Please fill all branch fields', 'error');
      return;
    }
    
    if (parseInt(branchForm.startRoll) > parseInt(branchForm.endRoll)) {
      addToast('Start roll must be less than or equal to end roll', 'error');
      return;
    }
    
    // Check for duplicate branch
    const isDuplicateBranch = branches.some(b => 
      b.collegeCode === branchForm.collegeCode && 
      b.branchCode === branchForm.branchCode && 
      b.year === branchForm.year
    );
    
    if (isDuplicateBranch) {
      addToast('This branch already exists', 'error');
      return;
    }
    
    const newBranch = {
      id: generateId(),
      ...branchForm,
      studentCount: parseInt(branchForm.endRoll) - parseInt(branchForm.startRoll) + 1
    };
    
    setBranches(prev => [...prev, newBranch]);
    setBranchForm({ collegeCode: '', branchCode: '', year: '', startRoll: '', endRoll: '' });
    addToast('Branch added successfully', 'success');
  };

  // Add room to list
  const addRoom = () => {
    if (!roomForm.roomNumber || !roomForm.rows || !roomForm.cols) {
      addToast('Please fill all room fields', 'error');
      return;
    }
    
    // Check for duplicate room
    const isDuplicateRoom = rooms.some(r => r.roomNumber === roomForm.roomNumber);
    
    if (isDuplicateRoom) {
      addToast('This room already exists', 'error');
      return;
    }
    
    const newRoom = {
      id: generateId(),
      ...roomForm,
      capacity: parseInt(roomForm.rows) * parseInt(roomForm.cols)
    };
    
    setRooms(prev => [...prev, newRoom]);
    setRoomForm({ roomNumber: '', rows: '', cols: '' });
    addToast('Room added successfully', 'success');
  };

  // Remove branch
  const removeBranch = (id) => {
    setBranches(prev => prev.filter(b => b.id !== id));
    addToast('Branch removed', 'info');
  };

  // Remove room
  const removeRoom = (id) => {
    setRooms(prev => prev.filter(r => r.id !== id));
    addToast('Room removed', 'info');
  };

  // Generate seating arrangement
  const handleGenerate = async () => {
    if (branches.length === 0) {
      addToast('Please add at least one branch', 'error');
      return;
    }
    
    if (rooms.length === 0) {
      addToast('Please add at least one room', 'error');
      return;
    }
    
    // Capacity check
    const totalStudents = branches.reduce((sum, b) => sum + b.studentCount, 0);
    const totalCapacity = rooms.reduce((sum, r) => sum + r.capacity, 0);
    
    if (totalStudents > totalCapacity) {
      addToast(`Not enough seats! Need ${totalStudents} but have ${totalCapacity}`, 'error');
      return;
    }
    
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      // Generate all students from branches
      let allStudents = [];
      
      branches.forEach(branch => {
        const branchStudents = generateEnrollments(
          branch.collegeCode,
          branch.branchCode,
          branch.year,
          branch.startRoll,
          branch.endRoll
        );
        allStudents = [...allStudents, ...branchStudents];
      });
      
      // Call API for each room
      const results = [];
      
      for (const room of rooms) {
        const seatingData = {
          roomNumber: room.roomNumber,
          rows: parseInt(room.rows),
          columns: parseInt(room.cols),
          students: allStudents.map(s => s.enrollment),
          totalStudents: allStudents.length
        };
        
        const generatedSeating = await generateSeating(seatingData);
        results.push({
          room: room.roomNumber,
          seating: generatedSeating
        });
      }
      
      setResult({
        totalStudents: allStudents.length,
        totalRooms: rooms.length,
        rooms: results
      });
      
      addToast(`Generated seating for ${allStudents.length} students across ${rooms.length} rooms`, 'success');
    } catch (err) {
      setError('Failed to generate seating arrangement');
      addToast('Failed to generate seating arrangement', 'error');
      console.error('Error generating seating:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSeating = (updatedData) => {
    console.log('Saving seating arrangement:', updatedData);
    addToast('Seating arrangement updated', 'success');
  };

  return (
    <div className="generator">
      <div className="generator-header">
        <h1>Seating Arrangement Generator</h1>
        <p>Add branches and rooms to generate optimized seating</p>
      </div>

      <div className="generator-content">
        {/* Branch Form Section */}
        <div className="form-section">
          <h2>Add Branch</h2>
          <div className="branch-form">
            <div className="form-row">
              <div className="form-group">
                <label>College Code</label>
                <input
                  type="text"
                  name="collegeCode"
                  value={branchForm.collegeCode}
                  onChange={handleBranchChange}
                  placeholder="e.g., 0187"
                  maxLength="4"
                />
              </div>
              <div className="form-group">
                <label>Branch Code</label>
                <input
                  type="text"
                  name="branchCode"
                  value={branchForm.branchCode}
                  onChange={handleBranchChange}
                  placeholder="e.g., CS"
                  maxLength="3"
                />
              </div>
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Year</label>
                <input
                  type="number"
                  name="year"
                  value={branchForm.year}
                  onChange={handleBranchChange}
                  placeholder="e.g., 2024"
                  min="2000"
                  max="2100"
                />
              </div>
              <div className="form-group">
                <label>Student Count</label>
                <input
                  type="text"
                  disabled
                  value={branchForm.startRoll && branchForm.endRoll ? 
                    `${parseInt(branchForm.endRoll) - parseInt(branchForm.startRoll) + 1} students` : 
                    '-'
                  }
                  className="disabled-input"
                />
              </div>
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Start Roll</label>
                <input
                  type="number"
                  name="startRoll"
                  value={branchForm.startRoll}
                  onChange={handleBranchChange}
                  placeholder="e.g., 1"
                  min="1"
                />
              </div>
              <div className="form-group">
                <label>End Roll</label>
                <input
                  type="number"
                  name="endRoll"
                  value={branchForm.endRoll}
                  onChange={handleBranchChange}
                  placeholder="e.g., 60"
                  min="1"
                />
              </div>
            </div>
            
            <button type="button" onClick={addBranch} className="add-btn">
              + Add Branch
            </button>
          </div>
          
          {/* Branch List */}
          {branches.length > 0 && (
            <div className="list-section">
              <h3>Added Branches ({branches.length})</h3>
              <div className="item-list">
                {branches.map(branch => (
                  <div key={branch.id} className="list-item">
                    <div className="item-info">
                      <span className="item-title">
                        {branch.collegeCode}{branch.year.slice(-2)}{branch.branchCode}
                      </span>
                      <span className="item-detail">
                        Roll {branch.startRoll}-{branch.endRoll} ({branch.studentCount} students)
                      </span>
                    </div>
                    <button 
                      onClick={() => removeBranch(branch.id)} 
                      className="remove-btn"
                      title="Remove branch"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
              <div className="total-summary">
                Total Students: {branches.reduce((sum, b) => sum + b.studentCount, 0)}
              </div>
            </div>
          )}
        </div>

        {/* Room Form Section */}
        <div className="form-section">
          <h2>Add Room</h2>
          <div className="room-form">
            <div className="form-group">
              <label>Room Number</label>
              <input
                type="text"
                name="roomNumber"
                value={roomForm.roomNumber}
                onChange={handleRoomChange}
                placeholder="e.g., 101-A"
              />
            </div>
            
            <div className="form-row">
              <div className="form-group">
                <label>Rows</label>
                <input
                  type="number"
                  name="rows"
                  value={roomForm.rows}
                  onChange={handleRoomChange}
                  placeholder="e.g., 5"
                  min="1"
                />
              </div>
              <div className="form-group">
                <label>Columns</label>
                <input
                  type="number"
                  name="cols"
                  value={roomForm.cols}
                  onChange={handleRoomChange}
                  placeholder="e.g., 6"
                  min="1"
                />
              </div>
            </div>
            
            <div className="form-group">
              <label>Capacity</label>
              <input
                type="text"
                disabled
                value={roomForm.rows && roomForm.cols ? 
                  `${parseInt(roomForm.rows) * parseInt(roomForm.cols)} seats` : 
                  '-'
                }
                className="disabled-input"
              />
            </div>
            
            <button type="button" onClick={addRoom} className="add-btn">
              + Add Room
            </button>
          </div>
          
          {/* Room List */}
          {rooms.length > 0 && (
            <div className="list-section">
              <h3>Added Rooms ({rooms.length})</h3>
              <div className="item-list">
                {rooms.map(room => (
                  <div key={room.id} className="list-item">
                    <div className="item-info">
                      <span className="item-title">Room {room.roomNumber}</span>
                      <span className="item-detail">
                        {room.rows} &times; {room.cols} = {room.capacity} seats
                      </span>
                    </div>
                    <button 
                      onClick={() => removeRoom(room.id)} 
                      className="remove-btn"
                      title="Remove room"
                    >
                      &times;
                    </button>
                  </div>
                ))}
              </div>
              <div className="total-summary">
                Total Capacity: {rooms.reduce((sum, r) => sum + r.capacity, 0)} seats
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Generate Section */}
      <div className="generate-section">
        <div className="generate-summary">
          <div className="summary-item">
            <span className="summary-label">Branches:</span>
            <span className="summary-value">{branches.length}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Rooms:</span>
            <span className="summary-value">{rooms.length}</span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Students:</span>
            <span className="summary-value">
              {branches.reduce((sum, b) => sum + b.studentCount, 0)}
            </span>
          </div>
          <div className="summary-item">
            <span className="summary-label">Total Capacity:</span>
            <span className="summary-value">
              {rooms.reduce((sum, r) => sum + r.capacity, 0)} seats
            </span>
          </div>
        </div>
        
        <button 
          onClick={handleGenerate} 
          disabled={loading || branches.length === 0 || rooms.length === 0}
          className="generate-btn"
        >
          {loading ? 'Generating...' : 'Generate Seating Arrangement'}
        </button>
        
        {error && <div className="error-message">{error}</div>}
      </div>

      {/* Results Section */}
      {result && (
        <SeatingGrid results={result} onSave={handleSaveSeating} />
      )}
    </div>
  );
};

export default Generator;
