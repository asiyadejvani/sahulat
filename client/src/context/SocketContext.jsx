/**
 * SocketContext - one Socket.IO connection per logged-in user.
 * - Connects with the JWT (server checks it in io.use()).
 * - Keeps the unread notification count for the bell icon.
 * - Shows a small toast when a new notification arrives.
 * Pages can listen to live events with: useSocketEvent('booking:updated', handler)
 */
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../api/client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);

  const pushToast = (title, message) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, title, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  };

  useEffect(() => {
    if (!token) return undefined; // logged out: no socket

    const s = io(SOCKET_URL, { auth: { token } });
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', (err) => console.warn('[socket]', err.message));
    s.on('notification:count', ({ unreadCount }) => setUnreadCount(unreadCount));
    s.on('notification:new', ({ notification, unreadCount }) => {
      setUnreadCount(unreadCount);
      pushToast(notification.title, notification.message);
    });
    setSocket(s);

    // Cleanup on logout / token change: close the old connection
    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [token]);

  return (
    <SocketContext.Provider value={{ socket, connected, unreadCount, setUnreadCount, pushToast }}>
      {children}
      {/* Toast stack (bottom-right) */}
      <div className="fixed bottom-5 right-5 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="rounded-xl bg-ink px-4 py-3 text-white shadow-lg">
            <p className="text-sm font-medium">{t.title}</p>
            <p className="mt-0.5 text-xs text-white/70">{t.message}</p>
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);

/**
 * Subscribe to a socket event while a component is mounted.
 * The handler ref avoids re-subscribing on every render.
 */
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler; // always call the latest handler
  });
  useEffect(() => {
    if (!socket) return undefined;
    const fn = (payload) => ref.current(payload);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}
