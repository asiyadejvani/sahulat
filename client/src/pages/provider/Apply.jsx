/**
 * Provider verification form: service, areas, experience, CNIC + certificate upload.
 * Sent as multipart/form-data -> Multer on the server -> Cloudinary.
 */
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AREAS } from '../../utils/constants';
import { dateTime } from '../../utils/format';
import { Button, ErrorNote, Field, PageHeader, Spinner, StatusBadge, VerifiedBadge } from '../../components/ui';

export default function Apply() {
  const { refreshMe } = useAuth();
  const [services, setServices] = useState([]);
  const [profile, setProfile] = useState(undefined); // undefined = loading, null = none
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ defaultValues: { areasServed: [] } });

  useEffect(() => {
    Promise.all([api.get('/services'), api.get('/providers/me')]).then(([s, p]) => {
      setServices(s.data.services);
      setProfile(p.data.profile);
      if (p.data.profile) {
        reset({
          serviceId: p.data.profile.service?._id,
          areasServed: p.data.profile.areasServed,
          experienceYears: p.data.profile.experienceYears,
          bio: p.data.profile.bio,
        });
      }
    });
  }, [reset]);

  const onSubmit = async (form) => {
    setError('');
    setSaved(false);
    const body = new FormData();
    body.append('serviceId', form.serviceId);
    body.append('areasServed', JSON.stringify(form.areasServed));
    body.append('experienceYears', form.experienceYears || 0);
    body.append('bio', form.bio || '');
    if (form.cnic?.[0]) body.append('cnic', form.cnic[0]);
    if (form.certificate?.[0]) body.append('certificate', form.certificate[0]);
    try {
      const { data } = await api.post('/providers/apply', body); // axios sets the multipart header
      setProfile(data.profile);
      setSaved(true);
      await refreshMe();
    } catch (err) {
      setError(err.message);
    }
  };

  if (profile === undefined) return <Spinner />;
  const hasCnic = profile?.documents?.some((d) => d.docType === 'CNIC');

  return (
    <div className="mx-auto max-w-5xl px-5 py-14">
      <PageHeader eyebrow="Provider onboarding" title="Get verified">
        {profile && (profile.verificationStatus === 'Verified' ? <VerifiedBadge /> : <StatusBadge status={profile.verificationStatus} />)}
      </PageHeader>

      {profile?.verificationStatus === 'Rejected' && (
        <p className="mb-6 rounded-lg bg-signal/10 px-4 py-3 text-sm text-signal">
          Rejected: {profile.rejectionReason}. Upload new documents and submit again.
        </p>
      )}
      {profile?.verificationStatus === 'Pending' && hasCnic && (
        <p className="mb-6 rounded-lg bg-card px-4 py-3 text-sm">Your documents are with our admins. You will get a notification when they decide.</p>
      )}

      <div className="grid gap-8 md:grid-cols-[1fr_300px]">
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-5 p-6">
          <Field label="Service you offer" error={errors.serviceId}>
            <select className="input" {...register('serviceId', { required: 'Choose a service' })}>
              <option value="">Select…</option>
              {services.map((s) => <option key={s._id} value={s._id}>{s.category} – {s.name}</option>)}
            </select>
          </Field>

          <div>
            <span className="field-label">Areas you serve</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {AREAS.map((a) => (
                <label key={a} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs">
                  <input type="checkbox" value={a} {...register('areasServed', { validate: (v) => v.length > 0 || 'Pick at least one area' })} />
                  {a}
                </label>
              ))}
            </div>
            {errors.areasServed && <span className="mt-1 block text-xs text-signal">{errors.areasServed.message}</span>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Years of experience">
              <input className="input" type="number" min={0} max={60} {...register('experienceYears')} />
            </Field>
          </div>
          <Field label="Short bio">
            <textarea className="input" rows={3} placeholder="What you do best" {...register('bio')} />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`CNIC (image or PDF)${hasCnic ? ' – optional, replaces current' : ''}`} error={errors.cnic}>
              <input className="input" type="file" accept="image/*,application/pdf" {...register('cnic', { validate: (f) => hasCnic || f?.length > 0 || 'CNIC is required' })} />
            </Field>
            <Field label="Certificate (optional)">
              <input className="input" type="file" accept="image/*,application/pdf" {...register('certificate')} />
            </Field>
          </div>
          <p className="text-[11px] text-muted">JPG, PNG, WEBP or PDF · max 5 MB each.</p>

          <ErrorNote message={error} />
          {saved && <p className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">Submitted. Status: {profile.verificationStatus}</p>}
          <Button type="submit" loading={isSubmitting}>Submit for verification</Button>
        </form>

        <aside className="rounded-xl bg-card p-5">
          <p className="eyebrow mb-3">Uploaded documents</p>
          {!profile?.documents?.length && <p className="text-sm text-muted">None yet.</p>}
          <ul className="space-y-3">
            {profile?.documents?.map((d) => (
              <li key={d._id} className="text-sm">
                <a href={d.url} target="_blank" rel="noreferrer" className="underline">{d.docType}</a>
                <p className="text-[11px] text-muted">{d.originalName} · {dateTime(d.uploadedAt)}</p>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
