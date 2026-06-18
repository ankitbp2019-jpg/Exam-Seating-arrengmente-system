import mongoose from 'mongoose';

const seatAssignmentSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  name: String,
  rollNumber: String,
  branch: String,
  seatNumber: Number,
  benchNumber: Number
}, { _id: false });

const roomAssignmentSchema = new mongoose.Schema({
  roomNumber: {
    type: String,
    required: true
  },
  capacity: Number,
  students: [seatAssignmentSchema]
}, { _id: false });

const examArrangementSchema = new mongoose.Schema({
  examDate: {
    type: Date,
    required: true
  },
  examTime: String,
  subject: String,
  subjectCode: String,
  totalStudents: Number,
  roomsUsed: Number,
  roomAssignments: [roomAssignmentSchema]
}, { _id: false });

const seatingArrangementSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  scheduleId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Schedule',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true
  },
  selectedBranches: [{
    type: String,
    uppercase: true
  }],
  seatingType: {
    type: String,
    enum: ['branchWise', 'mixed', 'alternate'],
    default: 'branchWise'
  },
  arrangements: [examArrangementSchema],
  totalStudents: Number,
  totalRooms: Number,
  status: {
    type: String,
    enum: ['active', 'archived'],
    default: 'active'
  }
}, {
  timestamps: true,
  autoIndex: false
});

seatingArrangementSchema.index({ userId: 1, createdAt: -1 });
seatingArrangementSchema.index({ userId: 1, scheduleId: 1 });

export const SeatingArrangement = mongoose.model('SeatingArrangement', seatingArrangementSchema);
export default SeatingArrangement;
