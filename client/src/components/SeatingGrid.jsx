import { useState, useCallback, useMemo } from 'react';
import { DragDropContext, Droppable, Draggable } from 'react-beautiful-dnd';

const Seat = ({ seat, index, onDelete, onRestore }) => {
  const isEmpty = seat.isDeleted || !seat.enrollmentNumber;
  
  return (
    <div className={`seat-preview ${isEmpty ? 'empty' : 'occupied'}`}>
      <div className="seat-content">
        <span className="seat-number">{index + 1}</span>
        <span className="seat-enrollment">
          {isEmpty ? 'EMPTY' : seat.enrollmentNumber}
        </span>
      </div>
      <div className="seat-actions">
        {isEmpty ? (
          <button 
            onClick={() => onRestore(index)} 
            className="restore-btn"
            title="Restore seat"
          >
            ↩
          </button>
        ) : (
          <button 
            onClick={() => onDelete(index)} 
            className="delete-btn"
            title="Mark as empty"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};

const DraggableSeat = ({ seat, index, onDelete, onRestore, roomIndex }) => {
  return (
    <Draggable 
      draggableId={`seat-${roomIndex}-${seat.id}`} 
      index={index}
      isDragDisabled={seat.isDeleted}
    >
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`draggable-seat ${snapshot.isDragging ? 'dragging' : ''}`}
          style={provided.draggableProps.style}
        >
          <Seat 
            seat={seat} 
            index={index} 
            onDelete={onDelete} 
            onRestore={onRestore}
          />
        </div>
      )}
    </Draggable>
  );
};

const RoomSection = ({ room, roomIndex, onUpdateRoom }) => {
  const [seats, setSeats] = useState(() => {
    // Initialize seats from room data or create empty grid
    if (room.seating?.layout) {
      return room.seating.layout.flat().map((seat, index) => ({
        id: `${roomIndex}-${index}-${Date.now()}`,
        enrollmentNumber: seat.enrollment || seat.rollNumber || null,
        isDeleted: false,
        originalIndex: index
      }));
    }
    return [];
  });

  const handleDragEnd = useCallback((result) => {
    if (!result.destination) return;

    const sourceIndex = result.source.index;
    const destinationIndex = result.destination.index;

    if (sourceIndex === destinationIndex) return;

    const newSeats = Array.from(seats);
    const [reorderedSeat] = newSeats.splice(sourceIndex, 1);
    newSeats.splice(destinationIndex, 0, reorderedSeat);

    setSeats(newSeats);
    onUpdateRoom(roomIndex, newSeats);
  }, [seats, roomIndex, onUpdateRoom]);

  const handleDelete = useCallback((seatIndex) => {
    const newSeats = seats.map((seat, idx) => 
      idx === seatIndex ? { ...seat, isDeleted: true } : seat
    );
    setSeats(newSeats);
    onUpdateRoom(roomIndex, newSeats);
  }, [seats, roomIndex, onUpdateRoom]);

  const handleRestore = useCallback((seatIndex) => {
    const newSeats = seats.map((seat, idx) => 
      idx === seatIndex ? { ...seat, isDeleted: false } : seat
    );
    setSeats(newSeats);
    onUpdateRoom(roomIndex, newSeats);
  }, [seats, roomIndex, onUpdateRoom]);

  if (seats.length === 0) {
    return (
      <div className="room-section">
        <h3>Room {room.room}</h3>
        <p className="no-data">No seating data available</p>
      </div>
    );
  }

  return (
    <div className="room-section">
      <div className="room-header">
        <h3>Room {room.room}</h3>
        <div className="room-stats">
          <span>{seats.filter(s => !s.isDeleted).length} occupied</span>
          <span>{seats.filter(s => s.isDeleted).length} empty</span>
        </div>
      </div>
      
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId={`room-${roomIndex}`}>
          {(provided, snapshot) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className={`seats-grid ${snapshot.isDraggingOver ? 'dragging-over' : ''}`}
            >
              {seats.map((seat, index) => (
                <DraggableSeat
                  key={seat.id}
                  seat={seat}
                  index={index}
                  roomIndex={roomIndex}
                  onDelete={handleDelete}
                  onRestore={handleRestore}
                />
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    </div>
  );
};

const SeatingGrid = ({ results, onSave }) => {
  const [rooms, setRooms] = useState(results?.rooms || []);

  const handleUpdateRoom = useCallback((roomIndex, updatedSeats) => {
    const newRooms = [...rooms];
    newRooms[roomIndex] = {
      ...newRooms[roomIndex],
      updatedSeats
    };
    setRooms(newRooms);
  }, [rooms]);

  const handleSave = () => {
    const formattedData = rooms.map(room => ({
      room: room.room,
      seats: room.updatedSeats || []
    }));
    onSave?.(formattedData);
  };

  if (!results || rooms.length === 0) {
    return (
      <div className="seating-grid-empty">
        <p>No seating arrangement to display</p>
      </div>
    );
  }

  return (
    <div className="seating-grid-container">
      <div className="seating-grid-header">
        <h2>Seating Preview</h2>
        <div className="preview-actions">
          <span className="drag-hint">↔ Drag to reorder seats</span>
          <button onClick={handleSave} className="save-preview-btn">
            Save Changes
          </button>
        </div>
      </div>
      
      <div className="rooms-container">
        {rooms.map((room, index) => (
          <RoomSection
            key={index}
            room={room}
            roomIndex={index}
            onUpdateRoom={handleUpdateRoom}
          />
        ))}
      </div>
    </div>
  );
};

export default SeatingGrid;
