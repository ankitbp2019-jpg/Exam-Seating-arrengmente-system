import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { ExamPlan } from '../models/ExamPlan.js';
import { SeatingPlan } from '../models/SeatingPlan.js';
import { logger } from '../utils/logger.js';

/**
 * Public lookup for student seating arrangement by roll number
 * @route   GET /api/public/lookup/:rollNumber
 * @access  Public
 */
export const lookupSeating = asyncHandler(async (req, res) => {
  const { rollNumber } = req.params;

  if (!rollNumber) {
    return res.status(400).json(
      new ApiResponse(false, 'Roll number is required')
    );
  }

  try {
    logger.info(`Public seating lookup query for roll number: ${rollNumber}`);
    const studentAssignments = [];
    const normalizedRoll = rollNumber.trim().toUpperCase();

    // 1. Search in ExamPlan (new wizard flow)
    const examPlans = await ExamPlan.find({
      "seatAssignments.rollNumber": normalizedRoll
    }).lean();

    examPlans.forEach(plan => {
      const mySeats = plan.seatAssignments.filter(s => 
        s.rollNumber && s.rollNumber.toUpperCase() === normalizedRoll
      );

      mySeats.forEach(seat => {
        const subject = plan.subjects.find(sub => sub.subjectCode === seat.subjectCode);
        const room = plan.rooms.find(r => r.roomId === seat.roomId || r.roomName === seat.roomNumber);

        // Find all student seats in this room for this date/session
        const allRoomSeats = plan.seatAssignments.filter(s => 
          s.date && seat.date && 
          new Date(s.date).toISOString().split('T')[0] === new Date(seat.date).toISOString().split('T')[0] &&
          s.roomNumber === seat.roomNumber
        ).map(s => ({
          seatNumber: s.seatNumber,
          row: s.row,
          col: s.col,
          rollNumber: s.rollNumber,
          branchCode: s.branchCode,
          collegeCode: s.collegeCode,
          subjectCode: s.subjectCode
        }));

        studentAssignments.push({
          source: 'ExamPlan',
          planId: plan._id,
          planName: plan.name,
          academicYear: plan.academicYear,
          date: seat.date,
          session: subject?.session || 'morning',
          seatNumber: seat.seatNumber,
          row: seat.row,
          col: seat.col,
          rollNumber: seat.rollNumber,
          branchCode: seat.branchCode,
          collegeCode: seat.collegeCode,
          subjectCode: seat.subjectCode,
          subjectName: subject ? subject.subjectName : 'N/A',
          roomNumber: seat.roomNumber || 'N/A',
          roomConfig: {
            rows: room ? room.rows : 6,
            cols: room ? room.cols : 8,
          },
          allRoomSeats
        });
      });
    });

    // 2. Search in SeatingPlan (simple generator flow)
    const seatingPlans = await SeatingPlan.find({
      "seats.enrollmentNumber": normalizedRoll
    }).populate('scheduleId').lean();

    seatingPlans.forEach(plan => {
      const mySeats = plan.seats.filter(s => 
        s.enrollmentNumber && s.enrollmentNumber.toUpperCase() === normalizedRoll
      );

      mySeats.forEach(seat => {
        const room = plan.rooms.find(r => r.roomNumber === seat.roomNumber);

        const allRoomSeats = plan.seats.filter(s => 
          s.roomNumber === seat.roomNumber
        ).map(s => ({
          seatNumber: s.seatNumber,
          row: s.row,
          col: s.col,
          rollNumber: s.enrollmentNumber,
          branchCode: s.enrollmentNumber ? s.enrollmentNumber.substring(4, 6) : '',
          status: s.status
        }));

        studentAssignments.push({
          source: 'SeatingPlan',
          planId: plan._id,
          planName: plan.scheduleId?.description || 'Seating Plan',
          academicYear: 'N/A',
          date: plan.date,
          session: plan.session,
          seatNumber: seat.seatNumber,
          row: seat.row,
          col: seat.col,
          rollNumber: seat.enrollmentNumber,
          branchCode: seat.enrollmentNumber ? seat.enrollmentNumber.substring(4, 6) : 'N/A',
          collegeCode: seat.enrollmentNumber ? seat.enrollmentNumber.substring(0, 4) : 'N/A',
          subjectCode: plan.scheduleId?.subjectCode || 'N/A',
          subjectName: plan.scheduleId?.subjectName || 'N/A',
          roomNumber: seat.roomNumber,
          roomConfig: {
            rows: room ? room.rows : 6,
            cols: room ? room.cols : 8
          },
          allRoomSeats
        });
      });
    });

    return res.status(200).json(
      new ApiResponse(true, 'Seating arrangements retrieved', {
        rollNumber: normalizedRoll,
        totalExams: studentAssignments.length,
        assignments: studentAssignments
      })
    );
  } catch (error) {
    logger.error('Seating lookup error:', error);
    return res.status(500).json(
      new ApiResponse(false, 'Failed to perform seating lookup: ' + error.message)
    );
  }
});

export default {
  lookupSeating
};
