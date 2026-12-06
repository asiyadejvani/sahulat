/**
 * Booking lifecycle.
 *
 * Security summary (all enforced here on the server):
 *  - Only customers create bookings, only with VERIFIED providers.
 *  - Lists are scoped by role: customer -> own, provider -> assigned, admin -> all.
 *  - Single booking: loadAndAuthorize middleware (customer, provider or admin).
 *  - Status changes: allowed transition (state machine) AND allowed for this role.
 */
import { Booking, Service, ProviderProfile } from '../models/index.js';
import {
  ROLES,
  BOOKING_STATUS,
  VERIFICATION_STATUS,
  NOTIFICATION_TYPES,
  PAYMENT_STATUS,
} from '../constants/index.js';
import { env } from '../config/env.js';
import { isSameUser } from '../middleware/auth.js';
import { notify, emitBookingUpdate } from '../services/notificationService.js';
import { refundBooking } from '../services/walletService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const ACTIVE_STATUSES = [
  BOOKING_STATUS.REQUESTED,
  BOOKING_STATUS.ACCEPTED,
  BOOKING_STATUS.ON_THE_WAY,
  BOOKING_STATUS.IN_PROGRESS,
];

/** Fields shown when a booking is returned (no passwords, no internal data). */
const populateBooking = (query) =>
  query
    .populate('customer', 'name phone area avatar')
    .populate('provider', 'name phone area avatar')
    .populate('service', 'name category minPrice maxPrice');

/** Escape user text before using it inside a RegExp. */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * POST /api/bookings   (Customer only)
 * Body: { serviceId, providerId, area, address, date: '2026-12-08', timeSlot: '11:00', notes?, price? }
 *   or  { ..., scheduledFor: ISO string } instead of date + timeSlot
 */
export const createBooking = asyncHandler(async (req, res) => {
  const { serviceId, providerId, area, address, notes, date, timeSlot } = req.body;

  const service = await Service.findOne({ _id: serviceId, isActive: true });
  if (!service) throw new AppError('Service not found', 404);

  // Provider must offer this service, be verified, available and serve this area
  const profile = await ProviderProfile.findOne({ user: providerId, service: service._id });
  if (!profile) throw new AppError('This provider does not offer the selected service', 400);
  if (profile.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
    throw new AppError('Only verified providers can be booked', 400);
  }
  if (!profile.isAvailable) throw new AppError('Provider is not accepting new jobs right now', 400);
  if (!profile.areasServed.includes(area)) throw new AppError(`Provider does not serve ${area}`, 400);

  // Date/time: Karachi local time (UTC+05:00)
  const scheduledFor = req.body.scheduledFor
    ? new Date(req.body.scheduledFor)
    : new Date(`${date}T${timeSlot || '10:00'}:00+05:00`);
  if (Number.isNaN(scheduledFor.getTime())) throw new AppError('Invalid date or time slot', 400);
  if (scheduledFor <= new Date()) throw new AppError('Please choose a future date and time', 400);

  // Slot conflict: provider already has an active booking at exactly this time
  const clash = await Booking.exists({ provider: providerId, scheduledFor, status: { $in: ACTIVE_STATUSES } });
  if (clash) throw new AppError('This provider is already booked for that slot, please pick another time', 409);

  // Price must stay inside the service's published range (policy: no overcharging)
  const price = req.body.price !== undefined ? Number(req.body.price) : service.minPrice;
  if (!(price >= service.minPrice && price <= service.maxPrice)) {
    throw new AppError(`Price must be between PKR ${service.minPrice} and ${service.maxPrice}`, 400);
  }

  // trackingNumber + first "Requested" history entry are added by the model hook
  const booking = await Booking.create({
    customer: req.user._id,
    provider: providerId,
    service: service._id,
    category: service.category,
    area,
    address,
    scheduledFor,
    timeSlot: timeSlot || undefined,
    notes,
    price,
    channel: 'Web',
  });

  const full = await populateBooking(Booking.findById(booking._id));

  // New-job alert for the provider (saved + live)
  await notify(providerId, {
    type: NOTIFICATION_TYPES.NEW_JOB,
    title: 'New job request',
    message: `${req.user.name} booked ${service.name} in ${area} (${full.trackingNumber}).`,
    booking: booking._id,
  });
  emitBookingUpdate(full);

  res.status(201).json({ success: true, booking: full });
});

/**
 * GET /api/bookings   (any logged-in user, scoped by role)
 * Query (combinable): status, category, area, paymentStatus, search (tracking no.), from, to, page, limit
 */
export const listBookings = asyncHandler(async (req, res) => {
  const { status, category, area, paymentStatus, search, from, to } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);

  // ROLE SCOPING: the most important line for data privacy
  const filter = {};
  if (req.user.role === ROLES.CUSTOMER) filter.customer = req.user._id;
  if (req.user.role === ROLES.PROVIDER) filter.provider = req.user._id;

  if (status) filter.status = { $in: String(status).split(',') }; // e.g. status=Requested,Accepted
  if (category) filter.category = category;
  if (area) filter.area = area;
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (search) filter.trackingNumber = new RegExp(escapeRegex(search), 'i');
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59+05:00`);
  }

  const [bookings, total] = await Promise.all([
    populateBooking(Booking.find(filter))
      .select('-statusHistory') // lists stay light; full history on the detail page
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Booking.countDocuments(filter),
  ]);

  res.json({ success: true, total, page, pages: Math.ceil(total / limit), bookings });
});

/** GET /api/bookings/:id   (owner customer, assigned provider, or admin - checked by middleware) */
export const getBooking = asyncHandler(async (req, res) => {
  const booking = await populateBooking(Booking.findById(req.resource._id)).populate('statusHistory.updatedBy', 'name role');
  res.json({ success: true, booking });
});

/**
 * Which target statuses each role may set (on top of the state machine).
 *  Customer: can only cancel, and only before the provider is on the way.
 *  Provider: moves the job forward, or declines/cancels before starting.
 *  Admin:    can cancel any active booking (dispute handling).
 */
function checkRolePermission(user, booking, next) {
  const isCustomer = isSameUser(booking.customer, user);
  const isProvider = isSameUser(booking.provider, user);

  if (user.role === ROLES.ADMIN) {
    if (next !== BOOKING_STATUS.CANCELLED) throw new AppError('Admins can only cancel bookings', 403);
    return;
  }
  if (isProvider) return; // all legal transitions are provider actions (state machine checks the rest)
  if (isCustomer) {
    const canCancel = [BOOKING_STATUS.REQUESTED, BOOKING_STATUS.ACCEPTED].includes(booking.status);
    if (next !== BOOKING_STATUS.CANCELLED || !canCancel) {
      throw new AppError('Customers can only cancel before the provider is on the way', 403);
    }
    return;
  }
  throw new AppError('You do not have access to this booking', 403);
}

/**
 * PATCH /api/bookings/:id/status   Body: { status, note? }
 * The booking was already loaded + ownership-checked by loadAndAuthorize.
 */
export const updateBookingStatus = asyncHandler(async (req, res) => {
  const { status: next, note } = req.body;
  const booking = req.resource;

  checkRolePermission(req.user, booking, next);

  // Defence in depth: a provider who is not (or no longer) verified by an admin
  // cannot move jobs, even if a booking was assigned to them earlier.
  if (req.user.role === ROLES.PROVIDER && next !== BOOKING_STATUS.CANCELLED) {
    const profile = await ProviderProfile.findOne({ user: req.user._id }).select('verificationStatus');
    if (profile?.verificationStatus !== VERIFICATION_STATUS.VERIFIED) {
      throw new AppError('Only admin-verified providers can work on jobs', 403);
    }
  }
  booking.changeStatus(next, req.user, note); // throws 400 on illegal transition

  let fee = 0;
  if (next === BOOKING_STATUS.CANCELLED) {
    // Policy FAQ: free cancellation up to 2 hours before the slot; after that,
    // PKR 200 fee for Home Services when the CUSTOMER cancels.
    const hoursLeft = (booking.scheduledFor - Date.now()) / 36e5;
    const customerCancelled = req.user.role === ROLES.CUSTOMER;
    if (customerCancelled && hoursLeft < 2 && booking.category === 'Home Services') fee = env.lateCancelFee;
    booking.cancellation = { cancelledBy: req.user._id, reason: note, fee };
  }

  await booking.save(); // pre-save hook re-checks history immutability; optimistic concurrency guards races

  // Refund AFTER the status is safely saved
  if (next === BOOKING_STATUS.CANCELLED && booking.paymentStatus === PAYMENT_STATUS.PAID) {
    await refundBooking(booking, fee);
  }

  const full = await populateBooking(Booking.findById(booking._id)).populate('statusHistory.updatedBy', 'name role');

  // Tell the other party (customer always hears about changes made by others)
  const message = `${full.trackingNumber} is now "${next}"${note ? `: ${note}` : ''}`;
  if (!isSameUser(full.customer, req.user)) {
    await notify(full.customer._id, { type: NOTIFICATION_TYPES.STATUS_UPDATE, title: `Booking ${next}`, message, booking: full._id });
  }
  if (!isSameUser(full.provider, req.user)) {
    await notify(full.provider._id, { type: NOTIFICATION_TYPES.STATUS_UPDATE, title: `Booking ${next}`, message, booking: full._id });
  }
  emitBookingUpdate(full);

  res.json({ success: true, booking: full });
});

/**
 * GET /api/bookings/track/:trackingNumber   (PUBLIC)
 * Limited info only: no names, phones, address or prices.
 */
export const trackBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findOne({ trackingNumber: String(req.params.trackingNumber).toUpperCase() })
    .populate('service', 'name category')
    .select('trackingNumber status area scheduledFor statusHistory.status statusHistory.timestamp service createdAt');
  if (!booking) throw new AppError('No booking found with this tracking number', 404);
  res.json({ success: true, booking });
});
