/**
 * Printable receipt for a wallet-paid booking.
 * The QR code opens the public tracking page (stretch goal).
 */
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import api from '../../api/client';
import { dateTime, pkr } from '../../utils/format';
import { Button, ErrorNote, Spinner, StatusBadge } from '../../components/ui';

export default function Receipt() {
  const { bookingId } = useParams();
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/wallet/receipt/${bookingId}`).then(({ data }) => setReceipt(data.receipt)).catch((err) => setError(err.message));
  }, [bookingId]);

  if (error) return <div className="mx-auto max-w-xl px-5 py-16"><ErrorNote message={error} /></div>;
  if (!receipt) return <Spinner />;

  const trackUrl = `${window.location.origin}/track/${receipt.trackingNumber}`;

  return (
    <div className="mx-auto max-w-xl px-5 py-14">
      <div className="mb-4 flex justify-between print:hidden">
        <Link to={`/bookings/${bookingId}`} className="text-xs text-muted">← Booking</Link>
        <Button variant="outline" onClick={() => window.print()}>Print / Save PDF</Button>
      </div>

      <div className="card p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm tracking-[0.35em]">SAHULAT</p>
            <p className="eyebrow mt-1">Payment receipt</p>
          </div>
          <QRCodeSVG value={trackUrl} size={84} />
        </div>

        <p className="display mt-8 text-5xl">{pkr(receipt.amount)}</p>
        <p className="mt-1 text-xs text-muted">Paid with {receipt.method} · {dateTime(receipt.paidAt)}</p>

        <dl className="mt-8 grid grid-cols-2 gap-y-4 border-t border-line pt-6 text-sm">
          <Row label="Receipt no." value={receipt.receiptNumber} />
          <Row label="Tracking no." value={receipt.trackingNumber} />
          <Row label="Service" value={`${receipt.service?.name} (${receipt.service?.category})`} />
          <Row label="Scheduled" value={dateTime(receipt.scheduledFor)} />
          <Row label="Address" value={`${receipt.address}, ${receipt.area}`} />
          <Row label="Customer" value={receipt.customer?.name} />
          <Row label="Provider" value={receipt.provider?.name} />
          <Row label="Booking status" value={<StatusBadge status={receipt.status} />} />
          {receipt.balanceAfter !== undefined && <Row label="Wallet balance after" value={pkr(receipt.balanceAfter)} />}
        </dl>

        {receipt.refund && (
          <p className="mt-6 rounded-lg bg-card px-3 py-2 text-xs">
            Refunded {pkr(receipt.refund.amount)} on {dateTime(receipt.refund.at)} ({receipt.refund.receiptNumber})
          </p>
        )}
        <p className="mt-8 text-[11px] text-muted">Simulated payment for FemHack 2026. Scan the QR code to track this booking.</p>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{value}</dd>
    </>
  );
}
