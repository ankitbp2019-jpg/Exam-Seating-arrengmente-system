import { Student } from '../models/Student.js';
import { Schedule } from '../models/Schedule.js';
import { SeatingArrangement } from '../models/SeatingArrangement.js';
import { logger } from '../utils/logger.js';
import * as seatingService from '../services/seatingGenerationService.js';

// Generate seating arrangement for exam schedule
export const generateSeatingArrangement = async (req, res) => {
  try {
    const userId = req.user.id;
    const { 
      scheduleId, 
      selectedBranches, 
      seatingType = 'branchWise', // 'branchWise' or 'mixed'
      studentsPerBench = 1,
      alternateBranches = false
    } = req.body;

    // Get user with rooms
    const User = (await import('../models/User.js')).default;
    const user = await User.findById(userId);
    if (!user || !user.rooms || user.rooms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No rooms configured. Please add rooms in your profile first.'
      });
    }

    // Get available rooms
    const availableRooms = user.rooms.filter(r => r.isAvailable);
    if (availableRooms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No available rooms. Please mark rooms as available in your profile.'
      });
    }

    // Get schedule
    const schedule = await Schedule.findById(scheduleId);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    // Get students for selected branches
    const students = await Student.find({
      userId,
      branch: { $in: selectedBranches.map(b => b.toUpperCase()) }
    }).sort({ rollNumber: 1 });

    if (students.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No students found for selected branches'
      });
    }

    // Group students by branch
    const studentsByBranch = {};
    students.forEach(student => {
      if (!studentsByBranch[student.branch]) {
        studentsByBranch[student.branch] = [];
      }
      studentsByBranch[student.branch].push(student);
    });

    // Generate arrangements for each exam in schedule
    const arrangements = [];
    let currentRoomIndex = 0;
    let currentSeatNumber = 1;

    for (const exam of schedule.exams) {
      const examDate = exam.date;
      const examTime = exam.time || '10:00 AM';
      
      // Get relevant students for this exam (all branches for now)
      const relevantStudents = [...students];
      
      // Calculate total capacity
      const totalCapacity = availableRooms.reduce((sum, room) => sum + room.capacity, 0);
      
      if (relevantStudents.length > totalCapacity) {
        return res.status(400).json({
          success: false,
          message: `Not enough room capacity for ${exam.subject}. Need ${relevantStudents.length}, have ${totalCapacity}`
        });
      }

      // Distribute students across rooms
      const roomAssignments = [];
      let studentIndex = 0;
      let roomIdx = 0;

      while (studentIndex < relevantStudents.length && roomIdx < availableRooms.length) {
        const room = availableRooms[roomIdx];
        const roomCapacity = Math.min(room.capacity, relevantStudents.length - studentIndex);
        const roomStudents = relevantStudents.slice(studentIndex, studentIndex + roomCapacity);

        // Assign seats
        const seatAssignments = roomStudents.map((student, idx) => ({
          studentId: student._id,
          name: student.name,
          rollNumber: student.rollNumber,
          branch: student.branch,
          seatNumber: idx + 1,
          benchNumber: Math.floor(idx / studentsPerBench) + 1
        }));

        roomAssignments.push({
          roomNumber: room.roomNumber,
          capacity: roomCapacity,
          students: seatAssignments
        });

        studentIndex += roomCapacity;
        roomIdx++;
      }

      arrangements.push({
        examDate,
        examTime,
        subject: exam.subject,
        subjectCode: exam.subjectCode,
        totalStudents: relevantStudents.length,
        roomsUsed: roomAssignments.length,
        roomAssignments
      });
    }

    // Save arrangement to database
    const seatingArrangement = await SeatingArrangement.create({
      userId,
      scheduleId,
      title: `Seating for ${schedule.title}`,
      selectedBranches: selectedBranches.map(b => b.toUpperCase()),
      seatingType,
      arrangements,
      totalStudents: students.length,
      totalRooms: availableRooms.length
    });

    res.status(201).json({
      success: true,
      message: 'Seating arrangement generated successfully',
      data: {
        arrangementId: seatingArrangement._id,
        title: seatingArrangement.title,
        totalStudents: students.length,
        arrangements
      }
    });
  } catch (error) {
    logger.error('Generate seating arrangement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate seating arrangement',
      error: error.message
    });
  }
};

// Get all arrangements for user
export const getArrangements = async (req, res) => {
  try {
    const userId = req.user.id;
    const arrangements = await SeatingArrangement.find({ userId })
      .sort({ createdAt: -1 })
      .populate('scheduleId', 'title');

    res.status(200).json({
      success: true,
      data: { arrangements }
    });
  } catch (error) {
    logger.error('Get arrangements error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get arrangements',
      error: error.message
    });
  }
};

// Get single arrangement with details
export const getArrangementById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const arrangement = await SeatingArrangement.findOne({ _id: id, userId })
      .populate('scheduleId', 'title exams');

    if (!arrangement) {
      return res.status(404).json({
        success: false,
        message: 'Arrangement not found'
      });
    }

    res.status(200).json({
      success: true,
      data: { arrangement }
    });
  } catch (error) {
    logger.error('Get arrangement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get arrangement',
      error: error.message
    });
  }
};

// Delete arrangement
export const deleteArrangement = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const result = await SeatingArrangement.deleteOne({ _id: id, userId });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Arrangement not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Arrangement deleted successfully'
    });
  } catch (error) {
    logger.error('Delete arrangement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete arrangement',
      error: error.message
    });
  }
};

// Get available branches with student counts
export const getBranchStats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    const stats = await Student.aggregate([
      { $match: { userId: new (await import('mongoose')).default.Types.ObjectId(userId) } },
      { $group: { _id: '$branch', count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        branches: stats.map(s => ({ branch: s._id, count: s.count }))
      }
    });
  } catch (error) {
    logger.error('Get branch stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get branch statistics',
      error: error.message
    });
  }
};

// Auto-generate seating arrangement using optimization service
export const autoGenerateSeatingArrangement = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      scheduleId,
      selectedBranches = [],
      seatingStyle = 'sequential',
      roomCapacity = 60
    } = req.body;

    // Validate input
    if (!scheduleId || !selectedBranches.length) {
      return res.status(400).json({
        success: false,
        message: 'scheduleId and selectedBranches are required'
      });
    }

    // Get schedule
    const schedule = await Schedule.findById(scheduleId);
    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Schedule not found'
      });
    }

    // Get students for selected branches
    const students = await Student.find({
      userId,
      branch: { $in: selectedBranches.map(b => b.toUpperCase()) }
    }).select('enrollmentNumber rollNumber name branch year semester');

    if (students.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No students found for selected branches'
      });
    }

    // Build exam schedules from schedule entries
    const examSchedules = schedule.exams.map(exam => ({
      date: exam.date,
      time: exam.time || '10:00 AM',
      subject: exam.subject,
      subjectCode: exam.subjectCode,
      branchCode: exam.branch || selectedBranches[0]
    }));

    // Generate seating arrangements using service
    const arrangements = seatingService.generateSeatingArrangement({
      examSchedules,
      students,
      selectedBranches: selectedBranches.map(b => b.toUpperCase()),
      seatingStyle
    });

    // Calculate statistics
    const statistics = seatingService.calculateStatistics(arrangements);

    // Save to database
    const seatingArrangement = await SeatingArrangement.create({
      userId,
      scheduleId,
      title: `Auto-Generated Seating - ${schedule.title}`,
      selectedBranches: selectedBranches.map(b => b.toUpperCase()),
      seatingType: 'auto-generated',
      arrangements,
      totalStudents: students.length,
      totalRooms: statistics.totalRooms,
      status: 'active'
    });

    res.status(201).json({
      success: true,
      message: 'Seating arrangement auto-generated successfully',
      data: {
        arrangementId: seatingArrangement._id,
        title: seatingArrangement.title,
        arrangements,
        statistics,
        totalStudents: students.length,
        totalRooms: statistics.totalRooms
      }
    });
  } catch (error) {
    logger.error('Auto-generate seating arrangement error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to auto-generate seating arrangement',
      error: error.message
    });
  }
};

// Get seating arrangement preview (before finalizing)
export const getArrangementPreview = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const arrangement = await SeatingArrangement.findOne({ _id: id, userId })
      .populate('scheduleId', 'title exams');

    if (!arrangement) {
      return res.status(404).json({
        success: false,
        message: 'Arrangement not found'
      });
    }

    // Calculate summary statistics
    const stats = seatingService.calculateStatistics(arrangement.arrangements);

    res.status(200).json({
      success: true,
      data: {
        arrangement,
        statistics: stats,
        preview: {
          totalExams: arrangement.arrangements.length,
          totalStudents: arrangement.totalStudents,
          totalRooms: arrangement.totalRooms,
          selectedBranches: arrangement.selectedBranches
        }
      }
    });
  } catch (error) {
    logger.error('Get arrangement preview error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get arrangement preview',
      error: error.message
    });
  }
};

export default {
  generateSeatingArrangement,
  autoGenerateSeatingArrangement,
  getArrangements,
  getArrangementById,
  getArrangementPreview,
  deleteArrangement,
  getBranchStats
};
