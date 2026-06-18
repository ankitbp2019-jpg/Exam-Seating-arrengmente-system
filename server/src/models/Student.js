import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  name: {
    type: String,
    required: [true, 'Student name is required'],
    trim: true
  },
  rollNumber: {
    type: String,
    required: [true, 'Roll number is required'],
    trim: true,
    uppercase: true
  },
  branch: {
    type: String,
    required: [true, 'Branch is required'],
    trim: true,
    uppercase: true
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: 1,
    max: 5
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required'],
    min: 1,
    max: 10
  },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  phone: {
    type: String,
    trim: true
  },
  section: {
    type: String,
    trim: true,
    uppercase: true
  },
  batch: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  autoIndex: false
});

// Index for faster queries by user and branch
studentSchema.index({ userId: 1, branch: 1 });
studentSchema.index({ userId: 1, rollNumber: 1 }, { unique: true });

export const Student = mongoose.model('Student', studentSchema);
export default Student;
