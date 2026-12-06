/**
 * Sign-up with role tabs (Customer / Provider / Admin).
 * Admin shows an invite-code field; the SERVER checks the code.
 */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AREAS, homeFor } from '../../utils/constants';
import { Button, ErrorNote, Field } from '../../components/ui';
import AuthShell from '../../components/AuthShell';

const ROLES = ['Customer', 'Provider', 'Admin'];

export default function Signup() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState('Customer');
  const [error, setError] = useState('');
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ defaultValues: { area: 'DHA' } });

  const onSubmit = async (form) => {
    setError('');
    try {
      const user = await registerUser({ ...form, role });
      // New providers go straight to the verification form
      navigate(user.role === 'Provider' ? '/provider/apply' : homeFor(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthShell
      title="Create account"
      subtitle="Choose your role to book services, offer skills, or manage operations."
      panelTitle="Built for households & verified tradespeople."
      panelText="Customers get a starter Sahulat Wallet balance; providers upload verification documents and manage jobs live."
    >
      {/* Role tabs */}
      <div className="mb-6 grid grid-cols-3 rounded-full bg-card p-1">
        {ROLES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRole(r)}
            className={`rounded-full py-2 text-xs font-medium transition ${role === r ? 'bg-white shadow-sm' : 'text-muted'}`}
          >
            {r}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Full name" error={errors.name}>
          <input className="input" placeholder="Zainab Raza" {...register('name', { required: 'Name is required', minLength: { value: 2, message: 'Too short' } })} />
        </Field>
        <Field label="Email address" error={errors.email}>
          <input className="input" type="email" placeholder="zainab@example.pk" {...register('email', { required: 'Email is required' })} />
        </Field>
        {role !== 'Admin' && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Phone" error={errors.phone}>
              <input
                className="input"
                placeholder="0300-1234567"
                {...register('phone', { pattern: { value: /^03\d{2}-?\d{7}$/, message: 'Use 03XX-XXXXXXX' } })}
              />
            </Field>
            <Field label="Area (Karachi)">
              <select className="input" {...register('area')}>
                {AREAS.map((a) => <option key={a}>{a}</option>)}
              </select>
            </Field>
          </div>
        )}
        <Field label="Password" error={errors.password}>
          <input
            className="input"
            type="password"
            placeholder="Minimum 6 characters"
            {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Minimum 6 characters' } })}
          />
        </Field>
        {role === 'Admin' && (
          <Field label="Admin invite code" error={errors.inviteCode}>
            <input className="input" placeholder="Provided by Sahulat" {...register('inviteCode', { required: 'Invite code is required' })} />
          </Field>
        )}
        <ErrorNote message={error} />
        <Button type="submit" loading={isSubmitting} className="w-full py-3">
          Create {role.toLowerCase()} account
        </Button>
      </form>
      <p className="mt-4 text-center text-xs text-muted">
        Already have an account? <Link to="/login" className="text-ink underline">Log in</Link>
      </p>
    </AuthShell>
  );
}
