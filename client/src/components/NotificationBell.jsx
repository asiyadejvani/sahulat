/**
 * Bell icon with live unread count (from SocketContext) and a dropdown.
 * - Shows only UNREAD notifications; reading one removes it from the list.
 * - "Mark all read" empties the list and sets the badge to 0.
 * - Closes on outside click, on Escape, on the × button, or when a link is opened.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useSocket, useSocketEvent } from '../context/SocketContext';
import { dateTime } from '../utils/format';

export default function NotificationBell() {
  const { unreadCount, setUnreadCount } = useSocket();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications?unread=true&limit=10');
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) load();
  };

  // Close when clicking anywhere outside the bell + dropdown, or pressing Escape
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // A new notification arriving while the dropdown is open appears at the top
  useSocketEvent('notification:new', ({ notification } = {}) => {
    if (!open) return;
    if (notification) setItems((list) => [notification, ...list]);
    else load(); // polling mode: reload the open list
  });

  /** Mark one as read -> it disappears from the unread list. */
  const markRead = async (n) => {
    const { data } = await api.patch(`/notifications/${n._id}/read`);
    setItems((list) => list.filter((x) => x._id !== n._id));
    setUnreadCount(data.unreadCount);
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    setItems([]);
    setUnreadCount(0);
  };

  return (
    <div className="relative" ref={boxRef}>
      <button onClick={toggle} className="relative p-2" aria-label="Notifications" aria-expanded={open}>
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
            <div className="flex items-center gap-3">
              {items.length > 0 && (
                <button onClick={markAll} className="text-xs underline-offset-4 hover:underline">
                  Mark all read
                </button>
              )}
              <button onClick={() => setOpen(false)} aria-label="Close" className="text-lg leading-none text-muted hover:text-ink">
                ×
              </button>
            </div>
          </div>

          <ul className="max-h-96 overflow-y-auto">
            {loading && items.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">Loading…</li>}
            {!loading && items.length === 0 && (
              <li className="px-4 py-8 text-center text-sm text-muted">You're all caught up ✓</li>
            )}
            {items.map((n) => (
              <li key={n._id} className="border-b border-line bg-paper px-4 py-3 last:border-0">
                <div className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted">{n.message}</p>
                    <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted">
                      <span>{dateTime(n.createdAt)}</span>
                      {n.booking && (
                        <Link
                          to={`/bookings/${n.booking}`}
                          onClick={() => {
                            markRead(n);
                            setOpen(false);
                          }}
                          className="underline"
                        >
                          Open booking
                        </Link>
                      )}
                      <button onClick={() => markRead(n)} className="underline">
                        Mark read
                      </button>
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
