/**
 * Two-column auth layout: form on the left, a light "studio" showcase on the right
 * (same look as the home hero: soft blobs, fine grid, floating app cards).
 * The right panel stays in place (sticky) while the form side scrolls.
 */
import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

gsap.registerPlugin(useGSAP);

export default function AuthShell({ title, subtitle, children, panelTitle, panelText }) {
  const panel = useRef(null);

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      gsap.from('.auth-card', { y: 40, opacity: 0, duration: 0.8, stagger: 0.15, ease: 'back.out(1.4)' });
      gsap.utils.toArray('.auth-card').forEach((el, i) => {
        gsap.to(el, { y: i % 2 ? 10 : -10, duration: 2.8 + i * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1 });
      });
    },
    { scope: panel }
  );

  return (
    <div className="grid min-h-[calc(100vh-56px)] md:grid-cols-2">
      {/* Form side */}
      <div className="flex items-start justify-center px-5 py-12 md:items-center">
        <div className="w-full max-w-sm">
          <h1 className="display text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>

      {/* Showcase side (desktop only) */}
      <div ref={panel} className="relative hidden overflow-hidden bg-[#e9e7e2] md:block">
        <div className="sticky top-14 flex h-[calc(100vh-56px)] flex-col justify-between p-12">
          {/* background */}
          <div className="pointer-events-none absolute -left-20 -top-20 h-96 w-96 rounded-full bg-white/70 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-10 h-[420px] w-[420px] rounded-full bg-[#c9c5bd]/70 blur-3xl" />
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{ backgroundImage: 'linear-gradient(#d6d3cc 1px, transparent 1px), linear-gradient(90deg, #d6d3cc 1px, transparent 1px)', backgroundSize: '48px 48px', maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)' }}
          />

          {/* floating cards */}
          <div className="relative mx-auto mt-2 h-[360px] w-full max-w-sm">
            <div className="auth-card absolute left-0 top-0 w-[82%] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-black/5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] uppercase tracking-[0.16em] text-muted">Live tracking</p>
                <span className="flex items-center gap-1 text-[10px] text-ok"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />live</span>
              </div>
              <p className="mt-1 text-xl font-light">SH-2026-0001</p>
              <div className="mt-3 grid grid-cols-5 gap-1">
                {[1, 1, 1, 0, 0].map((on, i) => <div key={i} className={`h-1.5 rounded-full ${on ? 'bg-ink' : 'bg-line'}`} />)}
              </div>
              <p className="mt-2 text-xs font-medium">On the way</p>
            </div>
            <div className="auth-card absolute right-0 top-[115px] w-[68%] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-black/5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate text-xs font-medium text-white">KA</span>
                <div>
                  <p className="text-sm font-medium">Kiran Ansari</p>
                  <p className="text-[11px] text-muted">GP Consultation · ★ 4.8</p>
                </div>
              </div>
              <span className="mt-2 inline-flex rounded-full bg-ok/10 px-2 py-0.5 text-[10px] font-medium text-ok">✓ Verified by Sahulat</span>
            </div>
            <div className="auth-card absolute bottom-0 left-6 w-[58%] rounded-2xl bg-ink p-4 text-white shadow-xl">
              <p className="text-[10px] uppercase tracking-[0.16em] text-white/50">Sahulat Wallet</p>
              <p className="mt-1 text-2xl font-light">PKR 3,000</p>
              <p className="text-[11px] text-[#7fe0a8]">✓ Paid once · idempotent</p>
            </div>
          </div>

          {/* text */}
          <div className="relative">
            <p className="eyebrow mb-3">Sahulat</p>
            <h2 className="display max-w-md text-4xl text-ink">{panelTitle}</h2>
            <p className="mt-3 max-w-sm text-sm text-muted">{panelText}</p>
            <div className="mt-6 flex flex-wrap gap-2 text-[11px]">
              {['JWT + role checks', 'Verified providers', 'Live updates', 'No double charge'].map((t) => (
                <span key={t} className="rounded-full bg-white/70 px-3 py-1 ring-1 ring-black/5">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
