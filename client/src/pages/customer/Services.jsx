/** Service catalogue with category filter (public). */
import { useEffect, useRef, useState } from 'react';
import { useReveal } from '../../hooks/useReveal';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { CATEGORIES } from '../../utils/constants';
import { pkr } from '../../utils/format';
import { Avatar, PageHeader, Spinner } from '../../components/ui';
import ServiceArt from '../../components/ServiceArt';

export default function Services() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const [services, setServices] = useState(null);
  const scope = useRef(null);
  useReveal(scope, [services]);

  useEffect(() => {
    setServices(null);
    api.get('/services', { params: category ? { category } : {} }).then(({ data }) => setServices(data.services));
  }, [category]);

  return (
    <div ref={scope} className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Book a service" title="What do you need today?" />

      <div className="mb-8 flex flex-wrap gap-2">
        {['', ...CATEGORIES].map((c) => (
          <button
            key={c || 'all'}
            onClick={() => setParams(c ? { category: c } : {})}
            className={`rounded-full px-4 py-2 text-xs ${category === c ? 'bg-ink text-white' : 'bg-card'}`}
          >
            {c || 'All'}
          </button>
        ))}
      </div>

      {!services ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <Link key={s._id} to={`/services/${s._id}`} className="reveal group rounded-xl bg-card p-6 transition hover:-translate-y-1 hover:bg-[#e3e1dc]">
              <ServiceArt service={s} className="mb-5 h-36" />
              <p className="eyebrow">{s.category}</p>
              <h3 className="mt-2 text-xl font-light">{s.name}</h3>
              <p className="mt-2 text-xs text-muted">
                {pkr(s.minPrice)} – {pkr(s.maxPrice)}
              </p>

              {/* Who offers this service (top verified providers by rating) */}
              <div className="mt-6 border-t border-black/5 pt-4">
                {s.providerCount > 0 ? (
                  <>
                    <div className="flex items-center">
                      <div className="flex -space-x-2">
                        {s.topProviders.map((p) => (
                          <span key={p._id} className="rounded-full ring-2 ring-card">
                            <Avatar user={p} size={30} />
                          </span>
                        ))}
                      </div>
                      <span className="ml-3 inline-flex items-center gap-1 rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok">
                        ✓ {s.providerCount} verified
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1">
                      {s.topProviders.map((p) => (
                        <li key={p._id} className="flex justify-between text-xs">
                          <span>{p.name}</span>
                          <span className="text-muted">★ {Number(p.rating || 0).toFixed(1)}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-xs text-muted">No verified providers yet</p>
                )}
              </div>
              <span className="mt-4 inline-block rounded-full bg-ink px-4 py-2 text-[11px] text-white">Find providers</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
