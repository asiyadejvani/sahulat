/**
 * Admin analytics dashboard.
 * Data: GET /api/admin/analytics (one MongoDB $facet aggregation).
 * Charts: Recharts. Entrance + count-up animations: GSAP.
 * Filters (category, area, date range) re-run the aggregation; numbers also refresh live
 * when any booking changes (socket 'booking:updated').
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, Bar, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api from '../../api/client';
import { useSocketEvent } from '../../context/SocketContext';
import { countUp, useReveal } from '../../hooks/useReveal';
import { AREAS, CATEGORIES } from '../../utils/constants';
import { pkr } from '../../utils/format';
import { Loader, PageHeader } from '../../components/ui';

// Chart colours from the Sahulat theme
const STATUS_COLORS = {
  Completed: '#1f7a4d',
  Cancelled: '#e5322d',
  Requested: '#b8b4ac',
  Accepted: '#121212',
  'On the way': '#8a857d',
  'In Progress': '#3a3936',
};
const CATEGORY_COLORS = ['#121212', '#3a3936', '#8a857d', '#b8b4ac'];
const compact = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : n);

export default function Dashboard() {
  const [filters, setFilters] = useState({ category: '', area: '', from: '', to: '' });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const scope = useRef(null);

  const load = useCallback(() => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
    api
      .get('/admin/analytics', { params })
      .then(({ data }) => setData(data))
      .catch((err) => setError(err.message));
  }, [filters]);

  useEffect(load, [load]);
  useSocketEvent('booking:updated', load);
  useReveal(scope, [Boolean(data)]); // animate once the data has arrived

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  if (!data) return error ? <p className="p-10 text-signal">{error}</p> : <Loader label="Crunching numbers" />;

  const months = data.byMonth.slice(-12).map((m) => ({ ...m, month: m.label.slice(2) }));
  const thisMonth = months[months.length - 1];
  const prevMonth = months[months.length - 2];
  const growth = prevMonth?.count ? Math.round(((thisMonth.count - prevMonth.count) / prevMonth.count) * 100) : 0;
  const completed = data.byStatus.find((s) => s.label === 'Completed')?.count || 0;
  const completionRate = data.totals.bookings ? Math.round((completed / data.totals.bookings) * 100) : 0;

  return (
    <div ref={scope} className="mx-auto max-w-7xl px-5 py-12">
      <div className="reveal">
        <PageHeader eyebrow="Admin" title="Marketplace overview">
          <Link to="/admin/providers?status=Pending" className="rounded-full bg-ink px-5 py-2.5 text-xs text-white">
            Review providers ({data.totals.pendingVerifications})
          </Link>
        </PageHeader>
      </div>

      {/* Filters */}
      <div className="reveal mb-6 grid gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line sm:grid-cols-2 lg:grid-cols-5">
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
        <button onClick={() => setFilters({ category: '', area: '', from: '', to: '' })} className="rounded-lg text-xs underline">
          Reset filters
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi icon="📦" tint="bg-[#ebeae6]" label="Total bookings" value={data.totals.bookings} />
        <Kpi icon="₨" tint="bg-ok/10 text-ok" label="Revenue (simulated)" value={data.totals.revenue} format={(v) => `PKR ${compact(Math.round(v))}`} hint={`Live wallet ${pkr(data.totals.walletRevenue)}`} />
        <Kpi icon="👥" tint="bg-[#e4e6ea]" label="Customers" value={data.totals.customers} hint={`${data.totals.providers} providers`} />
        <Kpi icon="✓" tint="bg-signal/10 text-signal" label="Completion rate" value={completionRate} format={(v) => `${Math.round(v)}%`} hint={`${completed.toLocaleString()} completed`} />
      </div>

      {/* Row 2: trend + status donut */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Bookings vs revenue" subtitle="Last 12 months" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={months} margin={{ top: 10, right: 0, left: -10, bottom: 0 }}>
              <CartesianGrid stroke="#eeece8" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="l" tick={{ fontSize: 11, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="r" orientation="right" tickFormatter={compact} tick={{ fontSize: 11, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Bar yAxisId="l" dataKey="count" name="Bookings" fill="#121212" radius={[6, 6, 0, 0]} barSize={14} animationDuration={1200} />
              <Line yAxisId="r" type="monotone" dataKey="revenue" name="Revenue" stroke="#e5322d" strokeWidth={2} dot={false} animationDuration={1600} />
            </ComposedChart>
          </ResponsiveContainer>
          <Legend items={[['Bookings', '#121212'], ['Revenue (PKR)', '#e5322d']]} />
        </Card>

        <Card title="Bookings by status">
          <Donut rows={data.byStatus} colorFor={(r) => STATUS_COLORS[r.label]} center={`${completionRate}%`} centerLabel="completed" />
        </Card>
      </div>

      {/* Row 3: revenue area + category donut + highlight */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Revenue trend" subtitle="Paid bookings, PKR">
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={months} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3a3936" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#3a3936" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={compact} tick={{ fontSize: 10, fill: '#6b6b6b' }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#3a3936" strokeWidth={2} fill="url(#rev)" animationDuration={1600} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Bookings by category">
          <Donut rows={data.byCategory} colorFor={(_r, i) => CATEGORY_COLORS[i % 4]} center={data.byCategory.length} centerLabel="categories" />
        </Card>

        {/* Dark highlight card, like the reference design */}
        <div className="reveal relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1e2a2e] to-[#4a5558] p-6 text-white">
          <p className="eyebrow text-white/60">Bookings this month</p>
          <p className="display mt-2 text-5xl">{thisMonth?.count?.toLocaleString() || 0}</p>
          <p className={`mt-1 text-xs ${growth >= 0 ? 'text-[#7fe0a8]' : 'text-[#ff8a85]'}`}>
            {growth >= 0 ? '▲' : '▼'} {Math.abs(growth)}% vs last month
          </p>
          <div className="absolute inset-x-0 bottom-0 h-28">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={months} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="count" stroke="#ffffff" strokeWidth={2} fill="url(#spark)" animationDuration={1800} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: areas table */}
      <Card title="Bookings by area" subtitle="Karachi" className="mt-4">
        <div className="grid gap-x-10 gap-y-3 md:grid-cols-2">
          {data.byArea.map((a, i) => {
            const max = data.byArea[0]?.count || 1;
            return (
              <div key={a.label} className="flex items-center gap-3 text-sm">
                <span className="w-5 text-xs text-muted">{i + 1}</span>
                <span className="w-36 truncate">{a.label}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eeece8]">
                  <div className="h-2 rounded-full bg-ink transition-all duration-1000" style={{ width: `${(a.count / max) * 100}%` }} />
                </div>
                <span className="w-12 text-right text-xs">{a.count}</span>
                <span className="hidden w-24 text-right text-xs text-muted sm:block">{pkr(a.revenue)}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/** KPI tile with an icon and a GSAP count-up number. */
function Kpi({ icon, tint, label, value, format, hint }) {
  const numRef = useRef(null);
  useEffect(() => countUp(numRef.current, value, format), [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="reveal flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:shadow-md">
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg ${tint}`}>{icon}</span>
      <div className="min-w-0 overflow-hidden">
        <p ref={numRef} className="whitespace-nowrap text-xl font-medium tracking-tight xl:text-2xl">0</p>
        <p className="text-xs text-muted">{label}</p>
        {hint && <p className="text-[11px] text-muted/80">{hint}</p>}
      </div>
    </div>
  );
}

function Card({ title, subtitle, className = '', children }) {
  return (
    <div className={`reveal rounded-2xl bg-white p-6 shadow-sm ring-1 ring-line ${className}`}>
      <div className="mb-4 flex items-baseline justify-between">
        <p className="text-sm font-medium">{title}</p>
        {subtitle && <p className="text-[11px] text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

/** Donut chart with a centre value and a legend. */
function Donut({ rows, colorFor, center, centerLabel }) {
  return (
    <>
      <div className="relative">
        <ResponsiveContainer width="100%" height={180}>
          <PieChart>
            <Pie data={rows} dataKey="count" nameKey="label" innerRadius={58} outerRadius={80} paddingAngle={2} stroke="none" animationDuration={1200}>
              {rows.map((r, i) => <Cell key={r.label} fill={colorFor(r, i)} />)}
            </Pie>
            <Tooltip content={<ChartTip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-medium">{center}</span>
          <span className="text-[10px] uppercase tracking-wider text-muted">{centerLabel}</span>
        </div>
      </div>
      <Legend items={rows.map((r, i) => [`${r.label} · ${r.count}`, colorFor(r, i)])} />
    </>
  );
}

function Legend({ items }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-1.5 text-[11px] text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

/** Small dark tooltip shared by all charts. */
function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-lg">
      {label && <p className="mb-1 text-white/60">{label}</p>}
      {payload.map((p) => (
        <p key={p.name}>
          {p.name}: {p.name === 'Revenue' ? pkr(p.value) : Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  );
}
