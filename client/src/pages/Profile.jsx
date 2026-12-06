/**
 * Profile page for every role: account details (editable name/phone/area),
 * plus role-specific info (wallet for customers, verification for providers).
 */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AREAS, homeFor } from '../utils/constants';
import { dateOnly, pkr } from '../utils/format';
import { Button, ErrorNote, Field, PageHeader, StatusBadge, VerifiedBadge } from '../components/ui';

export default function Profile() {
  const { user, providerProfile, refreshMe } = useAuth();
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { name: user.name, phone: user.phone || '', area: user.area || '' },
  });

  const onSubmit = async (form) => {
    setError('');
    setSaved(false);
    try {
      await api.patch('/auth/me', { ...form, phone: form.phone || undefined, area: form.area || undefined });
      await refreshMe();
      setSaved(true);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-5 py-14">
      <PageHeader eyebrow={`${user.role} profile`} title={user.name}>
        <Link to={homeFor(user.role)} className="rounded-full bg-ink px-5 py-2.5 text-xs text-white">Go to dashboard</Link>
      </PageHeader>

      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4 p-6">
          <p className="eyebrow">Account details</p>
          <Field label="Full name" error={errors.name}>
            <input className="input" {...register('name', { required: 'Name is required', minLength: { value: 2, message: 'Too short' } })} />
          </Field>
          <Field label="Email (cannot be changed)">
            <input className="input bg-paper text-muted" value={user.email} disabled />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone" error={errors.phone}>
              <input className="input" placeholder="0300-1234567" {...register('phone', { pattern: { value: /^03\d{2}-?\d{7}$/, message: 'Use 03XX-XXXXXXX' } })} />
            </Field>
            <Field label="Area">
              <select className="input" {...register('area')}>
                <option value="">Not set</option>
                {AREAS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
          </div>
          <ErrorNote message={error} />
          {saved && <p className="rounded-lg bg-ok/10 px-3 py-2 text-sm text-ok">Profile saved</p>}
          <Button type="submit" loading={isSubmitting}>Save changes</Button>
        </form>

        <aside className="space-y-4">
          <div className="rounded-xl bg-card p-5 text-sm">
            <p className="eyebrow mb-3">Account</p>
            <p>Role: <strong className="font-medium">{user.role}</strong></p>
            <p className="mt-1 text-muted">Member since {dateOnly(user.createdAt)}</p>
          </div>

          {user.role === 'Customer' && (
            <div className="rounded-xl bg-card p-5">
              <p className="eyebrow">Sahulat Wallet</p>
              <p className="display mt-2 text-3xl">{pkr(user.walletBalance)}</p>
              <Link to="/wallet" className="mt-3 inline-block text-xs underline">Open wallet</Link>
            </div>
          )}

          {user.role === 'Provider' && (
            <div className="rounded-xl bg-card p-5 text-sm">
              <p className="eyebrow mb-3">Verification</p>
              {providerProfile ? (
                <>
                  {providerProfile.verificationStatus === 'Verified' ? <VerifiedBadge /> : <StatusBadge status={providerProfile.verificationStatus} />}
                  <p className="mt-3">{providerProfile.service?.name}</p>
                  <p className="text-xs text-muted">{providerProfile.areasServed?.join(', ')}</p>
                </>
              ) : (
                <p className="text-muted">Not applied yet.</p>
              )}
              <Link to="/provider/apply" className="mt-3 inline-block text-xs underline">Manage verification</Link>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
