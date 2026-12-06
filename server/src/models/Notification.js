/**
 * Notification - saved in MongoDB AND pushed live over Socket.IO (Phase 4).
 * Saving first means a user who was offline still sees it on next login,
 * and the unread count survives page refreshes.
 */
import mongoose from 'mongoose';
import { NOTIFICATION_TYPES } from '../constants/index.js';

const notificationSchema = new mongoose.Schema(
  {
    // Owner: only this user may read or mark this notification (ownership check)
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      default: NOTIFICATION_TYPES.SYSTEM,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' }, // link to open the booking
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  { timestamps: true }
);

// Matches both main queries: unread count (user + isRead) and latest list (user + createdAt)
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
