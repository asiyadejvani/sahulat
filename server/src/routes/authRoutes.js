import { Router } from 'express';
import { register, login, getMe, updateMe, updateAvatar, removeAvatar } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { uploadAvatar } from '../middleware/upload.js';

const router = Router();

router.post('/register', register); // public
router.post('/login', login); // public
router.get('/me', protect, getMe); // any logged-in user
router.patch('/me', protect, updateMe); // own profile only
router.patch('/me/avatar', protect, uploadAvatar, updateAvatar); // own picture only
router.delete('/me/avatar', protect, removeAvatar);

export default router;
