/**
 * Notifications of the logged-in user. Every query filters by
 * user: req.user._id, so nobody can read or mark someone else's notifications.
 */
import { Notification } from '../models/index.js';
import { getIO, userRoom } from '../services/notificationService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/** Keep every open tab of this user in sync after reading notifications. */
const pushCount = (userId, unreadCount) => getIO()?.to(userRoom(userId)).emit('notification:count', { unreadCount });

/** GET /api/notifications?unread=true&limit=20 */
export const listNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.isRead = false;
  const limit = Math.min(100, Number(req.query.limit) || 20);

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).limit(limit),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);
  res.json({ success: true, unreadCount, notifications });
});

/** GET /api/notifications/unread-count */
export const unreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ user: req.user._id, isRead: false });
  res.json({ success: true, unreadCount: count });
});

/** PATCH /api/notifications/:id/read  - owner only (user is part of the filter) */
export const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (!notification) throw new AppError('Notification not found', 404);
  const count = await Notification.countDocuments({ user: req.user._id, isRead: false });
  pushCount(req.user._id, count);
  res.json({ success: true, notification, unreadCount: count });
});

/** PATCH /api/notifications/read-all */
export const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true, readAt: new Date() });
  pushCount(req.user._id, 0);
  res.json({ success: true, updated: result.modifiedCount, unreadCount: 0 });
});
