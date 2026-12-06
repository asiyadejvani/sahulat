/**
 * Animated landing hero (GSAP).
 * - Headline words rise in one by one, then text, search and stats follow.
 * - Right side: floating "app" cards (live tracker, verified provider, wallet receipt)
 *   that bob up and down and react to the mouse (parallax).
 * - The tracker card cycles through the real booking statuses.
 * - Stats are real numbers from the API (services and verified providers).
 * - A marquee strip of services scrolls under the hero.
 * Respects "reduce motion" accessibility settings.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { STATUS_FLOW } from '../utils/constants';

gsap.registerPlugin(useGSAP);

const HEADLINE = ['Everyday', 'services,', 'verified', '&', 'tracked', 'live.'];

export default function Hero({ services = [], user, homePath }) {
  const root = useRef(null);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [step, setStep] = useState(0); // index in STATUS_FLOW for the demo tracker card

  const verifiedProviders = services.reduce((sum, s) => sum + (s.providerCount || 0), 0);
  const categories = [...new Set(services.map((s) => s.category))];

  // Cycle the tracker card: Requested -> ... -> Completed -> start again
  useEffect(() => {
    const id = setInterval(() => setStep((s) => (s + 1) % STATUS_FLOW.length), 1800);
    return () => clearInterval(id);
  }, []);

  useGSAP(
    () => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) return;

      // 1) Entrance timeline
      const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      tl.from('.hero-word', { yPercent: 120, opacity: 0, duration: 0.9, stagger: 0.08 })
        .from('.hero-fade', { y: 20, opacity: 0, duration: 0.7, stagger: 0.1 }, '-=0.5')
        .from('.hero-card', { y: 60, opacity: 0, scale: 0.9, duration: 0.9, stagger: 0.15, ease: 'back.out(1.4)' }, '-=0.8');

      // 2) Gentle floating (each card a little different)
      gsap.utils.toArray('.hero-float').forEach((el, i) => {
        gsap.to(el, { y: i % 2 ? 12 : -12, duration: 2.6 + i * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 });
      });

      // 3) Background blobs drift slowly
      gsap.to('.hero-blob-a', { x: 60, y: 40, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 });
      gsap.to('.hero-blob-b', { x: -50, y: -30, duration: 11, ease: 'sine.inOut', yoyo: true, repeat: -1 });

      // 4) Mouse parallax on the cards
      const onMove = (e) => {
        const r = root.current.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        gsap.to('.hero-parallax', { x: dx * 24, y: dy * 18, duration: 0.8, ease: 'power2.out' });
      };
      root.current.addEventListener('mousemove', onMove);
      return () => root.current?.removeEventListener('mousemove', onMove);
    },
    { scope: root }
  );

  const search = (e) => {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    const match = services.find((s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q));
    navigate(match ? `/services/${match._id}` : '/services');
  };

  const current = STATUS_FLOW[step];

  return (
    <section ref={root} className="relative overflow-hidden bg-[#e9e7e2]">
      {/* Background: soft blobs + fine grid */}
      <div className="hero-blob-a pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-white/70 blur-3xl" />
      <div className="hero-blob-b pointer-events-none absolute -bottom-32 right-0 h-[480px] w-[480px] rounded-full bg-[#c9c5bd]/70 blur-3xl" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{ backgroundImage: 'linear-gradient(#d6d3cc 1px, transparent 1px), linear-gradient(90deg, #d6d3cc 1px, transparent 1px)', backgroundSize: '56px 56px', maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)' }}
      />

      <div className="relative mx-auto grid min-h-[86vh] max-w-7xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.1fr_1fr]">
        {/* ---------- Left: text ---------- */}
        <div>
          <p className="hero-fade mb-6 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-ink shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-ok" />
            </span>
            Live in Karachi · 12 areas
          </p>

          <h1 className="display text-5xl text-ink md:text-7xl">
            {HEADLINE.map((w, i) => (
              <span key={i} className="inline-block overflow-hidden pb-2 align-bottom">
                <span className={`hero-word inline-block ${w === 'verified' ? 'italic font-normal' : ''} ${w === 'live.' ? 'text-signal' : ''}`}>
                  {w}&nbsp;
                </span>
              </span>
            ))}
          </h1>

          <p className="hero-fade mt-6 max-w-lg text-base text-muted">
            Book AC technicians, doctors, tutors and more. Every provider is checked by our admins, every step updates in real time, and Sahulat Wallet never charges you twice.
          </p>

          {/* Search */}
          <form onSubmit={search} className="hero-fade mt-8 flex max-w-lg items-center gap-2 rounded-full bg-white p-1.5 pl-5 shadow-lg ring-1 ring-black/5">
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What do you need? e.g. AC repair, doctor, tutor"
              className="w-full bg-transparent text-sm outline-none"
            />
            <button className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-xs font-medium text-white transition hover:bg-black">Search</button>
          </form>

          <div className="hero-fade mt-4 flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c} onClick={() => navigate(`/services?category=${encodeURIComponent(c)}`)} className="rounded-full border border-black/10 bg-white/60 px-3 py-1 text-[11px] transition hover:bg-white">
                {c}
              </button>
            ))}
          </div>

          <div className="hero-fade mt-8 flex flex-wrap items-center gap-3">
            <button onClick={() => navigate(user ? homePath : '/services')} className="rounded-full bg-ink px-6 py-3 text-xs font-medium text-white transition hover:-translate-y-0.5 hover:bg-black">
              {user ? 'Go to my dashboard' : 'Book a service'} →
            </button>
            {!user && (
              <button onClick={() => navigate('/signup')} className="rounded-full border border-ink px-6 py-3 text-xs font-medium transition hover:bg-ink hover:text-white">
                Become a provider
              </button>
            )}
          </div>

          {/* Real stats from the API */}
          <dl className="hero-fade mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-black/10 pt-6">
            <Stat value={verifiedProviders || '—'} label="Verified providers" />
            <Stat value={services.length || '—'} label="Services" />
            <Stat value="12" label="Karachi areas" />
          </dl>
        </div>

        {/* ---------- Right: floating app cards ---------- */}
        <div className="hero-parallax relative mx-auto h-[460px] w-full max-w-md">
          {/* Live tracker */}
          <div className="hero-card hero-float absolute left-0 top-6 w-[86%] rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.16em] text-muted">Live tracking</p>
              <span className="flex items-center gap-1.5 text-[11px] text-ok">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" /> live
              </span>
            </div>
            <p className="mt-2 text-2xl font-light">SH-2026-0001</p>
            <p className="text-xs text-muted">AC Repair · DHA</p>
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {STATUS_FLOW.map((s, i) => (
                <div key={s} className={`h-1.5 rounded-full transition-all duration-500 ${i <= step ? 'bg-ink' : 'bg-line'}`} />
              ))}
            </div>
            <p key={current} className="loader-fade mt-3 text-sm font-medium">
              {current === 'Completed' ? '✓ ' : ''}
              {current}
            </p>
          </div>

          {/* Verified provider */}
          <div className="hero-card hero-float absolute right-0 top-[170px] w-[70%] rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-black/5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate text-sm font-medium text-white">BA</span>
              <div>
                <p className="text-sm font-medium">Bilal Ahmed</p>
                <p className="text-[11px] text-muted">AC Repair · 6 yrs · ★ 4.7</p>
              </div>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok">✓ Verified by Sahulat</span>
          </div>

          {/* Wallet receipt */}
          <div className="hero-card hero-float absolute bottom-0 left-6 w-[64%] rounded-2xl bg-ink p-5 text-white shadow-2xl">
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/50">Sahulat Wallet</p>
            <p className="mt-1 text-3xl font-light">PKR 3,000</p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#7fe0a8]">✓ Paid once · idempotent</p>
          </div>

          {/* Small notification bubble */}
          <div className="hero-card hero-float absolute -right-2 top-0 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-[11px] shadow-xl ring-1 ring-black/5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-signal text-[10px] text-white">1</span>
            New job request
          </div>
        </div>
      </div>

      {/* Marquee strip of services */}
      {services.length > 0 && (
        <div className="relative border-y border-black/10 bg-white/60 py-4">
          <div className="marquee flex w-max gap-10">
            {[...services, ...services].map((s, i) => (
              <span key={i} className="flex items-center gap-10 whitespace-nowrap text-sm text-muted">
                {s.name}
                <span className="h-1 w-1 rounded-full bg-muted/50" />
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({ value, label }) {
  return (
    <div>
      <dt className="text-2xl font-light text-ink">{value}</dt>
      <dd className="mt-1 text-[11px] text-muted">{label}</dd>
    </div>
  );
}
