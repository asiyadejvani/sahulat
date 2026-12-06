/** Customer's own bookings (the server only returns bookings of this customer). */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useSocketEvent } from '../../context/SocketContext';
import { STATUSES } from '../../utils/constants';
import BookingTable, { Pager } from '../../components/BookingTable';
import { Empty, PageHeader, Spinner } from '../../components/ui';

export default function MyBookings() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    api.get('/bookings', { params: { status: status || undefined, page } }).then(({ data }) => setData(data));
  }, [status, page]);

  useEffect(load, [load]);
  useSocketEvent('booking:updated', load); // statuses change live

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Customer" title="My bookings">
        <Link to="/services" className="rounded-full bg-ink px-5 py-2.5 text-xs text-white">New booking</Link>
      </PageHeader>
      <div className="mb-6 flex flex-wrap gap-2">
        {['', ...STATUSES].map((s) => (
          <button key={s || 'all'} onClick={() => { setStatus(s); setPage(1); }} className={`rounded-full px-4 py-2 text-xs ${status === s ? 'bg-ink text-white' : 'bg-card'}`}>
            {s || 'All'}
          </button>
        ))}
      </div>
      {!data ? (
        <Spinner />
      ) : data.bookings.length === 0 ? (
        <Empty title="No bookings yet"><Link to="/services" className="underline">Book your first service</Link></Empty>
      ) : (
        <>
          <BookingTable bookings={data.bookings} show="provider" />
          <Pager {...data} onChange={setPage} />
        </>
      )}
    </div>
  );
}
