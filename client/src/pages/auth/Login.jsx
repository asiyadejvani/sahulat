/** Login page (React Hook Form) with demo-account shortcuts and a public track box. */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { homeFor } from '../../utils/constants';
import { Button, ErrorNote, Field } from '../../components/ui';
import AuthShell from '../../components/AuthShell';
import TrackBox from '../../components/TrackBox';

// Seeded demo accounts (see server/src/seed/seed.js and README)
const DEMO = [
  ['Customer', 'customer@sahulat.pk', 'Customer@123'],
  ['Provider', 'provider@sahulat.pk', 'Provider@123'],
  ['Admin', 'admin@sahulat.pk', 'Admin@123'],
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async ({ email, password }) => {
    setError('');
    try {
      const user = await login(email, password);
      navigate(location.state?.from || homeFor(user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AuthShell
      title="Log in to Sahulat"
      subtitle="One app for trusted household & health services"
      panelTitle="Verified home & health specialists across Karachi."
      panelText="Live job tracking, verified badges and idempotent Sahulat Wallet receipts."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Field label="Email address" error={errors.email}>
          <input className="input" type="email" placeholder="you@example.pk" {...register('email', { required: 'Email is required' })} />
        </Field>
        <Field label="Password" error={errors.password}>
          <input className="input" type="password" placeholder="Your password" {...register('password', { required: 'Password is required' })} />
        </Field>
        <ErrorNote message={error} />
        <Button type="submit" loading={isSubmitting} className="w-full py-3">
          Log in
        </Button>
      </form>

      <p className="mt-4 text-center text-xs text-muted">
        Don't have an account? <Link to="/signup" className="text-ink underline">Create one</Link>
      </p>

      <div className="mt-8 rounded-xl bg-card p-4">
        <p className="eyebrow mb-2">Demo accounts</p>
        <div className="flex flex-wrap gap-2">
          {DEMO.map(([role, email, password]) => (
            <button
              key={role}
              type="button"
              onClick={() => {
                setValue('email', email);
                setValue('password', password);
              }}
              className="rounded-full border border-line bg-white px-3 py-1 text-[11px]"
            >
              {role}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <p className="eyebrow mb-2">Track without login</p>
        <TrackBox />
      </div>
    </AuthShell>
  );
}
