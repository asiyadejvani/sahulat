import { Router } from 'express';
import { listNotifications, unreadCount, markRead, markAllRead } from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect); // any role; each query is limited to the logged-in user

router.get('/', listNotifications);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllRead); // before '/:id/read'
router.patch('/:id/read', markRead);

export default router;
