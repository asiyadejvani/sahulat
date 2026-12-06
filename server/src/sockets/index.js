/**
 * Socket.IO setup - real-time booking updates and notifications.
 *
 * Security:
 *  - Every connection must send a valid JWT (same token as the REST API):
 *      io(SOCKET_URL, { auth: { token } })
 *  - io.use() runs BEFORE the connection is accepted; a bad token = refused.
 *  - Each socket joins ONLY its own private room "user:<id>" (admins also join
 *    "admins"). Clients cannot choose rooms, so nobody can listen to another
 *    user's events.
 *
 * Events sent to clients:
 *   'notification:new'   { notification, unreadCount }
 *   'notification:count' { unreadCount }
 *   'booking:updated'    { booking }
 */
import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { User, Notification } from '../models/index.js';
import { ROLES } from '../constants/index.js';
import { verifyToken } from '../utils/jwt.js';
import { setIO, userRoom } from '../services/notificationService.js';

export function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.clientUrl.split(',').map((o) => o.trim()), credentials: true },
  });

  // ---- JWT authentication middleware for sockets ----
  io.use(async (socket, next) => {
    try {
      // Token from the auth payload (browser) or an Authorization header (Postman/tests)
      const header = socket.handshake.headers?.authorization || '';
      const token = socket.handshake.auth?.token || (header.startsWith('Bearer ') ? header.slice(7) : null);
      if (!token) return next(new Error('Unauthorized: token missing'));

      const payload = verifyToken(token);
      const user = await User.findById(payload.id);
      if (!user || !user.isActive) return next(new Error('Unauthorized: user not found or inactive'));

      socket.data.user = { _id: String(user._id), role: user.role, name: user.name };
      next();
    } catch {
      next(new Error('Unauthorized: invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const { _id, role, name } = socket.data.user;

    // Server decides the rooms, never the client
    socket.join(userRoom(_id));
    if (role === ROLES.ADMIN) socket.join('admins');
    console.log(`[socket] ${name} (${role}) connected`);

    // Send the current unread count right away so the bell badge is correct
    const unreadCount = await Notification.countDocuments({ user: _id, isRead: false });
    socket.emit('notification:count', { unreadCount });

    socket.on('disconnect', () => console.log(`[socket] ${name} disconnected`));
  });

  setIO(io); // lets notify()/emitBookingUpdate() push events from controllers
  return io;
}
