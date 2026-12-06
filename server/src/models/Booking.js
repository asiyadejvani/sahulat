/**
 * Booking model - the heart of Sahulat.
 *
 * Key rules enforced HERE, at the data layer (not only in controllers):
 *  1. trackingNumber is generated automatically: SH-<year>-<4 digits>, e.g. SH-2026-0001.
 *  2. status can only move along ALLOWED_TRANSITIONS (state machine).
 *  3. statusHistory is APPEND-ONLY: old entries can never be edited or removed,
 *     neither through doc.save() nor through updateOne/findOneAndUpdate.
 *  4. status and the last statusHistory entry must always match.
 */
import mongoose from 'mongoose';
import { Counter } from './Counter.js';
import {
  AREAS,
  CATEGORIES,
  ROLE_LIST,
  BOOKING_STATUS,
  BOOKING_STATUS_LIST,
  ALLOWED_TRANSITIONS,
  PAYMENT_STATUS,
} from '../constants/index.js';

/**
 * One entry in the status history.
 * `immutable: true` tells Mongoose to ignore any later change to these fields.
 * _id: false because entries are identified by their position/time, not an id.
 */
const statusEntrySchema = new mongoose.Schema(
  {
    status: { type: String, enum: BOOKING_STATUS_LIST, required: true, immutable: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    role: { type: String, enum: ROLE_LIST, immutable: true }, // role of the user at that moment
    note: { type: String, trim: true, maxlength: 300, immutable: true },
    timestamp: { type: Date, default: Date.now, immutable: true },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    trackingNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true, // a tracking number never changes once issued
      match: [/^SH-\d{4}-\d{4,}$/, 'Invalid tracking number format'],
    },

    // ---- Who ----
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    provider: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // provider's User id

    // ---- What / where / when ----
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    category: { type: String, enum: CATEGORIES, required: true }, // copied from service -> fast analytics
    area: { type: String, enum: AREAS, required: [true, 'Area is required'] },
    address: { type: String, trim: true, required: [true, 'Address is required'], maxlength: 300 },
    scheduledFor: { type: Date, required: [true, 'Scheduled date/time is required'] },
    timeSlot: { type: String, match: [/^\d{2}:\d{2}$/, 'Slot must be HH:MM'] }, // e.g. "11:00"
    notes: { type: String, trim: true, maxlength: 500 },

    // ---- Money ----
    // Price agreed for this booking (must lie inside the service's min-max range; checked in controller)
    price: { type: Number, required: true, min: [0, 'Price cannot be negative'] },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
    },
    paidAt: { type: Date },
    // Live payments use the Sahulat Wallet; imported Data Pack bookings keep their original method
    paymentMethod: {
      type: String,
      enum: ['Sahulat Wallet', 'Raast', 'JazzCash', 'Easypaisa', 'Card', 'Cash on Service'],
    },
    paymentTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },

    // ---- Lifecycle ----
    status: {
      type: String,
      enum: BOOKING_STATUS_LIST,
      default: BOOKING_STATUS.REQUESTED,
    },
    statusHistory: {
      type: [statusEntrySchema],
      default: [],
    },
    cancellation: {
      cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reason: { type: String, trim: true, maxlength: 300 },
      fee: { type: Number, min: 0, default: 0 }, // late-cancel fee from policy FAQ
    },
    completedAt: { type: Date },

    // Where the booking came from (Data Pack column: App / Web / AI Assistant)
    channel: { type: String, enum: ['App', 'Web', 'AI Assistant'], default: 'Web' },
  },
  {
    timestamps: true,
    // If two requests load the same booking and both save, the second save fails
    // with a VersionError instead of silently overwriting the first change.
    optimisticConcurrency: true,
  }
);

// ---------------------------------------------------------------------------
// Indexes: each one matches a real query in the app
// ---------------------------------------------------------------------------
bookingSchema.index({ customer: 1, createdAt: -1 }); // "My bookings" (customer)
bookingSchema.index({ provider: 1, status: 1, createdAt: -1 }); // provider job panel
bookingSchema.index({ status: 1, category: 1, area: 1 }); // admin analytics & filters

// ---------------------------------------------------------------------------
// Tracking number
// ---------------------------------------------------------------------------

/**
 * Build the next tracking number for a given year, e.g. SH-2026-0001.
 * One counter per year, so numbering restarts at 0001 every January.
 */
bookingSchema.statics.generateTrackingNumber = async function generateTrackingNumber(date = new Date()) {
  const year = date.getFullYear();
  const seq = await Counter.next(`booking-${year}`);
  return `SH-${year}-${String(seq).padStart(4, '0')}`;
};

/**
 * On a NEW booking: assign the tracking number and the first history entry.
 * Runs in 'validate' (before 'save') so `required` checks see the values.
 */
bookingSchema.pre('validate', async function prepareNewBooking(next) {
  if (!this.isNew) return next();

  if (!this.trackingNumber) {
    this.trackingNumber = await this.constructor.generateTrackingNumber();
  }

  // Every booking starts with exactly one history entry: "Requested" by the customer
  if (this.statusHistory.length === 0) {
    this.statusHistory.push({
      status: this.status,
      updatedBy: this.customer,
      role: 'Customer',
      note: 'Booking created',
    });
  }
  next();
});

// ---------------------------------------------------------------------------
// Status changes go through ONE method
// ---------------------------------------------------------------------------

/** True if moving from the current status to `next` is a legal transition. */
bookingSchema.methods.canTransitionTo = function canTransitionTo(next) {
  return (ALLOWED_TRANSITIONS[this.status] || []).includes(next);
};

/**
 * The ONLY supported way to change a booking's status.
 * Validates the transition, updates `status`, and APPENDS a history entry.
 * Caller must still call `await booking.save()`.
 *
 * @param {string} next      new status
 * @param {object} user      the logged-in user making the change ({ _id, role })
 * @param {string} [note]    optional reason/comment
 */
bookingSchema.methods.changeStatus = function changeStatus(next, user, note) {
  if (!this.canTransitionTo(next)) {
    const err = new Error(`Cannot change status from "${this.status}" to "${next}"`);
    err.statusCode = 400;
    throw err;
  }
  this.status = next;
  this.statusHistory.push({ status: next, updatedBy: user._id, role: user.role, note });

  if (next === BOOKING_STATUS.COMPLETED) this.completedAt = new Date();
  return this;
};

// ---------------------------------------------------------------------------
// Immutability guards for statusHistory
// ---------------------------------------------------------------------------

/** Turn history entries into plain comparable strings. */
const serializeHistory = (entries = []) =>
  entries.map((e) =>
    JSON.stringify({
      status: e.status,
      updatedBy: String(e.updatedBy),
      role: e.role,
      note: e.note,
      timestamp: e.timestamp ? new Date(e.timestamp).toISOString() : null,
    })
  );

/**
 * After a booking is loaded from MongoDB, remember its history exactly as stored.
 * $locals is a per-document scratch space that is never saved to the database.
 */
bookingSchema.post('init', function snapshotHistory() {
  // Some queries load only a few fields (e.g. .select('trackingNumber')): no history to snapshot
  if (!this.isSelected('statusHistory')) return;
  this.$locals.originalHistory = serializeHistory(this.statusHistory);
});

/**
 * Before saving an EXISTING booking, prove that:
 *  - no old entry was removed (length can only grow),
 *  - no old entry was changed (each old entry is identical),
 *  - status matches the latest entry (nobody set `status` without logging it).
 */
bookingSchema.pre('save', function protectHistory(next) {
  if (this.isNew) return next();

  // Loaded WITHOUT the history field: allow the save only if history was not touched
  if (!this.isSelected('statusHistory')) {
    return this.isModified('statusHistory') || this.isModified('status')
      ? next(new Error('Load the full booking (with statusHistory) before changing its status'))
      : next();
  }

  const original = this.$locals.originalHistory || [];
  const current = serializeHistory(this.statusHistory);

  if (current.length < original.length) {
    return next(new Error('statusHistory is append-only: entries cannot be removed'));
  }
  for (let i = 0; i < original.length; i += 1) {
    if (original[i] !== current[i]) {
      return next(new Error('statusHistory is append-only: existing entries cannot be edited'));
    }
  }

  const last = this.statusHistory[this.statusHistory.length - 1];
  if (!last || last.status !== this.status) {
    return next(new Error('Status must be changed with booking.changeStatus() so it is recorded in history'));
  }

  next();
});

/** After every successful save, the saved history becomes the new baseline. */
bookingSchema.post('save', function refreshSnapshot(doc) {
  doc.$locals.originalHistory = serializeHistory(doc.statusHistory);
});

/**
 * Block query-style updates (updateOne, findByIdAndUpdate, ...) that would
 * bypass the checks above. Only `$push` to statusHistory is allowed, and
 * `status` may not be set directly without a matching push.
 */
const BLOCKED_QUERY_OPS = ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'];

bookingSchema.pre(BLOCKED_QUERY_OPS, function guardQueryUpdates(next) {
  // A replace would overwrite the whole document, including its history
  if ((this.op || '').toLowerCase().includes('replace')) {
    return next(new Error('Bookings cannot be replaced; statusHistory is immutable'));
  }

  // Normalise: { status: 'X' } (no operator) is treated by Mongoose as { $set: { status: 'X' } }
  const raw = this.getUpdate() || {};
  const update = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith('$')) update[key] = { ...(update[key] || {}), ...value };
    else update.$set = { ...(update.$set || {}), [key]: value };
  }

  for (const [operator, fields] of Object.entries(update)) {
    if (!fields || typeof fields !== 'object') continue;
    for (const path of Object.keys(fields)) {
      const touchesHistory = path === 'statusHistory' || path.startsWith('statusHistory.');
      if (touchesHistory && operator !== '$push') {
        return next(new Error(`"${operator}" on statusHistory is not allowed; history is append-only`));
      }
      if (path === 'status' && !update.$push?.statusHistory) {
        return next(new Error('Status changes must also $push a statusHistory entry'));
      }
    }
  }
  next();
});

export const Booking = mongoose.model('Booking', bookingSchema);
