/**
 * Landing page: studio-grey hero with a big light headline (Veloretti style),
 * category cards, how-it-works, and a public tracking box.
 */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { homeFor } from '../utils/constants';
import { pkr } from '../utils/format';
import TrackBox from '../components/TrackBox';

const CATEGORY_TEXT = {
  'Home Services': 'AC repair, electricians, plumbers, deep cleaning.',
  Health: 'GP consultations, lab tests and physio at home.',
  'Bills & Top-ups': 'Electricity, gas, internet and mobile top-ups.',
  Education: 'Math, Quran and coding tutors at your door.',
};

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [services, setServices] = useState([]);

  useEffect(() => {
    api.get('/services').then(({ data }) => setServices(data.services)).catch(() => {});
  }, []);

  // Group services by category for the cards
  const byCategory = services.reduce((acc, s) => ({ ...acc, [s.category]: [...(acc[s.category] || []), s] }), {});

  return (
    <>
      {/* Hero */}
      <section className="studio relative">
        <div className="mx-auto flex min-h-[70vh] max-w-7xl flex-col justify-center px-5 py-24">
          <p className="eyebrow mb-4 text-white/80">Sahulat · Karachi</p>
          <h1 className="display max-w-3xl text-5xl text-white md:text-7xl">Everyday Services, Verified.</h1>
          <p className="mt-6 max-w-md text-sm text-white/85">
            Book trusted home and health professionals, follow every step live, and pay safely from your Sahulat Wallet.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={() => navigate(user ? homeFor(user.role) : '/services')}
              className="rounded-full bg-white px-6 py-3 text-xs font-medium text-ink"
            >
              {user ? 'Go to my dashboard' : 'Book a service'}
            </button>
            {!user && (
              <Link to="/signup" className="rounded-full border border-white px-6 py-3 text-xs font-medium text-white">
                Become a provider
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-5 py-20">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="display text-3xl md:text-4xl">Explore our services</h2>
          <Link to="/services" className="text-xs underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Object.entries(byCategory).map(([category, list]) => (
            <Link key={category} to={`/services?category=${encodeURIComponent(category)}`} className="group rounded-xl bg-card p-6 transition hover:bg-[#e3e1dc]">
              <div className="flex items-start justify-between">
                <h3 className="text-lg font-medium">{category}</h3>
                <span className="text-xs text-muted">From {pkr(Math.min(...list.map((s) => s.minPrice)))}</span>
              </div>
              <p className="mt-2 text-xs text-muted">{CATEGORY_TEXT[category]}</p>
              <p className="mt-10 text-xs">{list.length} services →</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Big statement + how it works */}
      <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 md:grid-cols-2">
        <h2 className="display text-4xl md:text-5xl">
          Make every repair the easiest part of your day.
        </h2>
        <ol className="space-y-6">
          {[
            ['Choose a verified provider', 'Every badge means the provider passed an ID check by our admins.'],
            ['Track the job live', 'Requested, accepted, on the way, in progress, completed - updates arrive instantly.'],
            ['Pay once, safely', 'Sahulat Wallet payments are idempotent: a retry can never charge you twice.'],
          ].map(([title, text], i) => (
            <li key={title} className="flex gap-4">
              <span className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-ink text-[11px]">{i + 1}</span>
              <div>
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Dark tracking band */}
      <section className="bg-slate text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-16 md:grid-cols-2">
          <div>
            <h2 className="display text-3xl md:text-4xl">Track a booking</h2>
            <p className="mt-3 max-w-sm text-sm text-white/70">Enter your tracking number, for example SH-2026-0001. No login needed.</p>
          </div>
          <TrackBox dark />
        </div>
      </section>
    </>
  );
}
