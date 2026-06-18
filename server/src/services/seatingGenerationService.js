import { logger } from '../utils/logger.js';

/**
 * Seating Generation Service
 * Handles auto-generation of seating arrangements with optimized room allocation
 */

/**
 * Calculate optimal room configuration
 * @param {number} totalStudents - Total students to seat
 * @param {number} capacity - Typical room capacity (default 60)
 * @returns {Array} Array of room configurations {roomNumber, rows, cols, capacity}
 */
export const calculateRoomConfiguration = (totalStudents, capacity = 60) => {
  if (totalStudents <= 0) return [];

  const rooms = [];
  let remainingStudents = totalStudents;
  let roomCount = Math.ceil(totalStudents / capacity);

  // Distribute students evenly across rooms
  const studentsPerRoom = Math.ceil(totalStudents / roomCount);

  for (let i = 0; i < roomCount && remainingStudents > 0; i++) {
    const seatsInThisRoom = Math.min(studentsPerRoom, remainingStudents);
    
    // Calculate optimal rows and columns (prefer balanced grid)
    const { rows, cols } = calculateGridDimensions(seatsInThisRoom);
    
    rooms.push({
      roomNumber: `ROOM-${String(i + 1).padStart(3, '0')}`,
      rows,
      cols,
      capacity: rows * cols,
      allocatedSeats: seatsInThisRoom
    });

    remainingStudents -= seatsInThisRoom;
  }

  return rooms;
};

/**
 * Calculate optimal grid dimensions (rows x cols) for a given number of seats
 * @param {number} seats - Number of seats needed
 * @returns {Object} {rows, cols}
 */
export const calculateGridDimensions = (seats) => {
  if (seats <= 0) return { rows: 0, cols: 0 };
  if (seats <= 30) return { rows: 5, cols: 6 };  // 5x6 = 30
  if (seats <= 42) return { rows: 6, cols: 7 };  // 6x7 = 42
  if (seats <= 56) return { rows: 7, cols: 8 };  // 7x8 = 56
  if (seats <= 72) return { rows: 8, cols: 9 };  // 8x9 = 72
  if (seats <= 90) return { rows: 9, cols: 10 }; // 9x10 = 90
  
  // For larger rooms
  const sqrt = Math.sqrt(seats);
  const rows = Math.ceil(sqrt);
  const cols = Math.ceil(seats / rows);
  return { rows, cols };
};

/**
 * Generate seating arrangements for branches in an exam
 * @param {Object} params - Parameters
 * @param {Array} params.examSchedules - Array of exam entries with branch, date, time
 * @param {Array} params.students - Array of student objects with branch, enrollmentNumber
 * @param {Array} params.selectedBranches - Branches to include
 * @param {string} params.seatingStyle - 'sequential' | 'alternating' | 'chessboard'
 * @returns {Array} Generated arrangements per exam
 */
export const generateSeatingArrangement = (params) => {
  const {
    examSchedules = [],
    students = [],
    selectedBranches = [],
    seatingStyle = 'sequential'
  } = params;

  if (!examSchedules.length || !students.length) {
    throw new Error('Invalid parameters: examSchedules and students are required');
  }

  const arrangements = [];

  // Group students by branch
  const studentsByBranch = groupStudentsByBranch(students);

  // For each exam in schedule
  examSchedules.forEach(exam => {
    const { date, time, subject, subjectCode, branchCode } = exam;
    const normalizedBranch = branchCode.toUpperCase();

    // Get students for this branch
    const examStudents = studentsByBranch[normalizedBranch] || [];

    if (examStudents.length === 0) {
      logger.warn(`No students found for branch ${normalizedBranch} in exam ${subject}`);
      return;
    }

    // Calculate room configuration for this exam
    const rooms = calculateRoomConfiguration(examStudents.length);

    // Generate seat assignments for this exam
    const seatAssignments = generateSeatAssignments(
      examStudents,
      rooms,
      seatingStyle
    );

    // Group by room for output
    const roomAssignments = groupSeatsByRoom(seatAssignments);

    arrangements.push({
      examDate: date,
      examTime: time,
      subject,
      subjectCode,
      branch: normalizedBranch,
      totalStudents: examStudents.length,
      totalRooms: rooms.length,
      rooms,
      roomAssignments,
      seatingStyle,
      generatedAt: new Date()
    });
  });

  return arrangements;
};

/**
 * Group students by branch
 * @param {Array} students - Array of student objects
 * @returns {Object} Students grouped by branch code
 */
export const groupStudentsByBranch = (students) => {
  const grouped = {};

  students.forEach(student => {
    const branch = (student.branch || student.branchCode || '').toUpperCase();
    if (!branch) return;

    if (!grouped[branch]) {
      grouped[branch] = [];
    }
    grouped[branch].push(student);
  });

  // Sort students within each branch by roll number
  Object.keys(grouped).forEach(branch => {
    grouped[branch].sort((a, b) => {
      const rollA = (a.rollNumber || '').toString();
      const rollB = (b.rollNumber || '').toString();
      return rollA.localeCompare(rollB);
    });
  });

  return grouped;
};

/**
 * Generate individual seat assignments
 * @param {Array} students - Students to seat
 * @param {Array} rooms - Room configurations
 * @param {string} seatingStyle - 'sequential' | 'alternating' | 'chessboard'
 * @returns {Array} Seat assignments with room, row, col, enrollmentNumber
 */
export const generateSeatAssignments = (students, rooms, seatingStyle = 'sequential') => {
  const assignments = [];
  let studentIndex = 0;

  rooms.forEach((room, roomIdx) => {
    const { roomNumber, rows, cols, allocatedSeats } = room;
    
    // Generate seats for this room based on style
    const roomSeats = generateRoomSeats(
      roomNumber,
      rows,
      cols,
      allocatedSeats,
      seatingStyle,
      students.slice(studentIndex, studentIndex + allocatedSeats)
    );

    assignments.push(...roomSeats);
    studentIndex += allocatedSeats;
  });

  return assignments;
};

/**
 * Generate seating pattern for a specific room
 * @param {string} roomNumber - Room identifier
 * @param {number} rows - Number of rows
 * @param {number} cols - Number of columns
 * @param {number} allocatedSeats - Number of seats to fill
 * @param {string} style - Seating style
 * @param {Array} studentsToSeat - Students for this room
 * @returns {Array} Seat assignments for this room
 */
export const generateRoomSeats = (roomNumber, rows, cols, allocatedSeats, style, studentsToSeat) => {
  const seats = [];
  const seatPositions = generateSeatPositions(rows, cols, allocatedSeats, style);

  studentsToSeat.forEach((student, index) => {
    if (index >= seatPositions.length) return;

    const { row, col } = seatPositions[index];
    const seatNumber = `${roomNumber}-R${row}C${col}`;

    seats.push({
      seatNumber,
      roomNumber,
      row,
      col,
      enrollmentNumber: student.enrollmentNumber || student.rollNumber,
      studentName: student.name,
      branch: student.branch,
      status: 'assigned',
      benchNumber: calculateBenchNumber(row, col, style)
    });
  });

  return seats;
};

/**
 * Generate seat positions based on seating style
 * @param {number} rows - Number of rows
 * @param {number} cols - Number of columns
 * @param {number} seatCount - Number of seats to generate
 * @param {string} style - 'sequential' | 'alternating' | 'chessboard'
 * @returns {Array} Array of {row, col} positions
 */
export const generateSeatPositions = (rows, cols, seatCount, style = 'sequential') => {
  const positions = [];
  const seats = [];

  // Generate all possible seats
  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      seats.push({ row: r, col: c });
    }
  }

  // Apply seating style ordering
  if (style === 'alternating') {
    // Alternate left-right per row to avoid adjacent seating
    seats.sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return a.row % 2 === 1 ? a.col - b.col : b.col - a.col;
    });
  } else if (style === 'chessboard') {
    // Chessboard pattern - skip adjacent seats
    const chessSeats = [];
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= cols; c++) {
        if ((r + c) % 2 === 0) chessSeats.push({ row: r, col: c });
      }
    }
    // Fill remaining from opposite pattern if needed
    if (chessSeats.length < seatCount) {
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= cols; c++) {
          if ((r + c) % 2 === 1) chessSeats.push({ row: r, col: c });
        }
      }
    }
    seats.length = 0;
    seats.push(...chessSeats);
  }
  // else 'sequential' - use default order

  // Return only needed seats
  return seats.slice(0, seatCount);
};

/**
 * Calculate bench number for a seat (for physical mapping)
 * @param {number} row - Row number
 * @param {number} col - Column number
 * @param {string} style - Seating style
 * @returns {string} Bench identifier
 */
export const calculateBenchNumber = (row, col, style = 'sequential') => {
  if (style === 'chessboard') {
    return `B${row}-${col}`;
  }
  return `B${row}-${col}`;
};

/**
 * Group seat assignments by room
 * @param {Array} assignments - All seat assignments
 * @returns {Object} Assignments grouped by room
 */
export const groupSeatsByRoom = (assignments) => {
  const byRoom = {};

  assignments.forEach(assignment => {
    const { roomNumber } = assignment;
    if (!byRoom[roomNumber]) {
      byRoom[roomNumber] = [];
    }
    byRoom[roomNumber].push(assignment);
  });

  return byRoom;
};

/**
 * Calculate arrangement statistics
 * @param {Array} arrangements - Generated arrangements
 * @returns {Object} Statistics
 */
export const calculateStatistics = (arrangements) => {
  let totalStudents = 0;
  let totalRooms = 0;
  let totalExams = arrangements.length;
  const branchStats = {};

  arrangements.forEach(arr => {
    totalStudents += arr.totalStudents;
    totalRooms += arr.totalRooms;

    const branch = arr.branch;
    if (!branchStats[branch]) {
      branchStats[branch] = { count: 0, exams: 0 };
    }
    branchStats[branch].count += arr.totalStudents;
    branchStats[branch].exams += 1;
  });

  return {
    totalExams,
    totalStudents,
    totalRooms,
    avgStudentsPerExam: Math.round(totalStudents / totalExams),
    avgRoomsPerExam: Math.round(totalRooms / totalExams),
    branchStats
  };
};

export default {
  calculateRoomConfiguration,
  calculateGridDimensions,
  generateSeatingArrangement,
  groupStudentsByBranch,
  generateSeatAssignments,
  generateRoomSeats,
  generateSeatPositions,
  calculateBenchNumber,
  groupSeatsByRoom,
  calculateStatistics
};
