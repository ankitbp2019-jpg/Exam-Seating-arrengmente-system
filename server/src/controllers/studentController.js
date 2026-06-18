import xlsx from 'xlsx';
import { Student } from '../models/Student.js';
import { logger } from '../utils/logger.js';

// Parse Excel and return preview
export const parseExcel = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = xlsx.utils.sheet_to_json(worksheet);

    if (data.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Excel file is empty'
      });
    }

    // Validate and transform data
    const students = data.map((row, index) => {
      const name = row.Name || row.name || row.NAME || row['Student Name'] || '';
      const rollNumber = row.RollNumber || row.rollNumber || row['Roll Number'] || row.roll || row.Roll || '';
      const branch = row.Branch || row.branch || row.BRANCH || row.Department || row.department || '';
      const year = parseInt(row.Year || row.year || row.YEAR || row['Current Year'] || 0);
      const semester = parseInt(row.Semester || row.semester || row.SEMESTER || row.Sem || row.sem || 0);
      const email = row.Email || row.email || row.EMAIL || '';
      const phone = row.Phone || row.phone || row.PHONE || row.Contact || row.contact || '';
      const section = row.Section || row.section || row.SECTION || '';
      const batch = row.Batch || row.batch || row.BATCH || '';

      return {
        rowNumber: index + 2, // +2 because Excel starts at 1 and has header
        name: String(name).trim(),
        rollNumber: String(rollNumber).trim().toUpperCase(),
        branch: String(branch).trim().toUpperCase(),
        year,
        semester,
        email: String(email).trim(),
        phone: String(phone).trim(),
        section: String(section).trim().toUpperCase(),
        batch: String(batch).trim(),
        isValid: name && rollNumber && branch && year > 0 && semester > 0
      };
    });

    const validStudents = students.filter(s => s.isValid);
    const invalidStudents = students.filter(s => !s.isValid);

    // Get unique branches
    const branches = [...new Set(validStudents.map(s => s.branch))];

    res.status(200).json({
      success: true,
      message: 'Excel parsed successfully',
      data: {
        totalRows: students.length,
        validCount: validStudents.length,
        invalidCount: invalidStudents.length,
        students: validStudents,
        invalidRows: invalidStudents,
        branches,
        preview: validStudents.slice(0, 5) // First 5 for preview
      }
    });
  } catch (error) {
    logger.error('Excel parse error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to parse Excel file',
      error: error.message
    });
  }
};

// Save students to database
export const uploadStudents = async (req, res) => {
  try {
    const { students, selectedBranches } = req.body;
    const userId = req.user.id;

    if (!students || !Array.isArray(students) || students.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No students data provided'
      });
    }

    // Filter by selected branches if provided
    let filteredStudents = students;
    if (selectedBranches && selectedBranches.length > 0) {
      filteredStudents = students.filter(s => 
        selectedBranches.includes(s.branch)
      );
    }

    // Prepare student documents
    const studentDocs = filteredStudents.map(student => ({
      userId,
      name: student.name,
      rollNumber: student.rollNumber,
      branch: student.branch,
      year: student.year,
      semester: student.semester,
      email: student.email,
      phone: student.phone,
      section: student.section,
      batch: student.batch
    }));

    // Insert many with upsert (update existing, insert new)
    const operations = studentDocs.map(doc => ({
      updateOne: {
        filter: { userId, rollNumber: doc.rollNumber },
        update: { $set: doc },
        upsert: true
      }
    }));

    const result = await Student.bulkWrite(operations);

    logger.info(`Students uploaded: ${result.upsertedCount} new, ${result.modifiedCount} updated`);

    res.status(201).json({
      success: true,
      message: 'Students uploaded successfully',
      data: {
        totalProcessed: studentDocs.length,
        inserted: result.upsertedCount,
        updated: result.modifiedCount,
        branches: [...new Set(studentDocs.map(s => s.branch))]
      }
    });
  } catch (error) {
    logger.error('Upload students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload students',
      error: error.message
    });
  }
};

// Get students with filtering
export const getStudents = async (req, res) => {
  try {
    const userId = req.user.id;
    const { branch, year, semester, search } = req.query;

    const filter = { userId };
    if (branch) filter.branch = branch.toUpperCase();
    if (year) filter.year = parseInt(year);
    if (semester) filter.semester = parseInt(semester);
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { rollNumber: { $regex: search, $options: 'i' } }
      ];
    }

    const students = await Student.find(filter).sort({ rollNumber: 1 });

    res.status(200).json({
      success: true,
      data: { students, count: students.length }
    });
  } catch (error) {
    logger.error('Get students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get students',
      error: error.message
    });
  }
};

// Delete all students for user
export const deleteAllStudents = async (req, res) => {
  try {
    const userId = req.user.id;
    const { branch } = req.query;

    const filter = { userId };
    if (branch) filter.branch = branch.toUpperCase();

    const result = await Student.deleteMany(filter);

    logger.info(`Students deleted: ${result.deletedCount}`);

    res.status(200).json({
      success: true,
      message: `Deleted ${result.deletedCount} students`,
      data: { deletedCount: result.deletedCount }
    });
  } catch (error) {
    logger.error('Delete students error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete students',
      error: error.message
    });
  }
};

// Get unique branches for user
export const getBranches = async (req, res) => {
  try {
    const userId = req.user.id;
    const branches = await Student.distinct('branch', { userId });

    res.status(200).json({
      success: true,
      data: { branches }
    });
  } catch (error) {
    logger.error('Get branches error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get branches',
      error: error.message
    });
  }
};

// Helper function: Extract branch-wise roll numbers from students array
export const extractBranchWiseRollNumbers = (students) => {
  const branchMap = {};
  
  students.forEach(student => {
    if (!branchMap[student.branch]) {
      branchMap[student.branch] = [];
    }
    branchMap[student.branch].push(student.rollNumber);
  });

  // Convert to array and sort roll numbers within each branch
  return Object.entries(branchMap).map(([branchCode, rollNumbers]) => ({
    branchCode,
    count: rollNumbers.length,
    rollNumbers: rollNumbers.sort()
  }));
};

// Get branch-wise roll numbers for uploaded students
export const getBranchWiseRollNumbers = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Fetch all students for this user
    const students = await Student.find({ userId }).select('branch rollNumber -_id');
    
    if (students.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          branches: [],
          totalStudents: 0,
          message: 'No students uploaded yet'
        }
      });
    }

    // Extract branch-wise data
    const branchData = extractBranchWiseRollNumbers(students);

    res.status(200).json({
      success: true,
      data: {
        branches: branchData,
        totalStudents: students.length,
        totalBranches: branchData.length
      }
    });
  } catch (error) {
    logger.error('Get branch-wise roll numbers error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get branch-wise roll numbers',
      error: error.message
    });
  }
};

export default { parseExcel, uploadStudents, getStudents, deleteAllStudents, getBranches, extractBranchWiseRollNumbers, getBranchWiseRollNumbers };
