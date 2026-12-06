import { Router } from 'express';
import { getAnalytics, setUserActive } from '../controllers/adminController.js';
import { adminListProviders, adminVerifyProvider } from '../controllers/providerController.js';
import { protect, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/index.js';

const router = Router();

// Every admin route: logged in AND role Admin (403 for everyone else)
router.use(protect, authorize(ROLES.ADMIN));

router.get('/analytics', getAnalytics);
router.get('/providers', adminListProviders); // search + filters
router.patch('/providers/:id/verify', adminVerifyProvider);
router.patch('/users/:id/active', setUserActive);
// Bookings search/filter for admins: GET /api/bookings (admin sees all)

export default router;
