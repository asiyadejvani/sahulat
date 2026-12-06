/**
 * Sahulat Wallet endpoints (simulated money).
 */
import { Booking, Transaction } from '../models/index.js';
import { ROLES, TRANSACTION_TYPES, NOTIFICATION_TYPES } from '../constants/index.js';
import { isSameUser } from '../middleware/auth.js';
import { payForBooking, topUp } from '../services/walletService.js';
import { notify, emitBookingUpdate } from '../services/notificationService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** Key can come from the standard header or the body (header preferred). */
const getKey = (req) => req.get('Idempotency-Key') || req.body?.idempotencyKey;

/** GET /api/wallet   (Customer) balance + last 20 transactions */
export const getWallet = asyncHandler(async (req, res) => {
  const transactions = await Transaction.find({ user: req.user._id })
    .populate('booking', 'trackingNumber')
    .sort({ createdAt: -1 })
    .limit(20);
  res.json({ success: true, balance: req.user.walletBalance, transactions });
});

/**
 * POST /api/wallet/pay/:bookingId   (Customer)
 * Header: Idempotency-Key: <uuid>   - same key = same payment, never charged twice.
 * 201 = charged now, 200 = replay of an earlier payment (no new charge).
 */
export const payBooking = asyncHandler(async (req, res) => {
  const { transaction, booking, replayed } = await payForBooking({
    user: req.user,
    bookingId: req.params.bookingId,
    idempotencyKey: getKey(req),
  });

  if (!replayed) {
    const full = await Booking.findById(booking._id).populate('service', 'name').populate('customer', 'name').populate('provider', 'name');
    await notify(full.provider._id, {
      type: NOTIFICATION_TYPES.PAYMENT,
      title: 'Payment received',
      message: `${full.customer.name} paid PKR ${full.price} for ${full.trackingNumber}.`,
      booking: full._id,
    });
    await notify(req.user._id, {
      type: NOTIFICATION_TYPES.PAYMENT,
      title: 'Payment successful',
      message: `PKR ${full.price} paid from your Sahulat Wallet for ${full.trackingNumber}.`,
      booking: full._id,
    });
    emitBookingUpdate(full);
  }

  res.status(replayed ? 200 : 201).json({ success: true, replayed, transaction, booking });
});

/** POST /api/wallet/topup   (Customer)  Body: { amount }  Header: Idempotency-Key (optional) */
export const topUpWallet = asyncHandler(async (req, res) => {
  const { transaction, replayed } = await topUp({ user: req.user, amount: req.body.amount, idempotencyKey: getKey(req) });
  res.status(replayed ? 200 : 201).json({ success: true, replayed, transaction, balance: transaction.balanceAfter });
});

/**
 * GET /api/wallet/receipt/:bookingId
 * Visible to the booking's customer, its provider, or an admin.
 */
export const getReceipt = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.bookingId)
    .populate('customer', 'name email phone')
    .populate('provider', 'name phone')
    .populate('service', 'name category');
  if (!booking) throw new AppError('Booking not found', 404);

  const allowed =
    req.user.role === ROLES.ADMIN || isSameUser(booking.customer, req.user) || isSameUser(booking.provider, req.user);
  if (!allowed) throw new AppError('You do not have access to this receipt', 403);

  const payment = await Transaction.findOne({ booking: booking._id, type: TRANSACTION_TYPES.PAYMENT, status: 'Success' });
  if (!payment) throw new AppError('This booking has not been paid from the wallet yet', 404);
  const refund = await Transaction.findOne({ booking: booking._id, type: TRANSACTION_TYPES.REFUND });

  res.json({
    success: true,
    receipt: {
      receiptNumber: payment.receiptNumber,
      paidAt: payment.createdAt,
      amount: payment.amount,
      method: 'Sahulat Wallet',
      balanceAfter: isSameUser(booking.customer, req.user) ? payment.balanceAfter : undefined, // only the payer sees balance
      trackingNumber: booking.trackingNumber,
      service: booking.service,
      area: booking.area,
      address: booking.address,
      scheduledFor: booking.scheduledFor,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      customer: booking.customer,
      provider: booking.provider,
      refund: refund ? { amount: refund.amount, at: refund.createdAt, receiptNumber: refund.receiptNumber } : null,
    },
  });
});
