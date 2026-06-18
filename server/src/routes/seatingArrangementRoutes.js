import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
  generateSeatingArrangement,
  autoGenerateSeatingArrangement,
  getArrangements,
  getArrangementById,
  getArrangementPreview,
  deleteArrangement,
  getBranchStats
} from '../controllers/seatingArrangementController.js';

const router = Router();

router.post('/generate', authenticate, generateSeatingArrangement);
router.post('/auto-generate', authenticate, autoGenerateSeatingArrangement);
router.get('/', authenticate, getArrangements);
router.get('/stats/branches', authenticate, getBranchStats);
router.get('/:id/preview', authenticate, getArrangementPreview);
router.get('/:id', authenticate, getArrangementById);
router.delete('/:id', authenticate, deleteArrangement);

export default router;
