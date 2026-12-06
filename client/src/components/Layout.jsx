/**
 * Page shell: Veloretti-style top bar (letter-spaced wordmark, small
 * uppercase links), page content, dark footer.
 * Links change with the user's role.
 */
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import NotificationBell from './NotificationBell';
import ChatBot from './ChatBot';
import { Avatar } from './ui';
import { pkr } from '../utils/format';

const LINKS = {
  guest: [
    { to: '/services', label: 'Services' },
    { to: '/track', label: 'Track' },
  ],
  Customer: [
    { to: '/services', label: 'Book a service' },
    { to: '/bookings', label: 'My bookings' },
    { to: '/wallet', label: 'Wallet' },
  ],
  Provider: [
    { to: '/provider/jobs', label: 'Jobs' },
    { to: '/provider/apply', label: 'Verification' },
  ],
  Admin: [
    { to: '/admin', label: 'Dashboard', end: true },
    { to: '/admin/bookings', label: 'Bookings' },
    { to: '/admin/providers', label: 'Providers' },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const { connected, mode } = useSocket();
  const navigate = useNavigate();
  const links = LINKS[user?.role] || LINKS.guest;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-8 px-5">
          <Link to="/" className="text-sm font-medium tracking-[0.35em]">
            SAHULAT
          </Link>
          <nav className="hidden gap-6 md:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `text-[11px] font-medium uppercase tracking-[0.12em] ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`
                }
              >
                {l.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-4">
            {user ? (
              <>
                {user.role === 'Customer' && (
                  <Link to="/wallet" className="hidden text-xs text-muted sm:block">
                    {pkr(user.walletBalance)}
                  </Link>
                )}
                {/* Small dot shows whether the live connection is up */}
                <span title={connected ? `Live updates on (${mode})` : 'Live updates off'} className={`h-2 w-2 rounded-full ${connected ? 'bg-ok' : 'bg-line'}`} />
                <NotificationBell />
                <Link to="/profile" className="flex items-center gap-2" title="My profile">
                  <Avatar user={user} size={32} />
                  <span className="hidden text-left sm:block">
                    <span className="block text-xs font-medium leading-tight">{user.name}</span>
                    <span className="block text-[10px] uppercase tracking-wider text-muted">{user.role}</span>
                  </span>
                </Link>
                <button
                  onClick={() => {
                    // Leave the protected page first, so the next user who logs in
                    // is not sent back to the previous user's page
                    navigate('/login', { replace: true });
                    logout();
                  }}
                  className="text-[11px] uppercase tracking-[0.12em] text-muted hover:text-ink"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-[11px] uppercase tracking-[0.12em]">
                  Log in
                </Link>
                <Link to="/signup" className="rounded-full bg-ink px-4 py-2 text-[11px] font-medium text-white">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
        {/* Mobile links */}
        <nav className="flex gap-5 overflow-x-auto px-5 pb-2 md:hidden">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className="whitespace-nowrap text-[11px] uppercase tracking-[0.12em] text-muted">
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Help chat for customers and visitors */}
      {(!user || user.role === 'Customer') && <ChatBot />}

      <footer className="bg-night text-white/70">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-12 text-sm md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="text-sm tracking-[0.35em] text-white">SAHULAT</p>
            <p className="mt-3 max-w-sm text-xs leading-relaxed">
              One app for everyday services in Karachi. Verified providers, live job tracking and a simulated Sahulat Wallet.
            </p>
          </div>
          <div>
            <p className="eyebrow mb-3 text-white/50">Explore</p>
            <ul className="space-y-2 text-xs">
              <li><Link to="/services">Services</Link></li>
              <li><Link to="/track">Track a booking</Link></li>
            </ul>
          </div>
          <div>
            <p className="eyebrow mb-3 text-white/50">About</p>
            <p className="text-xs">FemHack 2026 · MWAD Final. Synthetic data only.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
