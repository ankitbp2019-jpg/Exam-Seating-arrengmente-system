import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';
import { useAuth } from '../contexts/AuthContext';

const RoomAllocation = ({ 
  students, 
  branches, 
  onAllocationComplete, 
  initialRooms = [],
  isReadOnly = false 
}) => {
  const { addToast } = useToast();
  
  // Room management state
  const [rooms, setRooms] = useState(initialRooms);
  const [newRoom, setNewRoom] = useState({
    roomNumber: '',
    block: 'A',
    capacity: 48,
    rows: 6,
    cols: 8
  });

  // Allocation state
  const [selectedRooms, setSelectedRooms] = useState([]);
  const [allocations, setAllocations] = useState({});
  const [allocationMode, setAllocationMode] = useState('auto'); // 'auto' or 'manual'

  const { user, addRoom: addRoomToServer, deleteRoom: deleteRoomFromServer } = useAuth();
  const localStorageKey = 'exam-rooms-v2';
  const blockOptions = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

  // Load rooms from initial prop, authenticated user, or local storage
  useEffect(() => {
    if (initialRooms && initialRooms.length > 0) {
      setRooms(initialRooms.map(room => ({
        ...room,
        roomId: room.roomId || `${room.block}-${room.roomNumber}-${Date.now()}`,
        roomName: room.roomName || `${room.block}-${room.roomNumber}`,
        capacity: room.capacity || (room.rows * room.cols)
      })));
      return;
    }

    if (user?.rooms?.length > 0) {
      const serverRooms = user.rooms.map((room, index) => {
        const capacity = room.capacity || 48;
        const cols = Math.max(1, Math.ceil(capacity / 6));
        const rows = Math.max(1, Math.ceil(capacity / cols));

        return {
          roomId: `${room.roomNumber}-${index}`,
          roomNumber: room.roomNumber,
          block: 'A',
          roomName: `A-${room.roomNumber}`,
          rows,
          cols,
          capacity,
          isAvailable: room.isAvailable ?? true
        };
      });
      setRooms(serverRooms);
      return;
    }

    const saved = localStorage.getItem(localStorageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRooms(parsed);
        }
      } catch (error) {
        console.error('Failed to load saved rooms:', error);
      }
    }
  }, [initialRooms, user]);

  useEffect(() => {
    localStorage.setItem(localStorageKey, JSON.stringify(rooms));
  }, [rooms]);

  // Calculate total students
  const totalStudents = students?.reduce((sum, s) => sum + (s.studentCount || 1), 0) || 
                       branches?.reduce((sum, b) => sum + (b.totalStudents || 0), 0) || 0;

  // Calculate selected rooms capacity
  const selectedCapacity = selectedRooms.reduce((sum, roomId) => {
    const room = rooms.find(r => r.roomId === roomId);
    return sum + (room?.capacity || 0);
  }, 0);

  // Add new room
  const handleAddRoom = async () => {
    if (!newRoom.roomNumber) {
      addToast('Please enter a room number', 'error');
      return;
    }

    const exists = rooms.some(r => 
      r.roomNumber === newRoom.roomNumber && r.block === newRoom.block
    );
    
    if (exists) {
      addToast('Room already exists in this block', 'error');
      return;
    }

    const roomId = `room-${Date.now()}-${rooms.length}`;
    const roomToAdd = {
      ...newRoom,
      roomId,
      roomName: `${newRoom.block}-${newRoom.roomNumber}`,
      capacity: newRoom.rows * newRoom.cols,
      isAvailable: true
    };

    setRooms(prev => [...prev, roomToAdd]);
    addToast(`Room ${newRoom.block}-${newRoom.roomNumber} added`, 'success');

    if (user) {
      try {
        await addRoomToServer({
          roomNumber: newRoom.roomNumber,
          capacity: roomToAdd.capacity
        });
      } catch (error) {
        addToast(error.message || 'Could not persist room to server', 'warning');
      }
    }
    
    setNewRoom({
      roomNumber: '',
      block: 'A',
      capacity: 48,
      rows: 6,
      cols: 8
    });
  };

  // Delete room
  const handleDeleteRoom = async (roomId) => {
    if (!confirm('Are you sure you want to delete this room?')) return;

    const roomToRemove = rooms.find(r => r.roomId === roomId);
    setRooms(prev => prev.filter(r => r.roomId !== roomId));
    setSelectedRooms(prev => prev.filter(id => id !== roomId));
    addToast('Room deleted', 'info');

    if (user && roomToRemove) {
      try {
        await deleteRoomFromServer(roomToRemove.roomNumber);
      } catch (error) {
        addToast(error.message || 'Could not remove room from server', 'warning');
      }
    }
  };

  // Toggle room selection
  const toggleRoomSelection = (roomId) => {
    setSelectedRooms(prev => {
      if (prev.includes(roomId)) {
        return prev.filter(id => id !== roomId);
      }
      return [...prev, roomId];
    });
  };

  // Auto allocate students to rooms
  const autoAllocate = () => {
    if (selectedRooms.length === 0) {
      addToast('Please select at least one room', 'error');
      return;
    }

    if (!branches || branches.length === 0) {
      addToast('No branches/students to allocate', 'error');
      return;
    }

    const newAllocations = {};
    let currentRoomIndex = 0;
    let currentRoomCapacity = 0;
    let remainingInCurrentRoom = 0;

    // Sort branches by student count (largest first for better packing)
    const sortedBranches = [...branches].sort((a, b) => 
      (b.totalStudents || 0) - (a.totalStudents || 0)
    );

    sortedBranches.forEach(branch => {
      const branchCode = branch.branchCode;
      const studentCount = branch.totalStudents || 0;
      let remainingStudents = studentCount;
      
      newAllocations[branchCode] = [];

      while (remainingStudents > 0 && currentRoomIndex < selectedRooms.length) {
        const roomId = selectedRooms[currentRoomIndex];
        const room = rooms.find(r => r.roomId === roomId);
        
        if (!room) break;

        if (remainingInCurrentRoom === 0) {
          remainingInCurrentRoom = room.capacity;
        }

        const allocatedCount = Math.min(remainingStudents, remainingInCurrentRoom);
        
        newAllocations[branchCode].push({
          roomId,
          roomName: `${room.block}-${room.roomNumber}`,
          allocated: allocatedCount
        });

        remainingStudents -= allocatedCount;
        remainingInCurrentRoom -= allocatedCount;

        if (remainingInCurrentRoom === 0) {
          currentRoomIndex++;
        }
      }

      if (remainingStudents > 0) {
        addToast(`Warning: Not enough room capacity for ${branchCode} (${remainingStudents} students unallocated)`, 'warning');
      }
    });

    setAllocations(newAllocations);
    addToast('Auto-allocation complete!', 'success');
  };

  // Manual allocation - assign specific branch to specific room
  const handleManualAllocate = (branchCode, roomId) => {
    const room = rooms.find(r => r.roomId === roomId);
    if (!room) return;

    setAllocations(prev => {
      const branchAllocs = prev[branchCode] || [];
      const existing = branchAllocs.find(a => a.roomId === roomId);
      
      if (existing) {
        // Remove if already allocated
        return {
          ...prev,
          [branchCode]: branchAllocs.filter(a => a.roomId !== roomId)
        };
      }

      // Add new allocation
      return {
        ...prev,
        [branchCode]: [...branchAllocs, { roomId, roomName: `${room.block}-${room.roomNumber}`, allocated: 0 }]
      };
    });
  };

  // Confirm and save allocation
  const handleConfirmAllocation = () => {
    const allocationData = {
      rooms: rooms.filter(r => selectedRooms.includes(r.roomId)),
      allocations,
      totalRooms: selectedRooms.length,
      totalCapacity: selectedCapacity,
      totalStudents,
      utilization: totalStudents > 0 ? ((totalStudents / selectedCapacity) * 100).toFixed(1) : 0
    };

    onAllocationComplete && onAllocationComplete(allocationData);
    addToast('Room allocation confirmed!', 'success');
  };

  // Get allocated count for a branch
  const getAllocatedCount = (branchCode) => {
    const branchAllocs = allocations[branchCode] || [];
    return branchAllocs.reduce((sum, a) => sum + a.allocated, 0);
  };

  // Get room name
  const getRoomName = (roomId) => {
    const room = rooms.find(r => r.roomId === roomId);
    return room ? `${room.block}-${room.roomNumber}` : 'Unknown';
  };

  return (
    <div className="room-allocation">
      <div className="page-header">
        <h1>Room Allocation</h1>
        <p>Configure exam rooms and allocate students</p>
      </div>

      <div className="allocation-container">
        {/* Left Column - Room Management */}
        <div className="rooms-section">
          <h2>Exam Rooms</h2>
          
          {!isReadOnly && (
            <div className="add-room-form">
              <h3>Add New Room</h3>
              <div className="form-row">
                <div className="form-group">
                  <label>Block</label>
                  <select 
                    value={newRoom.block}
                    onChange={(e) => setNewRoom({...newRoom, block: e.target.value})}
                  >
                    {blockOptions.map(b => (
                      <option key={b} value={b}>Block {b}</option>
                    ))}
                  </select>
                </div>
                
                <div className="form-group">
                  <label>Room Number</label>
                  <input
                    type="text"
                    value={newRoom.roomNumber}
                    onChange={(e) => setNewRoom({...newRoom, roomNumber: e.target.value})}
                    placeholder="101"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Rows</label>
                  <input
                    type="number"
                    value={newRoom.rows}
                    onChange={(e) => setNewRoom({...newRoom, rows: parseInt(e.target.value) || 0})}
                    min="1"
                    max="20"
                  />
                </div>
                
                <div className="form-group">
                  <label>Columns</label>
                  <input
                    type="number"
                    value={newRoom.cols}
                    onChange={(e) => setNewRoom({...newRoom, cols: parseInt(e.target.value) || 0})}
                    min="1"
                    max="20"
                  />
                </div>
              </div>

              <div className="capacity-preview">
                Capacity: {newRoom.rows * newRoom.cols} students
              </div>

              <button onClick={handleAddRoom} className="add-room-btn">
                + Add Room
              </button>
            </div>
          )}

          {/* Rooms List */}
          <div className="rooms-list">
            <h3>Available Rooms ({rooms.length})</h3>
            
            {rooms.length === 0 ? (
              <p className="empty-text">No rooms added yet</p>
            ) : (
              <div className="room-cards">
                {rooms.map(room => (
                  <div 
                    key={room.roomId} 
                    className={`room-card ${selectedRooms.includes(room.roomId) ? 'selected' : ''}`}
                    onClick={() => !isReadOnly && toggleRoomSelection(room.roomId)}
                  >
                    <div className="room-header">
                      <span className="room-name">{room.block}-{room.roomNumber}</span>
                      {selectedRooms.includes(room.roomId) && (
                        <span className="selected-badge">✓</span>
                      )}
                    </div>
                    <div className="room-details">
                      <span>Capacity: {room.capacity}</span>
                      <span>({room.rows} × {room.cols})</span>
                    </div>
                    {!isReadOnly && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRoom(room.roomId);
                        }}
                        className="delete-room-btn"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Allocation */}
        <div className="allocation-section">
          <h2>Student Allocation</h2>
          
          {/* Summary */}
          <div className="allocation-summary">
            <div className="summary-item">
              <span>Total Students:</span>
              <strong>{totalStudents}</strong>
            </div>
            <div className="summary-item">
              <span>Selected Rooms:</span>
              <strong>{selectedRooms.length}</strong>
            </div>
            <div className="summary-item">
              <span>Total Capacity:</span>
              <strong>{selectedCapacity}</strong>
            </div>
            <div className={`summary-item ${selectedCapacity < totalStudents ? 'warning' : 'success'}`}>
              <span>Status:</span>
              <strong>{selectedCapacity >= totalStudents ? 'Sufficient' : 'Insufficient'}</strong>
            </div>
          </div>

          {/* Allocation Mode */}
          {!isReadOnly && (
            <div className="allocation-mode">
              <label>Allocation Mode:</label>
              <div className="mode-buttons">
                <button 
                  className={allocationMode === 'auto' ? 'active' : ''}
                  onClick={() => setAllocationMode('auto')}
                >
                  Auto Allocate
                </button>
                <button 
                  className={allocationMode === 'manual' ? 'active' : ''}
                  onClick={() => setAllocationMode('manual')}
                >
                  Manual Allocate
                </button>
              </div>
            </div>
          )}

          {/* Auto Allocate Button */}
          {allocationMode === 'auto' && !isReadOnly && (
            <button 
              onClick={autoAllocate}
              className="auto-allocate-btn"
              disabled={selectedRooms.length === 0}
            >
              🎯 Auto Allocate Students
            </button>
          )}

          {/* Branch Allocation Table */}
          {branches && branches.length > 0 && (
            <div className="branches-allocation">
              <h3>Branch Allocations</h3>
              <div className="allocation-table">
                <div className="table-header">
                  <span>Branch</span>
                  <span>Students</span>
                  <span>Allocated Rooms</span>
                  <span>Status</span>
                </div>
                
                {branches.map(branch => {
                  const allocatedCount = getAllocatedCount(branch.branchCode);
                  const branchAllocs = allocations[branch.branchCode] || [];
                  const isFullyAllocated = allocatedCount >= branch.totalStudents;
                  
                  return (
                    <div key={branch.branchCode} className="table-row">
                      <span className="branch-code">{branch.branchCode}</span>
                      <span>{branch.totalStudents}</span>
                      <span className="room-tags">
                        {branchAllocs.length > 0 ? (
                          branchAllocs.map((a, idx) => (
                            <span key={idx} className="room-tag">
                              {a.roomName} ({a.allocated})
                            </span>
                          ))
                        ) : (
                          <span className="unallocated">Not allocated</span>
                        )}
                      </span>
                      <span className={`status ${isFullyAllocated ? 'complete' : 'pending'}`}>
                        {allocatedCount}/{branch.totalStudents}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Manual Allocation Interface */}
          {allocationMode === 'manual' && !isReadOnly && (
            <div className="manual-allocation">
              <h3>Manual Room Assignment</h3>
              <div className="manual-grid">
                {branches?.map(branch => (
                  <div key={branch.branchCode} className="branch-assign">
                    <label>{branch.branchCode} ({branch.totalStudents} students)</label>
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          handleManualAllocate(branch.branchCode, e.target.value);
                        }
                      }}
                    >
                      <option value="">Select Room</option>
                      {selectedRooms.map(roomId => {
                        const room = rooms.find(r => r.roomId === roomId);
                        return room ? (
                          <option key={roomId} value={roomId}>
                            {room.block}-{room.roomNumber} (Capacity: {room.capacity})
                          </option>
                        ) : null;
                      })}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Confirm Button */}
          {!isReadOnly && Object.keys(allocations).length > 0 && (
            <button 
              onClick={handleConfirmAllocation}
              className="confirm-allocation-btn"
            >
              ✓ Confirm Room Allocation
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default RoomAllocation;
