import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.middleware.js';
import { 
  parseExcel, 
  uploadStudents, 
  getStudents, 
  deleteAllStudents,
  getBranches,
  getBranchWiseRollNumbers 
} from '../controllers/studentController.js';

const router = Router();

// Configure multer for memory storage
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) and CSV are allowed'), false);
    }
  }
});

// Routes
router.post('/upload/parse', authenticate, upload.single('file'), parseExcel);
router.post('/upload/save', authenticate, uploadStudents);
router.get('/', authenticate, getStudents);
router.get('/branches', authenticate, getBranches);
router.get('/branch-wise-rollnumbers', authenticate, getBranchWiseRollNumbers);
router.delete('/', authenticate, deleteAllStudents);

export default router;
