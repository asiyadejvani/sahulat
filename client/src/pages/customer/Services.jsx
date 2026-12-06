/** Service catalogue with category filter (public). */
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { CATEGORIES } from '../../utils/constants';
import { pkr } from '../../utils/format';
import { PageHeader, Spinner } from '../../components/ui';

export default function Services() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const [services, setServices] = useState(null);

  useEffect(() => {
    setServices(null);
    api.get('/services', { params: category ? { category } : {} }).then(({ data }) => setServices(data.services));
  }, [category]);

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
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
            <Link key={s._id} to={`/services/${s._id}`} className="group rounded-xl bg-card p-6 transition hover:bg-[#e3e1dc]">
              <p className="eyebrow">{s.category}</p>
              <h3 className="mt-2 text-xl font-light">{s.name}</h3>
              <p className="mt-8 text-xs text-muted">
                {pkr(s.minPrice)} – {pkr(s.maxPrice)}
              </p>
              <span className="mt-4 inline-block rounded-full bg-ink px-4 py-2 text-[11px] text-white">Find providers</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
