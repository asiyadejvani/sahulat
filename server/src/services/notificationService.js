/**
 * One function to notify a user:
 *   1. save the notification in MongoDB (so it survives refresh / offline),
 *   2. push it live over Socket.IO to that user's private room (Phase 4).
 *
 * Controllers only call notify(...); they do not need to know about sockets.
 */
import { Notification } from '../models/index.js';

// Socket.IO server instance, set once at startup by sockets/index.js (Phase 4)
let io = null;
export const setIO = (instance) => {
  io = instance;
};
export const getIO = () => io;

/** Name of a user's private socket room. Only that user's sockets join it. */
export const userRoom = (userId) => `user:${String(userId)}`;

/**
 * @param {ObjectId|string} userId
 * @param {{type, title, message, booking?}} data
 */
export async function notify(userId, { type, title, message, booking }) {
  const notification = await Notification.create({ user: userId, type, title, message, booking });

  if (io) {
    const unreadCount = await Notification.countDocuments({ user: userId, isRead: false });
    io.to(userRoom(userId)).emit('notification:new', { notification, unreadCount });
  }
  return notification;
}

/** Push a fresh copy of a booking to everyone involved (live status change). */
export function emitBookingUpdate(booking) {
  if (!io) return;
  const payload = { booking };
  io.to(userRoom(booking.customer._id || booking.customer)).emit('booking:updated', payload);
  io.to(userRoom(booking.provider._id || booking.provider)).emit('booking:updated', payload);
  io.to('admins').emit('booking:updated', payload);
}
