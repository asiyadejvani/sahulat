/**
 * Live updates for the logged-in user - two modes:
 *
 * 1. Socket.IO (default, e.g. local/Render server): instant push events,
 *    connection authenticated with the JWT (server checks it in io.use()).
 * 2. Polling (VITE_ENABLE_SOCKET=false, e.g. Vercel serverless where WebSockets
 *    are not possible): every 5 s we ask GET /notifications for new items.
 *    It also kicks in automatically whenever the socket is disconnected.
 *
 * Either way the rest of the app uses the same API:
 *   - unreadCount for the bell, toasts for new notifications,
 *   - useSocketEvent('booking:updated', handler) to refresh a page.
 */
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import api, { SOCKET_URL } from '../api/client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);
const SOCKET_ENABLED = import.meta.env.VITE_ENABLE_SOCKET !== 'false';
const POLL_MS = 5000;
const REFRESH_EVENT = 'sahulat:refresh'; // browser event used in polling mode

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  const [socketUp, setSocketUp] = useState(false);
  const [polling, setPolling] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  const seenIds = useRef(null); // notification ids already shown (null = first poll)

  const pushToast = (title, message) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, title, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  };

  // ---- Mode 1: Socket.IO ----
  useEffect(() => {
    if (!token || !SOCKET_ENABLED) return undefined;
    const s = io(SOCKET_URL, { auth: { token }, reconnectionAttempts: 5 });
    s.on('connect', () => setSocketUp(true));
    s.on('disconnect', () => setSocketUp(false));
    s.on('connect_error', (err) => console.warn('[socket]', err.message));
    s.on('notification:count', ({ unreadCount }) => setUnreadCount(unreadCount));
    s.on('notification:new', ({ notification, unreadCount }) => {
      setUnreadCount(unreadCount);
      pushToast(notification.title, notification.message);
    });
    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setSocketUp(false);
    };
  }, [token]);

  // ---- Mode 2: polling (when the socket is off or not connected) ----
  useEffect(() => {
    if (!token || socketUp) {
      setPolling(false);
      return undefined;
    }
    let stopped = false;
    seenIds.current = null;

    const poll = async () => {
      try {
        const { data } = await api.get('/notifications', { params: { limit: 10 } });
        if (stopped) return;
        setUnreadCount(data.unreadCount);
        const fresh = data.notifications.filter((n) => seenIds.current && !seenIds.current.has(n._id));
        seenIds.current = new Set(data.notifications.map((n) => n._id));
        // Newest first in the API -> show oldest new one first
        fresh.reverse().forEach((n) => pushToast(n.title, n.message));
        if (fresh.length) window.dispatchEvent(new Event(REFRESH_EVENT)); // pages reload their data
        setPolling(true);
      } catch {
        setPolling(false);
      }
    };

    poll();
    const id = setInterval(poll, POLL_MS);
    // Light background refresh for dashboards even without notifications
    const refreshId = setInterval(() => window.dispatchEvent(new Event(REFRESH_EVENT)), POLL_MS * 4);
    return () => {
      stopped = true;
      clearInterval(id);
      clearInterval(refreshId);
    };
  }, [token, socketUp]);

  const connected = socketUp || polling;
  const mode = socketUp ? 'socket' : polling ? 'polling' : 'off';

  return (
    <SocketContext.Provider value={{ socket, connected, mode, unreadCount, setUnreadCount, pushToast }}>
      {children}
      {/* Toast stack (bottom-right) */}
      <div className="fixed bottom-5 right-5 z-50 flex w-80 flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in relative overflow-hidden rounded-xl bg-ink px-4 py-3 pl-11 text-white shadow-2xl">
            <span className="absolute left-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-xs">🔔</span>
            <p className="text-sm font-medium">{t.title}</p>
            <p className="mt-0.5 text-xs text-white/70">{t.message}</p>
            <span className="toast-bar absolute inset-x-0 bottom-0 h-0.5 bg-signal" />
          </div>
        ))}
      </div>
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);

/**
 * Run `handler` when live data changes:
 *  - socket mode: on the named socket event (e.g. 'booking:updated'),
 *  - polling mode: when new notifications arrive or on the periodic refresh.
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

  useEffect(() => {
    // In polling mode there is no payload; handlers that need one get {} and just reload
    const fn = () => ref.current({ booking: {} });
    window.addEventListener(REFRESH_EVENT, fn);
    return () => window.removeEventListener(REFRESH_EVENT, fn);
  }, []);
}
