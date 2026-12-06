/**
 * Wallet money movements. Every change to walletBalance goes through here.
 *
 * Why no MongoDB multi-document transaction? Transactions need a replica set,
 * and a local MongoDB is usually standalone. Instead we use:
 *   - atomic single-document updates ($inc with a balance condition), and
 *   - unique indexes + a booking "Processing" lock,
 * and we undo earlier steps (compensate) if a later step fails.
 */
import { User, Booking, Transaction } from '../models/index.js';
import { TRANSACTION_TYPES, PAYMENT_STATUS, BOOKING_STATUS } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Atomically subtract `amount` only if the balance is enough.
 * The condition and the update run as ONE operation, so two parallel
 * requests can never both spend the same money.
 * @returns updated user, or null if balance was too low
 */
const debitWallet = (userId, amount) =>
  User.findOneAndUpdate({ _id: userId, walletBalance: { $gte: amount } }, { $inc: { walletBalance: -amount } }, { new: true });

const creditWallet = (userId, amount) =>
  User.findByIdAndUpdate(userId, { $inc: { walletBalance: amount } }, { new: true });

/**
 * Pay for a booking from the Sahulat Wallet - IDEMPOTENT.
 *
 * Steps:
 *  1. Same idempotency key seen before?  -> return the first result (no charge).
 *  2. Lock the booking: Unpaid -> Processing (atomic). Only ONE request can win.
 *     Already Paid? -> return the existing payment (no charge).
 *  3. Debit the wallet atomically. Not enough money -> unlock, 402.
 *  4. Write the ledger row (unique key index). Failure -> refund + unlock.
 *  5. Mark the booking Paid.
 *
 * @returns {{ transaction, booking, replayed: boolean }}
 */
export async function payForBooking({ user, bookingId, idempotencyKey }) {
  if (!idempotencyKey || String(idempotencyKey).length < 8) {
    throw new AppError('Idempotency-Key header is required (e.g. a UUID)', 400);
  }

  // ---- 1. Replay of a request we already processed ----
  const previous = await Transaction.findOne({ user: user._id, idempotencyKey });
  if (previous) {
    if (String(previous.booking) !== String(bookingId)) {
      throw new AppError('This Idempotency-Key was already used for a different booking', 422);
    }
    const booking = await Booking.findById(bookingId);
    return { transaction: previous, booking, replayed: true };
  }

  // ---- 2. Lock the booking (only the owner, only if unpaid and not cancelled) ----
  const locked = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      customer: user._id,
      paymentStatus: PAYMENT_STATUS.UNPAID,
      status: { $ne: BOOKING_STATUS.CANCELLED },
    },
    { $set: { paymentStatus: PAYMENT_STATUS.PROCESSING } },
    { new: true }
  );

  if (!locked) {
    const booking = await Booking.findById(bookingId);
    if (!booking) throw new AppError('Booking not found', 404);
    if (String(booking.customer) !== String(user._id)) throw new AppError('You can only pay for your own bookings', 403);
    if (booking.status === BOOKING_STATUS.CANCELLED) throw new AppError('Cannot pay for a cancelled booking', 400);
    if (booking.paymentStatus === PAYMENT_STATUS.PAID) {
      // Paid earlier with another key: return that payment, never charge twice
      const existing = await Transaction.findOne({ booking: booking._id, type: TRANSACTION_TYPES.PAYMENT, status: 'Success' });
      return { transaction: existing, booking, replayed: true };
    }
    throw new AppError('A payment for this booking is already in progress, please retry shortly', 409);
  }

  const amount = locked.price;
  const unlock = () => Booking.updateOne({ _id: locked._id }, { $set: { paymentStatus: PAYMENT_STATUS.UNPAID } });

  // ---- 3. Debit ----
  const updatedUser = await debitWallet(user._id, amount);
  if (!updatedUser) {
    await unlock();
    throw new AppError(`Insufficient wallet balance: PKR ${amount} needed`, 402);
  }

  // ---- 4. Ledger row ----
  let transaction;
  try {
    transaction = await Transaction.create({
      user: user._id,
      booking: locked._id,
      type: TRANSACTION_TYPES.PAYMENT,
      amount,
      balanceBefore: updatedUser.walletBalance + amount,
      balanceAfter: updatedUser.walletBalance,
      idempotencyKey,
      receiptNumber: `RCPT-${locked.trackingNumber}`,
      description: `Payment for booking ${locked.trackingNumber}`,
    });
  } catch (err) {
    // Compensate: give the money back and release the lock, then report the error
    await creditWallet(user._id, amount);
    await unlock();
    throw err;
  }

  // ---- 5. Mark paid ----
  const booking = await Booking.findByIdAndUpdate(
    locked._id,
    {
      $set: {
        paymentStatus: PAYMENT_STATUS.PAID,
        paymentMethod: 'Sahulat Wallet',
        paidAt: new Date(),
        paymentTransaction: transaction._id,
      },
    },
    { new: true }
  );

  return { transaction, booking, replayed: false };
}

/**
 * Refund a wallet-paid booking (used when it is cancelled).
 * `fee` is kept by Sahulat (late cancellation policy).
 */
export async function refundBooking(booking, fee = 0) {
  if (booking.paymentStatus !== PAYMENT_STATUS.PAID || booking.paymentMethod !== 'Sahulat Wallet') return null;

  const amount = Math.max(0, booking.price - fee);
  // Atomic flip Paid -> Refunded guarantees a booking is refunded at most once
  const flipped = await Booking.findOneAndUpdate(
    { _id: booking._id, paymentStatus: PAYMENT_STATUS.PAID },
    { $set: { paymentStatus: PAYMENT_STATUS.REFUNDED } }
  );
  if (!flipped || amount === 0) return null;

  const user = await creditWallet(booking.customer._id || booking.customer, amount);
  return Transaction.create({
    user: user._id,
    booking: booking._id,
    type: TRANSACTION_TYPES.REFUND,
    amount,
    balanceBefore: user.walletBalance - amount,
    balanceAfter: user.walletBalance,
    receiptNumber: `RFND-${booking.trackingNumber}`,
    description: `Refund for ${booking.trackingNumber}${fee ? ` (PKR ${fee} late-cancel fee kept)` : ''}`,
  });
}

/** Simulated top-up (demo money). Optional idempotency key prevents double top-up. */
export async function topUp({ user, amount, idempotencyKey }) {
  amount = Number(amount);
  if (!Number.isInteger(amount) || amount < 100 || amount > 50000) {
    throw new AppError('Top-up amount must be a whole number between 100 and 50,000', 400);
  }
  if (idempotencyKey) {
    const previous = await Transaction.findOne({ user: user._id, idempotencyKey });
    if (previous) return { transaction: previous, replayed: true };
  }
  const updated = await creditWallet(user._id, amount);
  try {
    const transaction = await Transaction.create({
      user: user._id,
      type: TRANSACTION_TYPES.TOPUP,
      amount,
      balanceBefore: updated.walletBalance - amount,
      balanceAfter: updated.walletBalance,
      idempotencyKey: idempotencyKey || undefined,
      description: 'Simulated wallet top-up',
    });
    return { transaction, replayed: false };
  } catch (err) {
    await debitWallet(user._id, amount); // undo
    if (err.code === 11000) {
      const previous = await Transaction.findOne({ user: user._id, idempotencyKey });
      return { transaction: previous, replayed: true };
    }
    throw err;
  }
}
