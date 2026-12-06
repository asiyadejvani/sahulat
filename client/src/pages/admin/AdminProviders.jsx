/** Admin providers: search + filters, view documents, Verify / Reject (with reason). */
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { AREAS, CATEGORIES } from '../../utils/constants';
import { dateOnly } from '../../utils/format';
import { Pager } from '../../components/BookingTable';
import { Button, Empty, ErrorNote, PageHeader, Spinner, StatusBadge } from '../../components/ui';

export default function AdminProviders() {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ search: '', status: params.get('status') || '', category: '', area: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    const q = { page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
    api.get('/admin/providers', { params: q }).then(({ data }) => setData(data));
  }, [filters, page]);

  useEffect(load, [load]);

  const set = (key) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  };

  const decide = async (profile, decision) => {
    let reason;
    if (decision === 'Rejected') {
      reason = window.prompt('Reason for rejection (sent to the provider):');
      if (!reason) return;
    }
    setBusy(profile._id);
    setError('');
    try {
      await api.patch(`/admin/providers/${profile._id}/verify`, { decision, reason });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Admin" title="Providers" />
      <div className="mb-6 grid gap-3 rounded-xl bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Search name or email" value={filters.search} onChange={set('search')} />
        <select className="input" value={filters.status} onChange={set('status')}>
          <option value="">All statuses</option>
          {['Pending', 'Verified', 'Rejected'].map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className="input" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={filters.area} onChange={set('area')}>
          <option value="">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      <ErrorNote message={error} />

      {!data ? <Spinner /> : data.providers.length === 0 ? <Empty title="No providers match these filters" /> : (
        <>
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  {['Provider', 'Service', 'Areas', 'Joined', 'Documents', 'Status', 'Decision'].map((h) => (
                    <th key={h} className="px-4 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.providers.map((p) => (
                  <tr key={p._id} className="border-b border-line align-top last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.user?.name}</p>
                      <p className="text-xs text-muted">{p.user?.email}</p>
                    </td>
                    <td className="px-4 py-3">{p.service?.name}<p className="text-xs text-muted">{p.experienceYears} yrs</p></td>
                    <td className="px-4 py-3 text-xs">{p.areasServed.join(', ')}</td>
                    <td className="px-4 py-3 text-xs text-muted">{dateOnly(p.createdAt)}</td>
                    <td className="px-4 py-3 text-xs">
                      {p.documents.length === 0 ? <span className="text-muted">None</span> : p.documents.map((d) => (
                        <a key={d._id} href={d.url} target="_blank" rel="noreferrer" className="mr-2 underline">{d.docType}</a>
                      ))}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.verificationStatus} />
                      {p.rejectionReason && <p className="mt-1 text-[11px] text-muted">{p.rejectionReason}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {p.verificationStatus !== 'Verified' && (
                          <Button loading={busy === p._id} disabled={!p.documents.length} onClick={() => decide(p, 'Verified')} title={p.documents.length ? '' : 'No documents uploaded'}>
                            Verify
                          </Button>
                        )}
                        {p.verificationStatus !== 'Rejected' && (
                          <Button variant="danger" disabled={busy === p._id} onClick={() => decide(p, 'Rejected')}>Reject</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}
