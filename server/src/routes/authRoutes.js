import { Router } from 'express';
import { register, login, getMe, updateMe } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/register', register); // public
router.post('/login', login); // public
router.get('/me', protect, getMe); // any logged-in user
router.patch('/me', protect, updateMe); // own profile only

export default router;
