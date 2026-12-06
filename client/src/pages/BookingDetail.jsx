/**
 * Booking detail - shared by customer, provider and admin.
 * - Live: listens to 'booking:updated' and refreshes when this booking changes.
 * - Customer: pay from wallet (idempotent), cancel.
 * - Provider: move the job to the next status, or decline.
 * - Admin: cancel.
 * The server re-checks every action; buttons only appear when they make sense.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocketEvent } from '../context/SocketContext';
import { PROVIDER_NEXT } from '../utils/constants';
import { dateTime, pkr } from '../utils/format';
import { Button, ErrorNote, PageHeader, Spinner, StatusBadge, StatusTracker } from '../components/ui';
import Modal from '../components/Modal';

/**
 * One idempotency key per booking, saved in sessionStorage.
 * A retry, double-click or page refresh re-uses the SAME key,
 * so the server recognises the repeat and never charges twice.
 */
function getPaymentKey(bookingId) {
  const storageKey = `pay-key:${bookingId}`;
  let key = sessionStorage.getItem(storageKey);
  if (!key) {
    key = crypto.randomUUID();
    sessionStorage.setItem(storageKey, key);
  }
  return key;
}

export default function BookingDetail() {
  const { id } = useParams();
  const { user, refreshMe } = useAuth();
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  // Duplicate-payment popup: 'processing' (clicked again while paying) or 'replayed' (server says already paid)
  const [dupPopup, setDupPopup] = useState(null);
  const paying = useRef(false); // true while a payment request is in flight

  const load = useCallback(() => {
    api.get(`/bookings/${id}`).then(({ data }) => setBooking(data.booking)).catch((err) => setError(err.message));
  }, [id]);

  useEffect(load, [load]);

  // Live update: reload when the server says THIS booking changed
  useSocketEvent('booking:updated', ({ booking: b } = {}) => {
    if (!b?._id || b._id === id) load(); // polling mode sends no id -> just reload
  });

  const changeStatus = async (status) => {
    setBusy(status);
    setError('');
    try {
      const { data } = await api.patch(`/bookings/${id}/status`, { status, note: note || undefined });
      setBooking(data.booking);
      setNote('');
      if (user.role === 'Customer') refreshMe(); // refund may change balance
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const pay = async ({ isRetry = false } = {}) => {
    // Second click while the first payment is still running -> do NOT send again, show a popup
    if (paying.current) {
      setDupPopup({ type: 'processing' });
      return;
    }
    paying.current = true;
    setBusy('pay');
    setError('');
    try {
      const { data } = await api.post(`/wallet/pay/${id}`, {}, { headers: { 'Idempotency-Key': getPaymentKey(id) } });
      if (data.replayed) {
        // Server recognised the same Idempotency-Key: no new charge, first receipt returned
        setDupPopup({ type: 'replayed', amount: data.transaction?.amount, receipt: data.transaction?.receiptNumber });
      }
      // A fresh payment needs no local toast: the server's stored "Payment successful"
      // notification already appears as a toast (socket or polling), so we avoid showing it twice.
      await refreshMe();
      if (!isRetry) load();
    } catch (err) {
      setError(err.message);
    } finally {
      paying.current = false;
      setBusy('');
    }
  };

  if (error && !booking) return <div className="mx-auto max-w-3xl px-5 py-16"><ErrorNote message={error} /></div>;
  if (!booking) return <Spinner />;

  const isCustomer = user.role === 'Customer';
  const isProvider = user.role === 'Provider';
  const isAdmin = user.role === 'Admin';
  const active = !['Completed', 'Cancelled'].includes(booking.status);
  const next = PROVIDER_NEXT[booking.status];
  const customerCanCancel = isCustomer && ['Requested', 'Accepted'].includes(booking.status);
  const providerCanDecline = isProvider && ['Requested', 'Accepted', 'On the way'].includes(booking.status);
  const canPay = isCustomer && booking.paymentStatus === 'Unpaid' && booking.status !== 'Cancelled';
  const hasReceipt = booking.paymentMethod === 'Sahulat Wallet' && ['Paid', 'Refunded'].includes(booking.paymentStatus);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14">
      <Link to={isProvider ? '/provider/jobs' : isAdmin ? '/admin/bookings' : '/bookings'} className="text-xs text-muted">← Back</Link>
      <PageHeader eyebrow={`Booking · ${booking.service?.category}`} title={booking.trackingNumber}>
        <div className="flex gap-2">
          <StatusBadge status={booking.status} />
          <StatusBadge status={booking.paymentStatus} />
        </div>
      </PageHeader>

      <div className="card mb-6 p-6">
        <StatusTracker status={booking.status} />
      </div>

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        {/* Details + history */}
        <div className="space-y-6">
          <div className="card grid gap-4 p-6 text-sm sm:grid-cols-2">
            <Info label="Service" value={booking.service?.name} />
            <Info label="Price" value={pkr(booking.price)} />
            <Info label="Scheduled" value={dateTime(booking.scheduledFor)} />
            <Info label="Area" value={booking.area} />
            <Info label="Address" value={booking.address} />
            <Info label="Customer" value={`${booking.customer?.name}${booking.customer?.phone ? ` · ${booking.customer.phone}` : ''}`} />
            <Info label="Provider" value={`${booking.provider?.name}${booking.provider?.phone ? ` · ${booking.provider.phone}` : ''}`} />
            {booking.notes && <Info label="Notes" value={booking.notes} />}
            {booking.cancellation?.reason && <Info label="Cancellation reason" value={booking.cancellation.reason} />}
            {booking.cancellation?.fee > 0 && <Info label="Late-cancel fee" value={pkr(booking.cancellation.fee)} />}
          </div>

          <div className="card p-6">
            <p className="eyebrow mb-4">Status history (cannot be edited)</p>
            <ol className="relative space-y-5 border-l border-line pl-5">
              {booking.statusHistory.map((h, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-ink" />
                  <p className="text-sm font-medium">{h.status}</p>
                  <p className="text-xs text-muted">
                    {dateTime(h.timestamp)} · by {h.updatedBy?.name || 'user'} ({h.role})
                  </p>
                  {h.note && <p className="mt-1 text-xs">“{h.note}”</p>}
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Actions */}
        <aside className="space-y-4">
          <ErrorNote message={error} />

          {canPay && (
            <div className="rounded-xl bg-card p-5">
              <p className="eyebrow">Sahulat Wallet</p>
              <p className="display mt-2 text-3xl">{pkr(booking.price)}</p>
              <p className="mt-1 text-xs text-muted">Balance: {pkr(user.walletBalance)}</p>
              <button
                onClick={() => pay()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-xs font-medium text-white transition hover:bg-black"
              >
                {busy === 'pay' && <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
                {busy === 'pay' ? 'Processing payment…' : 'Pay now'}
              </button>
              <p className="mt-2 text-[11px] text-muted">Protected: a double click or retry never charges twice.</p>
            </div>
          )}

          {hasReceipt && (
            <div className="rounded-xl bg-card p-5">
              <p className="text-sm">Paid with Sahulat Wallet {booking.paidAt && `on ${dateTime(booking.paidAt)}`}</p>
              <Link to={`/receipt/${booking._id}`} className="mt-3 inline-block rounded-full bg-ink px-4 py-2 text-[11px] text-white">
                View receipt
              </Link>
              {isCustomer && booking.paymentStatus === 'Paid' && (
                <button onClick={() => pay({ isRetry: true })} className="mt-3 block text-[11px] text-muted underline">
                  Test: resend the same payment request
                </button>
              )}
            </div>
          )}

          {active && (isProvider || customerCanCancel || isAdmin) && (
            <div className="card space-y-3 p-5">
              <p className="eyebrow">Actions</p>
              <textarea className="input" rows={2} placeholder="Note (optional, saved in history)" value={note} onChange={(e) => setNote(e.target.value)} />
              {isProvider && next && (
                <Button className="w-full" loading={busy === next.to} onClick={() => changeStatus(next.to)}>
                  {next.label}
                </Button>
              )}
              {(customerCanCancel || providerCanDecline || isAdmin) && (
                <Button variant="danger" className="w-full" loading={busy === 'Cancelled'} onClick={() => changeStatus('Cancelled')}>
                  {isProvider && booking.status === 'Requested' ? 'Decline job' : 'Cancel booking'}
                </Button>
              )}
              {customerCanCancel && (
                <p className="text-[11px] text-muted">Free up to 2 hours before the slot; later, Home Services carry a PKR 200 fee.</p>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Duplicate payment popup */}
      <Modal
        open={Boolean(dupPopup)}
        onClose={() => setDupPopup(null)}
        tone="success"
        title={dupPopup?.type === 'processing' ? 'Payment already in progress' : 'Already paid - no extra charge'}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ok/10 text-xl text-ok">🛡️</span>
          <div className="text-sm">
            {dupPopup?.type === 'processing' ? (
              <p>Your first click is still being processed. We did <strong className="font-medium">not</strong> send a second payment, so you will only be charged once.</p>
            ) : (
              <>
                <p>This booking was already paid{dupPopup?.amount ? <> (<strong className="font-medium">{pkr(dupPopup.amount)}</strong>)</> : ''}. The repeated request was recognised and <strong className="font-medium">no money was deducted again</strong>.</p>
                {dupPopup?.receipt && <p className="mt-2 text-xs text-muted">Receipt: {dupPopup.receipt}</p>}
              </>
            )}
            <p className="mt-3 text-[11px] text-muted">How: each payment carries a unique Idempotency-Key; the server refuses to charge the same key twice.</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          {dupPopup?.type === 'replayed' && (
            <Link to={`/receipt/${id}`} className="rounded-full border border-ink px-4 py-2 text-xs" onClick={() => setDupPopup(null)}>View receipt</Link>
          )}
          <Button onClick={() => setDupPopup(null)}>OK, got it</Button>
        </div>
      </Modal>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="eyebrow mb-1">{label}</p>
      <p>{value || '-'}</p>
    </div>
  );
}
