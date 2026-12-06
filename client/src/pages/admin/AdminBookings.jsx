/** Admin bookings: search by tracking number + multi-filter + pagination. */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../components/Modal';
import { Button } from '../../components/ui';
import { useSocket } from '../../context/SocketContext';
import api from '../../api/client';
import { useSocketEvent } from '../../context/SocketContext';
import { AREAS, CATEGORIES, STATUSES } from '../../utils/constants';
import BookingTable, { Pager } from '../../components/BookingTable';
import { Empty, PageHeader, Spinner } from '../../components/ui';

const EMPTY = { search: '', status: '', category: '', area: '', paymentStatus: '', from: '', to: '' };

export default function AdminBookings() {
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const { pushToast } = useSocket();
  const [cancelling, setCancelling] = useState(null); // booking chosen for cancellation
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Admin's only status action is Cancel (server enforces this too). A paid booking is refunded.
  const confirmCancel = async () => {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/bookings/${cancelling._id}/status`, { status: 'Cancelled', note: reason || 'Cancelled by admin' });
      pushToast('Booking cancelled', `${cancelling.trackingNumber}: customer and provider were notified.`);
      setCancelling(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const actions = (b) => (
    <div className="flex justify-end gap-2">
      <Link to={`/bookings/${b._id}`} className="rounded-full border border-line px-3 py-1 text-[11px] hover:border-ink">View</Link>
      {['Requested', 'Accepted', 'On the way', 'In Progress'].includes(b.status) && (
        <button onClick={() => { setReason(''); setError(''); setCancelling(b); }} className="rounded-full border border-signal px-3 py-1 text-[11px] text-signal hover:bg-signal hover:text-white">
          Cancel
        </button>
      )}
    </div>
  );

  const load = useCallback(() => {
    const params = { page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
    api.get('/bookings', { params }).then(({ data }) => setData(data));
  }, [filters, page]);

  useEffect(load, [load]);
  useSocketEvent('booking:updated', load);

  const set = (key) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Admin" title="All bookings" />
      <div className="mb-6 grid gap-3 rounded-xl bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Search tracking no. (SH-2026-...)" value={filters.search} onChange={set('search')} />
        <select className="input" value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={filters.area} onChange={set('area')}>
          <option value="">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select className="input" value={filters.paymentStatus} onChange={set('paymentStatus')}>
          <option value="">Any payment</option>
          {['Unpaid', 'Paid', 'Refunded'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <input className="input" type="date" value={filters.from} onChange={set('from')} title="Booked from" />
        <input className="input" type="date" value={filters.to} onChange={set('to')} title="Booked to" />
        <button onClick={() => { setFilters(EMPTY); setPage(1); }} className="text-xs underline">Reset filters</button>
      </div>

      {!data ? <Spinner /> : data.bookings.length === 0 ? <Empty title="No bookings match these filters" /> : (
        <>
          <BookingTable bookings={data.bookings} show="both" renderActions={actions} />
          <Pager {...data} onChange={setPage} />
        </>
      )}

      <Modal open={Boolean(cancelling)} onClose={() => setCancelling(null)} tone="danger" title="Cancel this booking?">
        {cancelling && (
          <>
            <p className="text-sm">
              <strong className="font-medium">{cancelling.trackingNumber}</strong> · {cancelling.service?.name} · {cancelling.customer?.name} → {cancelling.provider?.name}
            </p>
            <p className="mt-2 text-xs text-muted">
              Accept / Decline is the provider's decision. Admins can cancel (e.g. disputes). {cancelling.paymentStatus === 'Paid' && 'The wallet payment will be refunded to the customer.'}
            </p>
            <label className="field-label mt-4">Reason (saved in status history)</label>
            <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer requested via support" />
            {error && <p className="mt-3 rounded-lg bg-signal/10 px-3 py-2 text-xs text-signal">{error}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setCancelling(null)}>Keep booking</Button>
              <Button loading={busy} onClick={confirmCancel} className="!bg-signal !text-white">Cancel booking</Button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
