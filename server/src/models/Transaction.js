/**
 * Transaction - a ledger of every Sahulat Wallet movement (simulated money).
 *
 * Idempotency (no double charge on retry):
 *  - The client sends an `Idempotency-Key` (a random UUID) with each payment.
 *  - A UNIQUE index on (user, idempotencyKey) means MongoDB itself refuses a
 *    second transaction with the same key. The payment API (Phase 3) then
 *    returns the FIRST transaction instead of charging again.
 *  - A second UNIQUE index allows only ONE successful payment per booking,
 *    even if a client sends two different keys.
 *
 * Ledger rows are never edited: corrections are new rows (e.g. a Refund).
 */
import mongoose from 'mongoose';
import { TRANSACTION_TYPES } from '../constants/index.js';

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', immutable: true }, // empty for top-ups
    type: {
      type: String,
      enum: Object.values(TRANSACTION_TYPES),
      required: true,
      immutable: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, 'Amount must be positive'], // direction comes from `type`, not from a minus sign
      immutable: true,
    },
    balanceBefore: { type: Number, required: true, immutable: true },
    balanceAfter: { type: Number, required: true, min: 0, immutable: true },

    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 100,
      immutable: true,
    },
    // Human-friendly receipt id, e.g. RCPT-SH-2026-0001
    receiptNumber: { type: String, immutable: true },
    status: {
      type: String,
      enum: ['Success', 'Failed'],
      default: 'Success',
      immutable: true,
    },
    description: { type: String, trim: true, maxlength: 200, immutable: true },
  },
  { timestamps: true }
);

// Same key from the same user = same request -> second insert fails (duplicate key error 11000)
transactionSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

// At most ONE successful payment per booking, whatever key is used
transactionSchema.index(
  { booking: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: TRANSACTION_TYPES.PAYMENT, status: 'Success' } }
);

// Wallet history page and admin revenue queries
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ type: 1, status: 1, createdAt: -1 });

// Ledger is append-only: block all update/delete queries
const LEDGER_BLOCKED = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];
transactionSchema.pre(LEDGER_BLOCKED, function blockLedgerChanges(next) {
  // The seed script may wipe the collection; it sets this option explicitly.
  if (this.getOptions().allowLedgerReset) return next();
  next(new Error('Transactions are immutable ledger entries'));
});

export const Transaction = mongoose.model('Transaction', transactionSchema);
