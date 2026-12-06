/** Reusable bookings table (customer list, provider jobs, admin bookings). */
import { Link } from 'react-router-dom';
import { dateTime, pkr } from '../utils/format';
import { StatusBadge } from './ui';

/** renderActions(booking) -> optional extra buttons in a last "Actions" column. */
export default function BookingTable({ bookings, show = 'provider', renderActions }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
          <tr>
            <th className="px-4 py-3 font-medium">Tracking</th>
            <th className="px-4 py-3 font-medium">Service</th>
            <th className="px-4 py-3 font-medium">{show === 'customer' ? 'Customer' : show === 'both' ? 'Customer → Provider' : 'Provider'}</th>
            <th className="px-4 py-3 font-medium">Area</th>
            <th className="px-4 py-3 font-medium">Scheduled</th>
            <th className="px-4 py-3 font-medium">Price</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Payment</th>
            {renderActions && <th className="px-4 py-3 text-right font-medium">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => (
            <tr key={b._id} className="border-b border-line last:border-0 hover:bg-paper">
              <td className="px-4 py-3">
                <Link to={`/bookings/${b._id}`} className="font-medium underline-offset-4 hover:underline">
                  {b.trackingNumber}
                </Link>
              </td>
              <td className="px-4 py-3">{b.service?.name}</td>
              <td className="px-4 py-3">
                {show === 'customer' && b.customer?.name}
                {show === 'provider' && b.provider?.name}
                {show === 'both' && `${b.customer?.name} → ${b.provider?.name}`}
              </td>
              <td className="px-4 py-3">{b.area}</td>
              <td className="px-4 py-3 text-muted">{dateTime(b.scheduledFor)}</td>
              <td className="px-4 py-3">{pkr(b.price)}</td>
              <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
              <td className="px-4 py-3"><StatusBadge status={b.paymentStatus} /></td>
              {renderActions && <td className="px-4 py-3 text-right">{renderActions(b)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Simple previous / next pagination. */
export function Pager({ page, pages, total, onChange }) {
  if (pages <= 1) return <p className="mt-3 text-xs text-muted">{total} result(s)</p>;
  return (
    <div className="mt-4 flex items-center justify-between text-xs">
      <span className="text-muted">{total.toLocaleString()} results · page {page} of {pages}</span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Prev</button>
        <button disabled={page >= pages} onClick={() => onChange(page + 1)} className="rounded-full border border-line px-3 py-1 disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}
