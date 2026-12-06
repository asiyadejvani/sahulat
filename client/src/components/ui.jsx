/**
 * Small UI kit in the Veloretti style. Every page builds from these,
 * so the look stays consistent and pages stay short.
 */
import { STATUS_FLOW } from '../utils/constants';

/** Pill button. variant: dark | light | outline | danger | ghost */
export function Button({ variant = 'dark', className = '', loading, children, ...props }) {
  const styles = {
    dark: 'bg-ink text-white hover:bg-black',
    light: 'bg-white text-ink hover:bg-paper',
    outline: 'border border-ink text-ink hover:bg-ink hover:text-white',
    danger: 'border border-signal text-signal hover:bg-signal hover:text-white',
    ghost: 'text-ink underline-offset-4 hover:underline',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}

/** Label + input/select + validation error (works with react-hook-form register()). */
export function Field({ label, error, children }) {
  return (
    <label className="block">
      {label && <span className="field-label">{label}</span>}
      {children}
      {error && <span className="mt-1 block text-xs text-signal">{error.message || error}</span>}
    </label>
  );
}

/** Eyebrow + big light headline, like "VELORETTI BUSINESS / Bike Lease Plan For Employees." */
export function PageHeader({ eyebrow, title, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="display text-4xl md:text-5xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}

const STATUS_STYLE = {
  Requested: 'bg-card text-ink',
  Accepted: 'bg-ink text-white',
  'On the way': 'bg-slate text-white',
  'In Progress': 'bg-slate text-white',
  Completed: 'bg-ok/10 text-ok',
  Cancelled: 'bg-signal/10 text-signal',
  Pending: 'bg-card text-ink',
  Verified: 'bg-ok/10 text-ok',
  Rejected: 'bg-signal/10 text-signal',
  Paid: 'bg-ok/10 text-ok',
  Unpaid: 'bg-card text-muted',
  Refunded: 'bg-card text-ink',
  Processing: 'bg-card text-ink',
};

export function StatusBadge({ status }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${STATUS_STYLE[status] || 'bg-card'}`}>
      {status}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok">
      <svg viewBox="0 0 20 20" className="h-3 w-3" fill="currentColor" aria-hidden>
        <path d="M10 1l2.4 2.1 3.2-.3.7 3.1 2.7 1.7-1.3 2.9 1.3 2.9-2.7 1.7-.7 3.1-3.2-.3L10 19l-2.4-2.1-3.2.3-.7-3.1L1 12.4l1.3-2.9L1 6.6l2.7-1.7.7-3.1 3.2.3L10 1zm-1.2 11.6l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z" />
      </svg>
      Verified
    </span>
  );
}

/**
 * Animated loader: the SAHULAT wordmark letters rise one after another
 * while a thin line slides underneath. `fullScreen` covers the whole page
 * (used while the saved login is being checked).
 */
export function Loader({ label = 'Loading', fullScreen = false }) {
  const letters = 'SAHULAT'.split('');
  return (
    <div className={`loader-fade flex flex-col items-center justify-center gap-5 ${fullScreen ? 'fixed inset-0 z-50 bg-paper' : 'py-20'}`}>
      <div className="text-xl font-medium tracking-[0.45em] text-ink" aria-hidden>
        {letters.map((ch, i) => (
          <span key={i} className="loader-letter" style={{ animationDelay: `${i * 0.12}s` }}>
            {ch}
          </span>
        ))}
      </div>
      <div className="relative h-[2px] w-40 overflow-hidden rounded-full bg-line">
        <div className="loader-line absolute inset-y-0 left-0 w-1/3 rounded-full bg-ink" />
      </div>
      <p className="eyebrow" role="status">{label}…</p>
    </div>
  );
}

/** Kept for existing pages: same animated loader. */
export const Spinner = ({ label = 'Loading' }) => <Loader label={label.replace(/\.+$/, '')} />;

/**
 * Round profile picture with an initials fallback.
 * user: { name, avatar: { url } }
 */
export function Avatar({ user, size = 36 }) {
  const initials = (user?.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return user?.avatar?.url ? (
    <img src={user.avatar.url} alt={user.name} style={style} className="shrink-0 rounded-full object-cover ring-1 ring-line" />
  ) : (
    <span style={style} className="flex shrink-0 items-center justify-center rounded-full bg-slate font-medium text-white">
      {initials}
    </span>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="rounded-xl bg-card px-6 py-14 text-center">
      <p className="text-lg font-light">{title}</p>
      {children && <div className="mt-3 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorNote({ message }) {
  if (!message) return null;
  return <p className="rounded-lg bg-signal/10 px-3 py-2 text-sm text-signal">{message}</p>;
}

/** Horizontal progress tracker for the booking lifecycle. */
export function StatusTracker({ status }) {
  if (status === 'Cancelled') return <StatusBadge status="Cancelled" />;
  const current = STATUS_FLOW.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-2">
      {STATUS_FLOW.map((s, i) => (
        <li key={s}>
          <div className={`h-1 rounded-full ${i <= current ? 'bg-ink' : 'bg-line'}`} />
          <p className={`mt-2 text-[11px] ${i <= current ? 'text-ink' : 'text-muted'}`}>{s}</p>
        </li>
      ))}
    </ol>
  );
}

/** Simple horizontal bar chart (no chart library needed). rows: [{label, count}] */
export function BarList({ rows, valueKey = 'count', format = (v) => v }) {
  const max = Math.max(1, ...rows.map((r) => r[valueKey]));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between text-xs">
            <span>{r.label}</span>
            <span className="text-muted">{format(r[valueKey])}</span>
          </div>
          <div className="h-2 rounded-full bg-card">
            <div className="h-2 rounded-full bg-ink" style={{ width: `${(r[valueKey] / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** KPI tile for dashboards. */
export function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl bg-card p-5">
      <p className="eyebrow">{label}</p>
      <p className="display mt-3 text-3xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
