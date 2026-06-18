import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import enrollmentRoutes from './enrollmentRoutes.js';
import seatingRoutes from './seatingRoutes.js';
import scheduleRoutes from './scheduleRoutes.js';
import subjectRoutes from './subjectRoutes.js';
import examPlanRoutes from './examPlanRoutes.js';
import authRoutes from './authRoutes.js';
import studentRoutes from './studentRoutes.js';
import seatingArrangementRoutes from './seatingArrangementRoutes.js';
import timetableRoutes from './timetable.routes.js';
import publicRoutes from './publicRoutes.js';

const router = Router();

// Mount routes
router.use('/', healthRoutes);
router.use('/auth', authRoutes);
router.use('/students', studentRoutes);
router.use('/seating-arrangements', seatingArrangementRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/seating', seatingRoutes);
router.use('/schedules', scheduleRoutes);
router.use('/subjects', subjectRoutes);
router.use('/exam-plans', examPlanRoutes);
router.use('/timetables', timetableRoutes);
router.use('/public', publicRoutes);

export default router;
