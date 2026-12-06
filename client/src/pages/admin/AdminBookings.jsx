/** Admin bookings: search by tracking number + multi-filter + pagination. */
import { useCallback, useEffect, useState } from 'react';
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
          <BookingTable bookings={data.bookings} show="both" />
          <Pager {...data} onChange={setPage} />
        </>
      )}
    </div>
  );
}
