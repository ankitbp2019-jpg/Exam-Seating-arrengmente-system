import express from 'express';
import { lookupSeating } from '../controllers/publicController.js';

const router = express.Router();

// Public seating arrangement lookup by student roll number
router.get('/lookup/:rollNumber', lookupSeating);

export default router;
