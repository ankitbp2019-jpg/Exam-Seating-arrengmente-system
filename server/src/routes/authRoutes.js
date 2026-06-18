import { Router } from 'express';
import { register, login, getMe, updateProfile, addRoom, updateRoom, deleteRoom } from '../controllers/authController.js';
import { authenticate } from '../middlewares/auth.middleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticate, getMe);
router.put('/profile', authenticate, updateProfile);
router.post('/rooms', authenticate, addRoom);
router.put('/rooms/:roomNumber', authenticate, updateRoom);
router.delete('/rooms/:roomNumber', authenticate, deleteRoom);

export default router;
