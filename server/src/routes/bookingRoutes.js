import { Router } from 'express';
import {
  createBooking,
  listBookings,
  getBooking,
  updateBookingStatus,
  trackBooking,
} from '../controllers/bookingController.js';
import { protect, authorize, loadAndAuthorize } from '../middleware/auth.js';
import { Booking } from '../models/index.js';
import { ROLES } from '../constants/index.js';

const router = Router();

// Public, limited info (must be declared before '/:id')
router.get('/track/:trackingNumber', trackBooking);

router.use(protect); // everything below needs login

// Only the booking's customer, its provider, or an admin may open / change it
const bookingOwners = loadAndAuthorize(Booking, (b) => [b.customer, b.provider]);

router.post('/', authorize(ROLES.CUSTOMER), createBooking);
router.get('/', listBookings); // scoped by role inside the controller
router.get('/:id', bookingOwners, getBooking);
router.patch('/:id/status', bookingOwners, updateBookingStatus);

export default router;
