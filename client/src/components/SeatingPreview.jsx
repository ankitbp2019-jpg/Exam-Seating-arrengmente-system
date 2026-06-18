import { useState, useEffect } from 'react';
import { useToast } from '../components/Toast';

/**
 * SeatingPreview Component
 * 
 * Displays the actual seating arrangement with:
 * - Roll numbers arranged in grid (like the user's image)
 * - Center label at top
 * - Room number
 * - Invigilator position
 * - Branch-wise student arrangement
 */

/**
 * Helper: Extract clean date string from combined date strings
 * Handles formats like "2026-04-16 - CS" → "2026-04-16"
 */
const extractCleanDate = (dateString) => {
  if (!dateString) return dateString;
  // If it contains " - ", take the first part (the date)
  if (dateString.includes(' - ')) {
    return dateString.split(' - ')[0].trim();
  }
  return dateString;
};

/**
 * Convert branch-based allocations object to student-level allocations array
 * Input: { 'CS': [{ roomId, roomName, allocated: 50 }, ...], ... }
 * Output: [{ enrollmentNumber, branchCode, roomId, examDate, ... }, ...]
 */
const expandBranchAllocationsToStudents = (branchAllocations, branches, dateAnalysis, selectedDate) => {
  if (!branchAllocations || typeof branchAllocations !== 'object' || Array.isArray(branchAllocations)) {
    return [];
  }

  const studentAllocations = [];
  const cleanDate = extractCleanDate(selectedDate);

  // Find which branches are scheduled for this date
  const dateInfo = dateAnalysis?.find(d => extractCleanDate(d.date) === cleanDate);
  if (!dateInfo) {
    console.warn('[expandBranchAllocationsToStudents] No date info found for:', cleanDate);
    return [];
  }

  const scheduledBranchCodes = dateInfo.branches?.map(b => b.branchCode) || [];

  // Iterate through branch allocations
  Object.entries(branchAllocations).forEach(([branchCode, roomAllocations]) => {
    // Only include branches scheduled for this date
    if (!scheduledBranchCodes.includes(branchCode)) {
      return;
    }

    const branchData = branches?.find(b => b.branchCode === branchCode);
    if (!branchData || !branchData.rollRanges) {
      console.warn('[expandBranchAllocationsToStudents] No branch data for:', branchCode);
      return;
    }

    // Get the room this branch is allocated to
    const roomAlloc = Array.isArray(roomAllocations) ? roomAllocations[0] : roomAllocations;
    if (!roomAlloc || !roomAlloc.roomId) {
      console.warn('[expandBranchAllocationsToStudents] No room allocated for branch:', branchCode);
      return;
    }

    const { roomId, roomName } = roomAlloc;
    let studentCount = 0;
    const allocatedCount = roomAlloc.allocated || 0;

    // Generate individual student records for this branch
    branchData.rollRanges.forEach(range => {
      if (studentCount >= allocatedCount) return;

      const start = parseInt(range.start);
      const end = Math.min(parseInt(range.end), start + (allocatedCount - studentCount));
      const year = range.year || '24';

      for (let roll = start; roll <= end; roll++) {
        if (studentCount >= allocatedCount) break;

        const rollWithOffset = roll + 1000;
        const rollStr = rollWithOffset.toString().padStart(4, '0');
        const fullEnrollment = `${range.college}${branchCode}${year}${rollStr}`;

        studentAllocations.push({
          enrollmentNumber: fullEnrollment,
          rollNumber: rollStr,
          branchCode,
          college: range.college,
          year,
          roomId,
          roomName,
          examDate: selectedDate,
          date: selectedDate
        });

        studentCount++;
      }
    });

    console.log(`[expandBranchAllocationsToStudents] Expanded ${branchCode}:`, {
      allocatedCount: roomAlloc.allocated,
      generatedStudents: studentCount,
      room: roomName
    });
  });

  console.log('[expandBranchAllocationsToStudents] Total students expanded:', studentAllocations.length);
  return studentAllocations;
};

/**
 * Robust filtering function for allocated students
 * Filters student allocations array by room and exam date
 */
const filterAllocatedStudents = (allocations, roomId, selectedDate) => {
  if (!allocations || !roomId || !selectedDate) {
    console.warn('[filterAllocatedStudents] Missing parameters', { 
      allocations: !!allocations, 
      roomId, 
      selectedDate 
    });
    return [];
  }

  const cleanDate = extractCleanDate(selectedDate);

  // Handle array allocations (already expanded)
  if (Array.isArray(allocations)) {
    return allocations.filter(alloc => {
      const allocCleanDate = extractCleanDate(alloc.examDate || alloc.date);
      return (alloc.roomId === roomId || alloc.room === roomId) && 
             (allocCleanDate === cleanDate);
    });
  }

  // Handle object allocations (should be pre-expanded before this is called)
  console.warn('[filterAllocatedStudents] Allocations is an object, not array. This should have been expanded earlier.');
  return [];
};

const SeatingPreview = ({ data, onBack, onReset, onSave, planId, allocations = [] }) => {
  const { addToast } = useToast();
  const { branches, subjects, schedule, rooms, dateAnalysis, examCenter, examType, timetableScheduleRows = [] } = data;
  
  const [selectedDate, setSelectedDate] = useState(() => 
    dateAnalysis && dateAnalysis.length > 0 ? dateAnalysis[0].date : null
  );
  const [seatingArrangements, setSeatingArrangements] = useState({});
  const [selectedRoom, setSelectedRoom] = useState(() => 
    rooms && rooms.length > 0 ? rooms[0].roomId : null
  );
  const [seatingStyle, setSeatingStyle] = useState(data.seatingStyle || 'sequential');
  // Optional mode: allow two different-branch students per seat
  const [dualOccupancy, setDualOccupancy] = useState(false);
  
  // Expand branch-based allocations to student-level allocations
  const [expandedAllocations, setExpandedAllocations] = useState([]);
  
  // Absent students tracking (enrollment numbers of absent students)
  const [absentStudents, setAbsentStudents] = useState(new Set());
  
  // Drag and drop state
  const [draggedSeat, setDraggedSeat] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  
  // View mode state
  const [viewMode, setViewMode] = useState('current'); // 'current' or 'professional'
  
  // Expand allocations whenever they change
  useEffect(() => {
    if (!selectedDate || !branches || !dateAnalysis) {
      setExpandedAllocations([]);
      return;
    }

    console.log('[SeatingPreview] Expanding allocations:', {
      allocationsType: Array.isArray(allocations) ? 'array' : typeof allocations,
      allocationsLength: Array.isArray(allocations) ? allocations.length : Object.keys(allocations).length,
      selectedDate
    });

    // If allocations is already an array, use it directly
    if (Array.isArray(allocations)) {
      setExpandedAllocations(allocations);
    } else if (typeof allocations === 'object' && Object.keys(allocations).length > 0) {
      // Convert branch-based allocations to student-level allocations
      const expanded = expandBranchAllocationsToStudents(allocations, branches, dateAnalysis, selectedDate);
      setExpandedAllocations(expanded);
    } else {
      setExpandedAllocations([]);
    }
  }, [allocations, selectedDate, branches, dateAnalysis]);
  
  // Select first date and room by default
  useEffect(() => {
    if (dateAnalysis && dateAnalysis.length > 0 && !selectedDate) {
      setSelectedDate(dateAnalysis[0].date);
    }
    if (rooms && rooms.length > 0 && !selectedRoom) {
      setSelectedRoom(rooms[0].roomId);
    }
  }, [dateAnalysis, rooms]);

  // Generate seating arrangement for selected date across all rooms
  // Dependencies include selectedDate and selectedRoom to trigger re-render on dropdown changes
  useEffect(() => {
    if (!selectedDate || !rooms || rooms.length === 0) return;
    
    console.log(`[SeatingPreview] useEffect triggered - regenerating arrangements for date: ${selectedDate}, room: ${selectedRoom}`, {
      expandedAllocationsCount: expandedAllocations.length,
      roomsCount: rooms.length
    });
    
    const arrangements = {};
    rooms.forEach(room => {
      // Filter allocated students for this specific room and date
      const visibleStudents = filterAllocatedStudents(expandedAllocations, room.roomId, selectedDate);
      console.log(`[SeatingPreview] Filtered students for room ${room.roomName} on ${selectedDate}:`, {
        count: visibleStudents.length,
        students: visibleStudents.slice(0, 3) // Log first 3 for debugging
      });
      
      arrangements[room.roomId] = generateSeatingForDate(selectedDate, room, visibleStudents, dualOccupancy);
    });
    setSeatingArrangements(arrangements);
  }, [selectedDate, selectedRoom, rooms, seatingStyle, expandedAllocations, dualOccupancy]);

  // Generate seating for a specific date in a specific room - Layout matching selected style
  const generateSeatingForDate = (date, room, allocatedStudents = [], enableDual = false) => {
    const dateData = dateAnalysis.find(d => d.date === date);
    const cleanDate = extractCleanDate(date);
    
    if (!dateData || !room) {
      console.warn(`[SeatingPreview] Missing dateData or room for date: ${date}`);
      return null;
    }

    // Debug logging
    console.log(`[SeatingPreview] Generating seating for date: ${date}, room: ${room.roomName}`);
    console.log(`[SeatingPreview] Allocated students for this room/date:`, {
      count: allocatedStudents.length,
      samples: allocatedStudents.slice(0, 2)
    });

    const seats = [];
    let currentSeat = 1;
    
    // Use allocated students if available, otherwise generate from branch data
    let allStudents = [];
    
    if (allocatedStudents && allocatedStudents.length > 0) {
      // Use pre-allocated students from the allocations array
      console.log(`[SeatingPreview] Using ${allocatedStudents.length} pre-allocated students`);
      allStudents = allocatedStudents.map(alloc => ({
        rollNumber: alloc.enrollmentNumber?.slice(-4) || alloc.rollNumber,
        fullEnrollment: alloc.enrollmentNumber || alloc.rollNumber,
        college: alloc.college || alloc.collegeCode || '',
        branch: alloc.branch || alloc.branchCode || '',
        year: alloc.year || '24',
        isAbsent: absentStudents.has(alloc.enrollmentNumber || alloc.rollNumber),
        groupKey: `${alloc.branch || alloc.branchCode}-${alloc.college || alloc.collegeCode}`
      }));
    } else {
      // Fallback: Generate students from branch ranges (original logic)
      console.log(`[SeatingPreview] No allocated students found. Generating from branches...`);
      const branchCollegeStudents = {};
      dateData.branches.forEach(branchInfo => {
        const branchData = branches.find(b => b.branchCode === branchInfo.branchCode);
        if (branchData && branchData.rollRanges && branchData.rollRanges.length > 0) {
          branchData.rollRanges.forEach(range => {
            const key = `${branchInfo.branchCode}-${range.college}`;
            if (!branchCollegeStudents[key]) {
              branchCollegeStudents[key] = {
                branchCode: branchInfo.branchCode,
                college: range.college,
                students: []
              };
            }
            const start = parseInt(range.start);
            const end = parseInt(range.end);
            const year = range.year || '24';
            
            for (let roll = start; roll <= end; roll++) {
              const rollWithOffset = roll + 1000;
              const rollStr = rollWithOffset.toString().padStart(4, '0');
              const fullEnrollment = `${range.college}${branchInfo.branchCode}${year}${rollStr}`;
              
              branchCollegeStudents[key].students.push({
                rollNumber: rollStr,
                fullEnrollment: fullEnrollment,
                college: range.college,
                branch: branchInfo.branchCode,
                year: year,
                isAbsent: absentStudents.has(fullEnrollment),
                groupKey: key
              });
            }
          });
        }
      });
      
      // Flatten groups into students array
      const allGroups = Object.values(branchCollegeStudents);
      
      if (seatingStyle === 'sequential') {
        allGroups.forEach(group => {
          group.students.forEach(student => {
            allStudents.push(student);
          });
        });
      } else {
        // Interleave students from different branch-college groups
        const maxStudentsPerGroup = Math.max(...allGroups.map(g => g.students.length));
        for (let i = 0; i < maxStudentsPerGroup; i++) {
          allGroups.forEach(group => {
            if (group.students[i]) {
              allStudents.push(group.students[i]);
            }
          });
        }
      }
    }
    
    // Set groupKey for students if not already set (used for coloring)
    allStudents = allStudents.map(student => ({
      ...student,
      groupKey: student.groupKey || `${student.branch}-${student.college}`
    }));

    // Distribute students across rooms based on selected seating style

    // Distribute students across rooms based on selected seating style
    const roomCapacity = room.rows * room.cols;
    const { rows, cols } = room;
    const seatGrid = Array(rows).fill(null).map(() => Array(cols).fill(null));
    
    // Copy pool so we can remove students as we assign them
    const pool = [...allStudents];

    // Helper: choose a pair of students (prefer different groupKey)
    const choosePair = () => {
      if (pool.length === 0) return null;
      if (pool.length === 1) return pool.shift();

      const first = pool.shift();
      // find a student with a different groupKey
      let idx = -1;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].groupKey !== first.groupKey) {
          idx = i; break;
        }
      }
      let second;
      if (idx !== -1) {
        second = pool.splice(idx, 1)[0];
      } else {
        second = pool.shift();
      }
      return [first, second];
    };

    const chooseStudentForGrid = (leftGroup, topGroup) => {
      if (pool.length === 0) return null;

      if (seatingStyle === 'sequential') {
        return pool.shift();
      }

      let index = -1;
      const avoidGroups = seatingStyle === 'chessboard'
        ? [leftGroup, topGroup].filter(Boolean)
        : [leftGroup].filter(Boolean);

      for (let i = 0; i < pool.length; i++) {
        const studentGroup = pool[i].groupKey;
        if (!avoidGroups.includes(studentGroup)) {
          index = i;
          break;
        }
      }

      // Fallback: try to satisfy only leftGroup (for chessboard)
      if (index === -1 && seatingStyle === 'chessboard' && leftGroup) {
        for (let i = 0; i < pool.length; i++) {
          const studentGroup = pool[i].groupKey;
          if (studentGroup !== leftGroup) {
            index = i;
            break;
          }
        }
      }

      // Fallback to first available student
      if (index === -1) {
        index = 0;
      }

      const chosen = pool[index];
      pool.splice(index, 1);
      return chosen;
    };

    // Place students column by column (standard column-wise layout)
    for (let col = 0; col < cols; col++) {
      for (let row = 0; row < rows; row++) {
        const leftSeat = col > 0 ? seatGrid[row][col - 1] : null;
        const topSeat = row > 0 ? seatGrid[row - 1][col] : null;

        const leftGroup = leftSeat?.groupKey || null;
        const topGroup = topSeat?.groupKey || null;

        // Choose either single student or pair based on enableDual
        let chosen = null;
        if (enableDual) {
          const pair = choosePair();
          if (pair) chosen = pair;
        } else {
          chosen = chooseStudentForGrid(leftGroup, topGroup);
        }

        if (chosen) {
          const groupKey = Array.isArray(chosen) ? `${chosen[0].groupKey}|${(chosen[1] && chosen[1].groupKey) || ''}` : chosen.groupKey;
          seatGrid[row][col] = {
            seatNumber: currentSeat++,
            row: row + 1,
            col: col + 1,
            student: chosen,
            isEmpty: false,
            groupKey: groupKey
          };
        } else {
          seatGrid[row][col] = {
            seatNumber: currentSeat++,
            row: row + 1,
            col: col + 1,
            student: null,
            isEmpty: true,
            groupKey: null
          };
        }
      }
    }

    // Convert grid to array of rows for rendering
    for (let row = 0; row < rows; row++) {
      seats.push(seatGrid[row]);
    }

    console.log(`[SeatingPreview] Generated seating for ${room.roomName}:`, {
      totalSeats: roomCapacity,
      filledSeats: allStudents.length,
      emptySeats: roomCapacity - allStudents.length,
      uniqueStudents: new Set(allStudents.map(s => s.fullEnrollment)).size
    });

    return {
      date,
      roomName: room.roomName,
      seats,
      totalStudents: allStudents.length,
      emptySeats: roomCapacity - allStudents.length,
      branches: [...new Set(allStudents.map(s => s.branch))],
      colleges: [...new Set(allStudents.map(s => s.college))],
      branchCollegeGroups: [...new Set(allStudents.map(s => s.groupKey))],
      subjects: dateData.subjects,
      roomNumber: room.roomNumber,
      block: room.block
    };
  };

  // Toggle absent status for a student
  const toggleAbsent = (enrollmentNumber) => {
    setAbsentStudents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(enrollmentNumber)) {
        newSet.delete(enrollmentNumber);
        addToast(`Student ${enrollmentNumber} marked as present`, 'info');
      } else {
        newSet.add(enrollmentNumber);
        addToast(`Student ${enrollmentNumber} marked as ABSENT`, 'warning');
      }
      return newSet;
    });
  };

  // Drag and drop handlers
  const handleDragStart = (seat) => {
    if (!seat.student) return;
    const students = Array.isArray(seat.student) ? seat.student : [seat.student];
    if (students.every(s => s?.isAbsent)) return;
    setDraggedSeat(seat);
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetSeat) => {
    e.preventDefault();
    if (!draggedSeat || !targetSeat) return;
    
    // Don't drop on same seat or on target where all students are absent
    if (draggedSeat.seatNumber === targetSeat.seatNumber) return;
    if (!targetSeat.student) return;
    const targetStudents = Array.isArray(targetSeat.student) ? targetSeat.student : [targetSeat.student];
    if (targetStudents.every(s => s?.isAbsent)) return;
    
    // Swap students between seats
    const currentArrangement = seatingArrangements[selectedRoom];
    if (!currentArrangement) return;
    
    const newSeats = currentArrangement.seats.map(row => 
      row.map(seat => {
        if (seat.seatNumber === draggedSeat.seatNumber) {
          return { ...seat, student: targetSeat.student };
        }
        if (seat.seatNumber === targetSeat.seatNumber) {
          return { ...seat, student: draggedSeat.student };
        }
        return seat;
      })
    );
    
    setSeatingArrangements(prev => ({
      ...prev,
      [selectedRoom]: { ...currentArrangement, seats: newSeats }
    }));
    
    addToast('Students swapped successfully', 'success');
    setDraggedSeat(null);
    setIsDragging(false);
  };

  const handleDragEnd = () => {
    setDraggedSeat(null);
    setIsDragging(false);
  };

  const handleDownloadPDF = () => {
    // Create a clean PDF window with only the seating plan content
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      addToast('Please allow popups to download PDF', 'error');
      return;
    }

    const currentDate = currentArrangement.date;
    const subjectsList = currentArrangement.subjects?.map(s => `${s.subjectCode} (${s.subjectName || 'N/A'})`).join(', ') || 'N/A';
    const branchesList = currentArrangement.branches?.join(', ') || 'N/A';
    const collegesList = currentArrangement.colleges?.join(', ') || 'N/A';
    const totalSubjects = currentArrangement.subjects?.length || 0;
    
    // Generate seating grid HTML
    let seatingHTML = '';
    currentArrangement.seats.forEach((row, rowIndex) => {
      seatingHTML += '<div class="seat-row">';
      row.forEach((seat) => {
        const bgColor = seat.groupKey ? getGroupColor(seat.groupKey) : '#c3b8b8';
        const textColor = seat.groupKey ? 'black' : '#120606';
        let content = '<span class="empty">-</span>';
        if (seat.student) {
          if (Array.isArray(seat.student)) {
            const enrolls = seat.student.map(s => s.fullEnrollment).join('<br/>');
            const infos = seat.student.map(s => `${s.branch}-${s.college}`).join('<br/>');
            content = `<span class="enroll">${enrolls}</span><span class="info">${infos}</span>`;
          } else {
            content = `<span class="enroll">${seat.student.fullEnrollment}</span><span class="info">${seat.student.branch}-${seat.student.college}</span>`;
          }
        }
        seatingHTML += `<div class="seat-box" style="background:${bgColor};color:${textColor}">${content}</div>`;
      });
      seatingHTML += '</div>';
    });

    // Generate legend HTML
    let legendHTML = '';
    currentArrangement.branchCollegeGroups?.forEach((group) => {
      legendHTML += `<div class="legend-item"><span class="color-box" style="background:${getGroupColor(group)}"></span><span>${group}</span></div>`;
    });

    const lookupUrl = `${window.location.origin}/seating-lookup`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(lookupUrl)}`;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Seating Plan - ${currentArrangement.roomName}</title>
        <style>
          @page { size: A4 landscape; margin: 10mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { font-family: Arial, sans-serif; padding: 20px; background: white; color: #111; }
          .header-container { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 2px solid #333; padding-bottom: 10px; }
          .header { text-align: left; }
          .header h1 { font-size: 18px; margin-bottom: 5px; }
          .header .meta { font-size: 12px; color: #555; }
          .qr-container { display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 8px; color: #555; text-align: center; }
          .qr-code { width: 70px; height: 70px; margin-bottom: 2px; border: 1px solid #ddd; padding: 2px; }
          .info-section { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 11px; margin-bottom: 15px; padding: 10px; background: #f9f9f9; border: 1px solid #ddd; }
          .info-section div { display: flex; flex-direction: column; }
          .info-section strong { color: #333; margin-bottom: 2px; }
          .seating-grid { display: flex; flex-direction: column; gap: 6px; margin-bottom: 15px; }
          .seat-row { display: flex; gap: 6px; justify-content: center; }
          .seat-box { width: 100px; height: 65px; border: 1px solid #333; border-radius: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 9px; }
          .seat-box .enroll { font-weight: bold; font-size: 10px; text-align: center; word-break: break-all; line-height: 1.1; }
          .seat-box .info { font-size: 8px; margin-top: 2px; }
          .seat-box .empty { font-size: 14px; color: #ccc; }
          .legend { display: flex; flex-wrap: wrap; gap: 15px; font-size: 10px; margin-bottom: 10px; }
          .legend-item { display: flex; align-items: center; gap: 5px; }
          .color-box { width: 15px; height: 15px; border: 1px solid #333; border-radius: 3px; }
          .footer { font-size: 10px; text-align: center; border-top: 1px solid #333; padding-top: 10px; }
          @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
        </style>
      </head>
      <body>
        <div class="header-container">
          <div class="header">
            <h1>📍 ${examCenter || 'CENTER'} - EXAMINATION SITTING PLAN - ${new Date().getFullYear()}</h1>
            <div class="meta">Room: ${currentArrangement.roomName} | Date: ${currentDate}</div>
          </div>
          <div class="qr-container">
            <img class="qr-code" src="${qrCodeUrl}" alt="QR Code" />
            <span>Scan to Find Seat Online</span>
          </div>
        </div>
        
        <div class="info-section">
          <div>
            <strong>Exam Date:</strong>
            <span>${currentDate}</span>
          </div>
          <div>
            <strong>Room Number:</strong>
            <span>${currentArrangement.roomName}</span>
          </div>
          <div>
            <strong>Total Subjects (${totalSubjects}):</strong>
            <span>${subjectsList}</span>
          </div>
          <div>
            <strong>Branches & Colleges:</strong>
            <span>Branches: ${branchesList} | Colleges: ${collegesList}</span>
          </div>
        </div>

        <div class="seating-grid">
          ${seatingHTML}
        </div>

        <div class="legend">
          <strong>Branch-College Colors:</strong>
          ${legendHTML}
        </div>

        <div class="footer">
          <div>Total Students: ${currentArrangement.totalStudents} | Empty Seats: ${currentArrangement.emptySeats}</div>
          <div style="margin-top:5px;">Invigilator Sign: _________________ | Date: _________________</div>
        </div>
        
        <script>window.onload = () => { setTimeout(() => { window.print(); window.close(); }, 500); };</script>
      </body>
      </html>
    `);
    printWindow.document.close();
    addToast('PDF download started...', 'success');
  };

  const handlePrint = () => {
    handleDownloadPDF();
  };

  // Save plan to database
  const handleSavePlan = async () => {
    try {
      addToast('Saving seating plan...', 'info');
      
      // Check if planId is provided
      if (!planId) {
        addToast('No plan ID found. Please create a plan first.', 'error');
        return;
      }

      // Save all seating arrangements for all dates
      const allSeatAssignments = [];
      const scheduledDates = [];
      
      dateAnalysis.forEach(dateData => {
        // Build proper subjects array for scheduledDates
        const scheduledSubjects = [];
        dateData.subjects.forEach(subj => {
          const branchInfo = dateData.branches.find(b => 
            subjects[b.branchCode]?.some(s => s.code === subj.subjectCode)
          );
          scheduledSubjects.push({
            branchCode: branchInfo?.branchCode || subj.branchCode || '',
            subjectCode: subj.subjectCode
          });
        });

        // Add to scheduled dates - use ISO string format
        scheduledDates.push({
          date: dateData.date,
          branches: dateData.branches.map(b => b.branchCode),
          subjects: scheduledSubjects,
          totalStudents: dateData.totalStudents || 0,
          seatsAvailable: dateData.seatsAvailable || 0
        });

        // Generate and save seat assignments for each room
        rooms.forEach(room => {
          // Prefer the currently rendered arrangement if available (preserves manual edits)
          const existing = seatingArrangements[room.roomId];
          const visibleStudents = filterAllocatedStudents(expandedAllocations, room.roomId, dateData.date);
          const arrangement = existing && existing.date === dateData.date ? existing : generateSeatingForDate(dateData.date, room, visibleStudents, dualOccupancy);
          if (arrangement && arrangement.seats) {
            arrangement.seats.forEach(row => {
              row.forEach(seat => {
                if (seat.student) {
                  const rollNumbers = Array.isArray(seat.student) ? seat.student.map(s => s.fullEnrollment) : [seat.student.fullEnrollment];
                  const branchCodes = Array.isArray(seat.student) ? seat.student.map(s => s.branch) : [seat.student.branch];
                  const collegeCodes = Array.isArray(seat.student) ? seat.student.map(s => s.college) : [seat.student.college];
                  allSeatAssignments.push({
                    date: dateData.date,
                    seatNumber: seat.seatNumber,
                    row: seat.row,
                    col: seat.col,
                    rollNumbers,
                    branchCodes,
                    collegeCodes,
                    subjectCode: dateData.subjects?.[0]?.subjectCode || ''
                  });
                }
              });
            });
          }
        });
      });

      // Get branch groups data
      const branchGroupsData = branches.map(branch => ({
        branchCode: branch.branchCode,
        totalStudents: branch.totalStudents,
        colleges: branch.rollRanges?.map(range => ({
          collegeCode: range.college,
          year: range.year || '24',
          rollRanges: [{
            start: range.start,
            end: range.end,
            count: range.count
          }]
        })) || []
      }));

      // Get subjects data
      const subjectsData = [];
      Object.entries(subjects).forEach(([branchCode, branchSubjects]) => {
        branchSubjects.forEach(subj => {
          subjectsData.push({
            branchCode,
            subjectCode: subj.code,
            subjectName: subj.name
          });
        });
      });

      // Update plan with all data
      const { updateExamPlan } = await import('../api/examPlanner.api');
      const updateData = {
        seatAssignments: allSeatAssignments,
        scheduledDates: scheduledDates,
        branchGroups: branchGroupsData,
        subjects: subjectsData,
        rooms: rooms,
        seatingStyle: seatingStyle,
        dualOccupancy: dualOccupancy,
        status: 'completed',
        name: `Exam Plan ${new Date().toLocaleDateString('en-IN')}`,
        academicYear: '2024-2025'
      };

      console.log('Saving plan with data:', updateData);
      const response = await updateExamPlan(planId, updateData);

      if (response.success) {
        addToast('Seating plan saved successfully!', 'success');
        if (onSave) {
          onSave(response.data?.plan);
        }
      } else {
        addToast('Error saving plan: ' + (response.message || 'Unknown error'), 'error');
      }
    } catch (error) {
      console.error('Error saving plan:', error);
      addToast('Error saving seating plan: ' + (error.message || 'Unknown error'), 'error');
    }
  };

  // Generate distinct colors for branch-college groups
  const getGroupColor = (groupKey) => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', 
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
      '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#D5A6BD',
      '#A9DFBF', '#F9E79F', '#D7BDE2', '#AED6F1', '#FAD7A0'
    ];
    
    // Generate hash from groupKey
    let hash = 0;
    for (let i = 0; i < groupKey.length; i++) {
      const char = groupKey.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    
    return colors[Math.abs(hash) % colors.length];
  };

  // Render Professional Document View
  const renderProfessionalView = () => {
    const currentRoom = rooms.find(r => r.roomId === selectedRoom);
    const absent = Array.from(absentStudents).length;
    const present = currentArrangement.totalStudents - absent;
    
    return (
      <div className="professional-doc-container">
        {/* Header */}
        <div className="prof-header">
            <div className="prof-institution">
              <h2 className="prof-main">📍 {examCenter || 'CENTER'} - EXAMINATION SITTING PLAN - {new Date().getFullYear()}</h2>
            </div>
          
          <div className="prof-qr-section">
            <img 
              src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(window.location.origin + '/seating-lookup')}`}
              alt="QR Code"
              className="prof-qr-code"
            />
            <span className="prof-qr-label">Scan for Digital Lookup</span>
          </div>
        </div>

        {/* Room Information */}
        <div className="prof-room-info">
          <div className="prof-info-box">
            <span className="prof-label">Exam Date:</span>
            <span className="prof-value">{selectedDate}</span>
          </div>
          <div className="prof-info-box">
            <span className="prof-label">Room No:</span>
            <span className="prof-value">{currentRoom?.roomName}</span>
          </div>
          <div className="prof-info-box">
            <span className="prof-label">Block:</span>
            <span className="prof-value">{currentRoom?.block || 'N/A'}</span>
          </div>
          <div className="prof-info-box">
            <span className="prof-label">Exam Type:</span>
            <span className="prof-value">{examType}</span>
          </div>
        </div>

        {/* Branch-wise Allocation Table */}
        <div className="prof-allocation-section">
          <h3>📊 Student Allocation by Branch</h3>
          <table className="prof-allocation-table">
            <thead>
              <tr>
                <th>Branch Code</th>
                <th>Total Students</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Percentage</th>
              </tr>
            </thead>
            <tbody>
              {currentArrangement.branches && currentArrangement.branches.map((branch, idx) => {
                const branchStudents = currentArrangement.branchCollegeGroups?.filter(g => g.startsWith(branch)) || [];
                const branchTotal = branchStudents.length || 0;
                const branchPresent = branchTotal - absent;
                const percentage = branchTotal > 0 ? ((branchPresent / branchTotal) * 100).toFixed(1) : '0';
                
                return (
                  <tr key={idx}>
                    <td>{branch}</td>
                    <td>{branchTotal}</td>
                    <td className="present-cell">{branchPresent}</td>
                    <td className="absent-cell">{absent}</td>
                    <td>{percentage}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Seating Grid */}
        <div className="prof-seating-section">
          <h3>👥 Seating Arrangement Grid</h3>
          <div className="prof-grid-header">
            <div className="prof-grid-title">Room: {currentRoom?.roomName} | Capacity: {currentRoom?.rows * currentRoom?.cols}</div>
            <div className="prof-invigilator">👤 INVIGILATOR / FRONT</div>
          </div>
          
          <div className="prof-seating-grid">
            {currentArrangement.seats.map((row, rowIdx) => (
              <div key={rowIdx} className="prof-seat-row">
                {row.map((seat) => {
                  const students = seat.student ? (Array.isArray(seat.student) ? seat.student : [seat.student]) : [];
                  const anyAbsent = students.some(s => s?.isAbsent);
                  return (
                    <div
                      key={seat.seatNumber}
                      className={`prof-seat ${seat.isEmpty ? 'empty' : 'occupied'} ${anyAbsent ? 'absent' : ''}`}
                      style={{
                        backgroundColor: anyAbsent ? '#ffcccc' : (seat.isEmpty ? '#f0f0f0' : getGroupColor(seat.groupKey)),
                      }}
                      title={students.length ? students.map(s => s.fullEnrollment).join(' / ') : 'Empty'}
                    >
                      {students.length ? (
                        <div className="prof-seat-content">
                          {students.map((s, idx) => (
                            <div key={s.fullEnrollment || idx} className="prof-student-line">
                              <div className="prof-enrollment">{s.fullEnrollment}</div>
                              <div className="prof-branch">{s.branch}</div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="prof-seat-empty">-</div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Statistics */}
        <div className="prof-stats-section">
          <div className="prof-stat-box">
            <span className="prof-stat-label">Total Students:</span>
            <span className="prof-stat-value">{currentArrangement.totalStudents}</span>
          </div>
          <div className="prof-stat-box present">
            <span className="prof-stat-label">Present:</span>
            <span className="prof-stat-value">{present}</span>
          </div>
          <div className="prof-stat-box absent">
            <span className="prof-stat-label">Absent:</span>
            <span className="prof-stat-value">{absent}</span>
          </div>
          <div className="prof-stat-box">
            <span className="prof-stat-label">Empty Seats:</span>
            <span className="prof-stat-value">{currentArrangement.emptySeats}</span>
          </div>
        </div>

        {/* Invigilator Section */}
        <div className="prof-invigilator-section">
          <h3>Invigilator Sign-Off</h3>
          <div className="prof-signature-boxes">
            <div className="prof-signature-box">
              <label>Primary Invigilator</label>
              <div className="prof-signature-line"></div>
              <span className="prof-signature-date">Date: ___________</span>
            </div>
            <div className="prof-signature-box">
              <label>Secondary Invigilator</label>
              <div className="prof-signature-line"></div>
              <span className="prof-signature-date">Date: ___________</span>
            </div>
            <div className="prof-signature-box">
              <label>Observer</label>
              <div className="prof-signature-line"></div>
              <span className="prof-signature-date">Date: ___________</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="prof-footer">
          <p>Confidential - For Examination Use Only</p>
          <p>Generated on: {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}</p>
        </div>
      </div>
    );
  };

  const currentArrangement = seatingArrangements[selectedRoom];

  console.log(`[SeatingPreview] Render state:`, {
    selectedRoom,
    selectedDate,
    cleanDate: extractCleanDate(selectedDate),
    arrangementsLoaded: !!seatingArrangements,
    arrangementKeys: Object.keys(seatingArrangements),
    currentArrangementExists: !!currentArrangement,
    totalStudents: currentArrangement?.totalStudents || 0,
    emptySeats: currentArrangement?.emptySeats || 0,
    expandedAllocations: expandedAllocations.length,
    roomsAvailable: rooms?.length || 0
  });

  if (!currentArrangement) {
    console.warn(`[SeatingPreview] ⚠️  NO ARRANGEMENT for room: ${selectedRoom}`);
    console.warn(`[SeatingPreview] Available rooms:`, Object.keys(seatingArrangements));
    console.warn(`[SeatingPreview] Expanded allocations count:`, expandedAllocations.length);
    return (
      <div className="seating-preview">
        <div className="preview-header">
          <h2>Step 4: Seating Preview</h2>
          <p>Generate and view seating arrangement</p>
        </div>
        <div className="preview-loading">
          <p>Generating seating arrangement...</p>
          <p style={{ fontSize: '0.9em', color: '#999' }}>
            Debug: {expandedAllocations?.length > 0 ? `${expandedAllocations.length} students allocated` : 'No allocations expanded - check data flow'}
          </p>
        </div>
      </div>
    );
  }

  // If professional view is selected, show professional document
  if (viewMode === 'professional') {
    return (
      <div className="seating-preview prof-view-wrapper">
        <div className="preview-header">
          <h2>Professional Document View</h2>
          <div style={{ textAlign: 'center', marginTop: '10px' }}>
            <button 
              onClick={() => setViewMode('current')}
              className="back-to-interactive"
              style={{
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                color: 'white',
                border: 'none',
                padding: '10px 20px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600'
              }}
            >
              ← Back to Interactive View
            </button>
          </div>
        </div>
        
        <div className="preview-controls">
          <div className="date-selector">
            <label>Select Exam Date:</label>
            <select 
              value={selectedDate} 
              onChange={(e) => setSelectedDate(e.target.value)}
            >
              {dateAnalysis.map(d => (
                <option key={d.date} value={d.date}>
                  {d.date} - {d.branches.map(b => b.branchCode).join(', ')}
                </option>
              ))}
            </select>
          </div>

          <div className="room-selector">
            <label>Select Room:</label>
            <select 
              value={selectedRoom} 
              onChange={(e) => setSelectedRoom(e.target.value)}
            >
              {rooms.map(room => (
                <option key={room.roomId} value={room.roomId}>
                  {room.roomName} ({room.rows * room.cols} seats)
                </option>
              ))}
            </select>
          </div>

          <div className="action-buttons">
            <button 
              className="view-btn active"
              onClick={() => setViewMode('current')}
            >
              📋 Back to Interactive
            </button>
            <button className="download-btn" onClick={handleDownloadPDF}>⬇️ Download as PDF</button>
            <button className="print-btn" onClick={handlePrint}>🖨️ Print Document</button>
          </div>
        </div>

        {renderProfessionalView()}

        <div className="page-footer">
          <div className="footer-actions">
            <button className="back-btn" onClick={onBack}>← Back to Schedule</button>
            <button className="reset-btn" onClick={onReset}>Start Over</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="seating-preview">
      {/* Header */}
      <div className="preview-header">
        <h2>Step 4: Seating Preview</h2>
        <p>Review and download seating arrangement</p>
      </div>

      {/* Controls */}
      <div className="preview-controls">
        <div className="date-selector">
          <label>Select Exam Date:</label>
          <select 
            value={selectedDate} 
            onChange={(e) => setSelectedDate(e.target.value)}
          >
            {dateAnalysis.map(d => (
              <option key={d.date} value={d.date}>
                {d.date} - {d.branches.map(b => b.branchCode).join(', ')}
              </option>
            ))}
          </select>
        </div>

        <div className="room-selector">
          <label>Select Room:</label>
          <select 
            value={selectedRoom} 
            onChange={(e) => setSelectedRoom(e.target.value)}
          >
            {rooms.map(room => (
              <option key={room.roomId} value={room.roomId}>
                {room.roomName} ({room.rows * room.cols} seats)
              </option>
            ))}
          </select>
        </div>

        <div className="style-selector">
          <label>Seating Style:</label>
          <select 
            value={seatingStyle} 
            onChange={(e) => setSeatingStyle(e.target.value)}
          >
            <option value="sequential">Sequential</option>
            <option value="alternating">Alternating Branches</option>
            <option value="chessboard">Chessboard (Jumbled)</option>
          </select>
        </div>

        <div className="dual-toggle">
          <label>
            <input type="checkbox" checked={dualOccupancy} onChange={(e) => setDualOccupancy(e.target.checked)} />
            Dual Occupancy (2 students / seat)
          </label>
        </div>

        <div className="action-buttons">
          <button 
            className={`view-btn ${viewMode === 'professional' ? 'active' : ''}`}
            onClick={() => setViewMode(viewMode === 'professional' ? 'current' : 'professional')}
            title="Toggle between interactive and professional document view"
          >
            📄 {viewMode === 'professional' ? 'Interactive View' : 'Professional View'}
          </button>
          <button className="print-btn" onClick={handlePrint}>🖨️ Print</button>
          <button className="download-btn" onClick={handleDownloadPDF}>⬇️ Download PDF</button>
          <button className="save-btn" onClick={handleSavePlan}>💾 Save Plan</button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="preview-stats">
        <div className="stat">
          <span className="stat-label">Date:</span>
          <span className="stat-value">{currentArrangement.date}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Room:</span>
          <span className="stat-value">{currentArrangement.roomName}</span>
        </div>
        {examCenter && (
          <div className="stat">
            <span className="stat-label">Center:</span>
            <span className="stat-value">{examCenter}</span>
          </div>
        )}
        {examType && (
          <div className="stat">
            <span className="stat-label">Type:</span>
            <span className="stat-value">{examType}</span>
          </div>
        )}
        <div className="stat">
          <span className="stat-label">Students:</span>
          <span className="stat-value">{currentArrangement.totalStudents}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Empty:</span>
          <span className="stat-value">{currentArrangement.emptySeats}</span>
        </div>
        {absentStudents.size > 0 && (
          <div className="stat absent-stat">
            <span className="stat-label">Absent:</span>
            <span className="stat-value">{absentStudents.size}</span>
          </div>
        )}
      </div>
      
      {/* Instructions */}
      <div className="preview-instructions">
        <span>🖱️ Click roll number to mark absent/present (A)</span>
        <span>🔄 Drag & drop to swap students</span>
      </div>

      {/* Seating Grid - COLUMN-WISE layout */}
      <div className="seating-layout-container">
        {/* Center Header */}
        <div className="layout-header">
          <div className="center-label">📍 {examCenter || 'CENTER'}</div>
          <div className="exam-title">- EXAMINATION SITTING PLAN - {new Date().getFullYear()}</div>
          <div className="room-label">
            Room No: {currentArrangement.roomNumber || currentArrangement.roomName}
            {currentArrangement.block && ` - ${currentArrangement.block}`}
          </div>
          <div className="invigilator-box">
            <span>👤 INVIGILATORS</span>
          </div>
        </div>

        {/* Seating Grid - Column-wise: Fill Column 1 (all rows), then Column 2 */}
        <div className={`seating-grid-display column-wise ${isDragging ? 'dragging' : ''}`}>
          {currentArrangement.seats.map((row, rowIndex) => (
            <div key={rowIndex} className="seat-row">
              {row.map((seat) => (
                <div 
                  key={seat.seatNumber} 
                  className={`seat-box ${seat.isEmpty ? 'empty' : 'occupied'} ${seat.groupKey ? `group-${seat.groupKey}` : ''} ${draggedSeat?.seatNumber === seat.seatNumber ? 'dragging' : ''}`}
                  style={{
                    backgroundColor: (Array.isArray(seat.student) ? seat.student.some(s => s?.isAbsent) : seat.student?.isAbsent) ? '#ff4444' : (seat.groupKey ? getGroupColor(seat.groupKey) : 'transparent'),
                    opacity: (Array.isArray(seat.student) ? seat.student.some(s => s?.isAbsent) : seat.student?.isAbsent) ? 0.6 : 1,
                    cursor: seat.student ? 'move' : 'default'
                  }}
                  title={seat.student ? 
                    (Array.isArray(seat.student) ? seat.student.map(s => `${s.fullEnrollment} - ${s.branch}`).join(' / ') : `${seat.student.fullEnrollment} - ${seat.student.branch} - ${seat.student.college}`) + ' (Click roll to toggle absent)'
                    : 'Empty Seat'
                  }
                  draggable={!!seat.student && !(Array.isArray(seat.student) ? seat.student.every(s => s?.isAbsent) : seat.student?.isAbsent)}
                  onDragStart={() => handleDragStart(seat)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, seat)}
                  onDragEnd={handleDragEnd}
                >
                  {seat.student ? (
                    Array.isArray(seat.student) ? (
                      <div className="dual-students">
                        {seat.student.map((s, idx) => (
                          <div key={s.fullEnrollment || idx} className={`student-entry ${s?.isAbsent ? 'absent' : ''}`}>
                            <span className="full-roll-number" onClick={(e) => { e.stopPropagation(); toggleAbsent(s.fullEnrollment); }} style={{ cursor: 'pointer' }}>{s.fullEnrollment}</span>
                            <span className="branch-code">{s.branch}-{s.college}</span>
                            {s.isAbsent && <span className="absent-badge">A</span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <>
                        <span className="full-roll-number" onClick={(e) => { e.stopPropagation(); toggleAbsent(seat.student.fullEnrollment); }} style={{ cursor: 'pointer' }}>{seat.student.fullEnrollment}</span>
                        <span className="branch-code">{seat.student.branch}-{seat.student.college}</span>
                        {seat.student.isAbsent && <span className="absent-badge">A</span>}
                      </>
                    )
                  ) : (
                    <span className="empty-marker">-</span>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="layout-legend">
          <div className="legend-title">Branch-College Colors:</div>
          {currentArrangement.branchCollegeGroups?.map((group, idx) => (
            <div key={group} className="legend-item">
              <span 
                className="color-box" 
                style={{ backgroundColor: getGroupColor(group) }}
              ></span>
              <span className="branch-label">{group}</span>
            </div>
          ))}
        </div>

        {/* Footer Info */}
        <div className="layout-footer">
          <div className="footer-row">
            <span>📅 Examination Date: {currentArrangement.date}</span>
            <span>⏰ Time: ________________</span>
          </div>
          <div className="footer-row">
            <span>📋 Subject: {currentArrangement.subjects?.map(s => s.subjectCode).join(', ') || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="page-footer">
        <div className="footer-actions">
          <button className="back-btn" onClick={onBack}>
            ← Back to Schedule
          </button>
          <button className="reset-btn" onClick={onReset}>
            Start Over
          </button>
        </div>
      </div>
    </div>
  );
};

export default SeatingPreview;
