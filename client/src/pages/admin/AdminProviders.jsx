/**
 * Admin providers: status tabs + search/filters, view documents, Verify / Reject.
 * - Cards are colour-coded: Verified = green, Rejected = red, Pending = white.
 * - Verify and Reject open an animated confirmation modal (no browser popups).
 * - Rejecting needs a reason, which is sent to the provider as a notification.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../../api/client';
import { useSocket } from '../../context/SocketContext';
import { useReveal } from '../../hooks/useReveal';
import { AREAS, CATEGORIES } from '../../utils/constants';
import { dateOnly } from '../../utils/format';
import { Pager } from '../../components/BookingTable';
import Modal from '../../components/Modal';
import { Avatar, Button, Empty, ErrorNote, PageHeader, Spinner, StatusBadge } from '../../components/ui';

const TABS = ['', 'Pending', 'Verified', 'Rejected']; // '' = all
const QUICK_REASONS = ['CNIC photo is unclear', 'CNIC is expired', 'Name does not match the account', 'Certificate missing'];

const CARD_STYLE = {
  Verified: 'border-l-4 border-l-ok bg-ok/5 ring-1 ring-ok/25',
  Rejected: 'border-l-4 border-l-signal bg-signal/5 ring-1 ring-signal/20',
  Pending: 'border-l-4 border-l-ink bg-white ring-1 ring-line',
};

export default function AdminProviders() {
  const [params] = useSearchParams();
  const { pushToast } = useSocket();
  const [filters, setFilters] = useState({ search: '', status: params.get('status') || '', category: '', area: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [dialog, setDialog] = useState(null); // { profile, decision }
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const scope = useRef(null);
  useReveal(scope, [filters.status, Boolean(data)]);

  const load = useCallback(() => {
    const q = { page, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
    api.get('/admin/providers', { params: q }).then(({ data }) => setData(data)).catch((err) => setError(err.message));
  }, [filters, page]);

  useEffect(load, [load]);

  const set = (key) => (e) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: e.target.value }));
  };

  const openDialog = (profile, decision) => {
    setReason('');
    setError('');
    setDialog({ profile, decision });
  };

  const confirmDecision = async () => {
    const { profile, decision } = dialog;
    if (decision === 'Rejected' && !reason.trim()) return setError('Please write a reason for the provider');
    setSaving(true);
    setError('');
    try {
      await api.patch(`/admin/providers/${profile._id}/verify`, { decision, reason: reason.trim() || undefined });
      pushToast(
        decision === 'Verified' ? 'Provider verified ✓' : 'Provider rejected',
        `${profile.user?.name} has been notified.`
      );
      setDialog(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const closeDialog = useCallback(() => setDialog(null), []);

  return (
    <div ref={scope} className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Admin" title="Providers" />
      <p className="-mt-4 mb-6 text-sm text-muted">
        Open the CNIC, then press <strong className="font-medium text-ink">✓ Verify</strong> or{' '}
        <strong className="font-medium text-ink">Reject</strong>. Verify unlocks once documents are uploaded.
      </p>

      {/* Status tabs */}
      <div className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t || 'all'}
            onClick={() => { setPage(1); setFilters((f) => ({ ...f, status: t })); }}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs transition ${filters.status === t ? 'bg-ink text-white' : 'bg-card hover:bg-[#e3e1dc]'}`}
          >
            {t && <span className={`h-2 w-2 rounded-full ${t === 'Verified' ? 'bg-ok' : t === 'Rejected' ? 'bg-signal' : 'bg-muted'}`} />}
            {t || 'All'}
          </button>
        ))}
      </div>

      <div className="mb-6 grid gap-3 rounded-xl bg-card p-4 sm:grid-cols-3">
        <input className="input" placeholder="Search name or email" value={filters.search} onChange={set('search')} />
        <select className="input" value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" value={filters.area} onChange={set('area')}>
          <option value="">All areas</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
      </div>
      {!dialog && <ErrorNote message={error} />}

      {!data ? <Spinner /> : data.providers.length === 0 ? <Empty title="No providers match these filters" /> : (
        <>
          <div className="mt-4 space-y-3">
            {data.providers.map((p) => (
              <div key={p._id} className={`reveal flex flex-col gap-4 rounded-xl p-5 transition hover:shadow-md lg:flex-row lg:items-center ${CARD_STYLE[p.verificationStatus]}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar user={p.user} size={44} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-medium">
                      {p.user?.name}
                      {p.verificationStatus === 'Verified' && <span className="text-ok" title="Verified">✓</span>}
                    </p>
                    <p className="truncate text-xs text-muted">{p.user?.email}</p>
                  </div>
                </div>

                <div className="text-sm lg:w-44">
                  <p>{p.service?.name}</p>
                  <p className="text-xs text-muted">{p.experienceYears} yrs · joined {dateOnly(p.createdAt)}</p>
                </div>

                <p className="text-xs text-muted lg:w-52">{p.areasServed.join(', ')}</p>

                <div className="text-xs lg:w-32">
                  {p.documents.length === 0 ? (
                    <span className="text-muted">No documents yet</span>
                  ) : (
                    p.documents.map((d) => (
                      <a key={d._id} href={d.url} target="_blank" rel="noreferrer" className="mr-2 font-medium underline">
                        View {d.docType}
                      </a>
                    ))
                  )}
                </div>

                <div className="lg:w-36">
                  <StatusBadge status={p.verificationStatus} />
                  {p.rejectionReason && <p className="mt-1 text-[11px] text-signal">“{p.rejectionReason}”</p>}
                </div>

                <div className="flex gap-2 lg:w-52 lg:justify-end">
                  {p.verificationStatus !== 'Verified' && (
                    <Button disabled={!p.documents.length} onClick={() => openDialog(p, 'Verified')} title={p.documents.length ? '' : 'No documents uploaded yet'}>
                      ✓ Verify
                    </Button>
                  )}
                  {p.verificationStatus !== 'Rejected' && (
                    <Button variant="danger" onClick={() => openDialog(p, 'Rejected')}>Reject</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Pager page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}

      {/* Animated confirmation modal */}
      <Modal
        open={Boolean(dialog)}
        onClose={closeDialog}
        tone={dialog?.decision === 'Verified' ? 'success' : 'danger'}
        title={dialog?.decision === 'Verified' ? 'Verify this provider?' : 'Reject this application?'}
      >
        {dialog && (
          <>
            <div className="flex items-center gap-3 rounded-xl bg-card p-3">
              <Avatar user={dialog.profile.user} size={40} />
              <div className="text-sm">
                <p className="font-medium">{dialog.profile.user?.name}</p>
                <p className="text-xs text-muted">{dialog.profile.service?.name} · {dialog.profile.areasServed.join(', ')}</p>
              </div>
            </div>

            {dialog.decision === 'Verified' ? (
              <p className="mt-4 text-sm text-muted">
                Customers will see the <span className="font-medium text-ok">Verified</span> badge and can book this provider. The provider gets a notification.
              </p>
            ) : (
              <>
                <label className="field-label mt-4">Reason (sent to the provider)</label>
                <textarea autoFocus className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CNIC photo is unclear" />
                <div className="mt-2 flex flex-wrap gap-2">
                  {QUICK_REASONS.map((r) => (
                    <button key={r} type="button" onClick={() => setReason(r)} className="rounded-full bg-card px-3 py-1 text-[11px] hover:bg-[#e3e1dc]">
                      {r}
                    </button>
                  ))}
                </div>
              </>
            )}

            {error && <p className="mt-3 rounded-lg bg-signal/10 px-3 py-2 text-xs text-signal">{error}</p>}

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={closeDialog}>Cancel</Button>
              {dialog.decision === 'Verified' ? (
                <Button loading={saving} onClick={confirmDecision} className="!bg-ok !text-white">✓ Yes, verify</Button>
              ) : (
                <Button loading={saving} onClick={confirmDecision} className="!bg-signal !text-white">Reject application</Button>
              )}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
