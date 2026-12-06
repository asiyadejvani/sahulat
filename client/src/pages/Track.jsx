/** Public tracking page (/track/:trackingNumber): limited info, no login. */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import { dateTime } from '../utils/format';
import { Empty, PageHeader, Spinner, StatusTracker } from '../components/ui';
import TrackBox from '../components/TrackBox';

export default function Track() {
  const { trackingNumber } = useParams();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!trackingNumber) return;
    setLoading(true);
    setError('');
    api
      .get(`/bookings/track/${trackingNumber}`)
      .then(({ data }) => setBooking(data.booking))
      .catch((err) => {
        setBooking(null);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [trackingNumber]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <PageHeader eyebrow="Public tracking" title={trackingNumber || 'Track a booking'} />
      <div className="mb-10 max-w-md"><TrackBox /></div>

      {loading && <Spinner />}
      {error && <Empty title="Not found">{error}</Empty>}
      {booking && (
        <div className="card p-6">
          <div className="mb-6 flex flex-wrap justify-between gap-2 text-sm">
            <span>{booking.service?.name} · {booking.area}</span>
            <span className="text-muted">Scheduled {dateTime(booking.scheduledFor)}</span>
          </div>
          <StatusTracker status={booking.status} />
          <ul className="mt-8 space-y-3 border-t border-line pt-6">
            {booking.statusHistory.map((h, i) => (
              <li key={i} className="flex justify-between text-sm">
                <span>{h.status}</span>
                <span className="text-muted">{dateTime(h.timestamp)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
