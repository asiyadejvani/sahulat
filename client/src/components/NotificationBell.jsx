/**
 * Bell icon with live unread count (from SocketContext) and a dropdown
 * that loads the latest notifications from the REST API.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useSocket } from '../context/SocketContext';
import { dateTime } from '../utils/format';

export default function NotificationBell() {
  const { unreadCount, setUnreadCount } = useSocket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      const { data } = await api.get('/notifications?limit=8');
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    }
  };

  const markRead = async (n) => {
    if (n.isRead) return;
    const { data } = await api.patch(`/notifications/${n._id}/read`);
    setItems((list) => list.map((x) => (x._id === n._id ? data.notification : x)));
    setUnreadCount(data.unreadCount);
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    setItems((list) => list.map((x) => ({ ...x, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <div className="relative">
      <button onClick={toggle} className="relative p-2" aria-label="Notifications">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 003.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-signal px-1 text-center text-[10px] font-semibold leading-[18px] text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-line bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="eyebrow">Notifications</p>
            <button onClick={markAll} className="text-xs underline-offset-4 hover:underline">
              Mark all read
            </button>
          </div>
          <ul className="max-h-96 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">No notifications yet</li>}
            {items.map((n) => (
              <li key={n._id} onClick={() => markRead(n)} className={`cursor-pointer border-b border-line px-4 py-3 last:border-0 ${n.isRead ? '' : 'bg-paper'}`}>
                <div className="flex items-start gap-2">
                  {!n.isRead && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal" />}
                  <div>
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted">{n.message}</p>
                    <div className="mt-1 flex gap-3 text-[11px] text-muted">
                      <span>{dateTime(n.createdAt)}</span>
                      {n.booking && (
                        <Link to={`/bookings/${n.booking}`} onClick={() => setOpen(false)} className="underline">
                          Open booking
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
