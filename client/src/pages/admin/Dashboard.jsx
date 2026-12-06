/** Admin analytics: KPIs + bookings by status, category, area, month. Filters re-run the aggregation. */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useSocketEvent } from '../../context/SocketContext';
import { AREAS, CATEGORIES } from '../../utils/constants';
import { pkr } from '../../utils/format';
import { BarList, PageHeader, Spinner, Stat } from '../../components/ui';

export default function Dashboard() {
  const [filters, setFilters] = useState({ category: '', area: '', from: '', to: '' });
  const [data, setData] = useState(null);

  const load = useCallback(() => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api.get('/admin/analytics', { params }).then(({ data }) => setData(data));
  }, [filters]);

  useEffect(load, [load]);
  useSocketEvent('booking:updated', load); // numbers update live

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));
  const lastMonths = data?.byMonth.slice(-12) || [];
  const maxMonth = Math.max(1, ...lastMonths.map((m) => m.count));

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Admin" title="Marketplace overview" />

      {/* Filters */}
      <div className="mb-8 grid gap-3 rounded-xl bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <select className="input" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={filters.area} onChange={set('area')}>
          <option value="">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <input className="input" type="date" value={filters.from} onChange={set('from')} title="From" />
        <input className="input" type="date" value={filters.to} onChange={set('to')} title="To" />
        <button onClick={() => setFilters({ category: '', area: '', from: '', to: '' })} className="text-xs underline">Reset filters</button>
      </div>

      {!data ? (
        <Spinner />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Bookings" value={data.totals.bookings.toLocaleString()} />
            <Stat label="Revenue (simulated)" value={pkr(data.totals.revenue)} hint={`Live wallet: ${pkr(data.totals.walletRevenue)}`} />
            <Stat label="Customers / Providers" value={`${data.totals.customers} / ${data.totals.providers}`} />
            <Link to="/admin/providers?status=Pending"><Stat label="Pending verifications" value={data.totals.pendingVerifications} hint="Review now →" /></Link>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Panel title="Bookings by status"><BarList rows={data.byStatus} /></Panel>
            <Panel title="Bookings by category"><BarList rows={data.byCategory} /></Panel>
            <Panel title="Revenue by category"><BarList rows={data.byCategory} valueKey="revenue" format={pkr} /></Panel>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_2fr]">
            <Panel title="Bookings by area"><BarList rows={data.byArea} /></Panel>
            <Panel title="Bookings per month (last 12)">
              <div className="flex h-56 items-end gap-2">
                {lastMonths.map((m) => (
                  <div key={m.label} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-[10px] text-muted">{m.count}</span>
                    <div className="w-full rounded-t bg-ink" style={{ height: `${(m.count / maxMonth) * 170}px` }} />
                    <span className="text-[10px] text-muted">{m.label.slice(2)}</span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div className="card p-6">
      <p className="eyebrow mb-5">{title}</p>
      {children}
    </div>
  );
}
