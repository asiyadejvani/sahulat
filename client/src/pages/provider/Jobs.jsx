/**
 * Provider job panel: new requests, active jobs, finished jobs.
 * New-job alerts arrive live (socket) and the list refreshes itself.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReveal } from '../../hooks/useReveal';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useSocketEvent } from '../../context/SocketContext';
import { PROVIDER_NEXT } from '../../utils/constants';
import { dateTime, pkr } from '../../utils/format';
import { Button, Empty, ErrorNote, PageHeader, Spinner, StatusBadge, VerifiedBadge } from '../../components/ui';

const TABS = {
  New: 'Requested',
  Active: 'Accepted,On the way,In Progress',
  Finished: 'Completed,Cancelled',
};

export default function Jobs() {
  const { providerProfile } = useAuth();
  const [tab, setTab] = useState('New');
  const [jobs, setJobs] = useState(null);
  const [counts, setCounts] = useState({});
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const scope = useRef(null);
  useReveal(scope, [tab, Boolean(jobs)]);

  const load = useCallback(async () => {
    const results = await Promise.all(
      Object.entries(TABS).map(([name, status]) => api.get('/bookings', { params: { status, limit: 50 } }).then(({ data }) => [name, data]))
    );
    const map = Object.fromEntries(results);
    setCounts(Object.fromEntries(results.map(([name, d]) => [name, d.total])));
    setJobs(map);
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useSocketEvent('booking:updated', load); // new job or status change -> refresh

  const advance = async (job, to) => {
    setBusyId(job._id);
    setError('');
    try {
      await api.patch(`/bookings/${job._id}/status`, { status: to });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  };

  const status = providerProfile?.verificationStatus;

  return (
    <div ref={scope} className="mx-auto max-w-7xl px-5 py-14">
      <PageHeader eyebrow="Provider" title="Job panel">
        <div className="flex items-center gap-2 text-sm">
          {status === 'Verified' ? <VerifiedBadge /> : <StatusBadge status={status || 'Not applied'} />}
          {status !== 'Verified' && <Link to="/provider/apply" className="text-xs underline">Complete verification</Link>}
        </div>
      </PageHeader>

      <div className="mb-6 flex gap-2">
        {Object.keys(TABS).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-2 text-xs ${tab === t ? 'bg-ink text-white' : 'bg-card'}`}>
            {t} {counts[t] !== undefined && <span className="ml-1 opacity-60">{counts[t]}</span>}
          </button>
        ))}
      </div>
      <ErrorNote message={error} />

      {!jobs ? (
        <Spinner />
      ) : jobs[tab].bookings.length === 0 ? (
        <Empty title={tab === 'New' ? 'No new requests right now' : 'Nothing here yet'}>New job alerts appear here instantly.</Empty>
      ) : (
        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs[tab].bookings.map((job) => {
            const next = PROVIDER_NEXT[job.status];
            return (
              <div key={job._id} className="reveal rounded-xl bg-card p-5 transition hover:-translate-y-0.5">
                <div className="flex items-start justify-between">
                  <Link to={`/bookings/${job._id}`} className="font-medium underline-offset-4 hover:underline">{job.trackingNumber}</Link>
                  <StatusBadge status={job.status} />
                </div>
                <p className="mt-2 text-lg font-light">{job.service?.name}</p>
                <p className="text-xs text-muted">{job.customer?.name} · {job.area}</p>
                <p className="mt-3 text-xs">{dateTime(job.scheduledFor)}</p>
                <div className="mt-1 flex justify-between text-xs">
                  <span>{pkr(job.price)}</span>
                  <StatusBadge status={job.paymentStatus} />
                </div>
                <div className="mt-4 flex gap-2">
                  {next && (
                    <Button loading={busyId === job._id} onClick={() => advance(job, next.to)}>{next.label}</Button>
                  )}
                  {job.status === 'Requested' && (
                    <Button variant="danger" disabled={busyId === job._id} onClick={() => advance(job, 'Cancelled')}>Decline</Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
