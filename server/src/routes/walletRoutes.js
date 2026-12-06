import { Router } from 'express';
import { getWallet, payBooking, topUpWallet, getReceipt } from '../controllers/walletController.js';
import { protect, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/index.js';

const router = Router();
router.use(protect);

router.get('/', authorize(ROLES.CUSTOMER), getWallet);
router.post('/pay/:bookingId', authorize(ROLES.CUSTOMER), payBooking); // Idempotency-Key header
router.post('/topup', authorize(ROLES.CUSTOMER), topUpWallet);
router.get('/receipt/:bookingId', getReceipt); // customer / provider / admin, checked in controller

export default router;
