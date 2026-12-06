/** Login page (React Hook Form) with demo-account shortcuts and a public track box. */
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { homeFor } from '../../utils/constants';
import { Button, ErrorNote, Field } from '../../components/ui';
import AuthShell from '../../components/AuthShell';
import TrackBox from '../../components/TrackBox';

// Demo logins (synthetic Sahulat Data Pack users created by `npm run seed`).
// One click fills the form and logs in, so evaluators need no passwords.
const DATA_PACK_PASSWORD = 'Sahulat@123';
const DEMO_GROUPS = {
  Admin: [{ name: 'Sahulat Admin', note: 'Admin dashboard', email: 'admin@sahulat.pk', password: 'Admin@123' }],
  Customer: [
    { name: 'Ayesha Khan', note: 'DHA · wallet PKR 20,000', email: 'customer@sahulat.pk', password: 'Customer@123' },
    { name: 'Tariq Siddiqui', note: 'DHA', email: 'tariq.siddiqui18@example.pk' },
    { name: 'Kiran Shah', note: 'DHA', email: 'kiran.shah22@example.pk' },
    { name: 'Maryam Farooqui', note: 'PECHS', email: 'maryam.farooqui21@example.pk' },
    { name: 'Yasir Mirza', note: 'Gulshan-e-Iqbal', email: 'yasir.mirza2@example.pk' },
  ],
  Provider: [
    { name: 'Bilal Ahmed', note: 'AC Repair · DHA, Clifton', email: 'provider@sahulat.pk', password: 'Provider@123' },
    { name: 'Kiran Zaidi', note: 'AC Repair · DHA', email: 'kiran.zaidi.p0149@sahulat.pk' },
    { name: 'Usman Farooqui', note: 'AC Repair', email: 'usman.farooqui.p0033@sahulat.pk' },
    { name: 'Usman Malik', note: 'Electricity Bill · DHA', email: 'usman.malik.p0127@sahulat.pk' },
    { name: 'Kiran Ansari', note: 'GP doctor · DHA, PECHS', email: 'kiran.ansari.p0035@sahulat.pk' },
    { name: 'Asad Baig', note: 'GP doctor', email: 'asad.baig.p0161@sahulat.pk' },
    { name: 'Komal Farooqui', note: 'Internet Bill · DHA', email: 'komal.farooqui.p0047@sahulat.pk' },
    { name: 'Rabia Raza', note: 'Quran Tutor', email: 'rabia.raza.p0025@sahulat.pk' },
    { name: 'Hina Raza', note: 'Plumber (applies for verification)', email: 'pending.provider@sahulat.pk', password: 'Provider@123' },
  ],
};

// Flat list for the email box suggestions
const ALL_DEMO = Object.entries(DEMO_GROUPS).flatMap(([role, list]) => list.map((a) => ({ ...a, role })));

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [demoTab, setDemoTab] = useState('Customer');
  const [busyEmail, setBusyEmail] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm();

  /** One-click demo login: fills the form (visible) and logs in. */
  const quickLogin = async (acc) => {
    const password = acc.password || DATA_PACK_PASSWORD;
    setValue('email', acc.email);
    setValue('password', password);
    setBusyEmail(acc.email);
    await onSubmit({ email: acc.email, password });
    setBusyEmail('');
  };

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
          {/* Searchable demo list: typing shows matching accounts; picking one also fills the password */}
          <input
            className="input"
            type="email"
            list="demo-accounts"
            autoComplete="off"
            placeholder="you@example.pk  (type a name, e.g. kiran)"
            {...register('email', {
              required: 'Email is required',
              onChange: (e) => {
                const acc = ALL_DEMO.find((a) => a.email === e.target.value);
                if (acc) setValue('password', acc.password || DATA_PACK_PASSWORD);
              },
            })}
          />
          <datalist id="demo-accounts">
            {ALL_DEMO.map((a) => (
              <option key={a.email} value={a.email}>{`${a.name} · ${a.role} · ${a.note}`}</option>
            ))}
          </datalist>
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

      {/* One-click demo accounts */}
      <div className="mt-8 rounded-xl bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="eyebrow">Demo accounts · one click</p>
          <span className="text-[10px] text-muted">Data Pack password: {DATA_PACK_PASSWORD}</span>
        </div>
        <div className="mb-3 grid grid-cols-3 rounded-full bg-white p-1">
          {Object.keys(DEMO_GROUPS).map((g) => (
            <button key={g} type="button" onClick={() => setDemoTab(g)} className={`rounded-full py-1.5 text-[11px] font-medium ${demoTab === g ? 'bg-ink text-white' : 'text-muted'}`}>
              {g}
            </button>
          ))}
        </div>
        <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {DEMO_GROUPS[demoTab].map((acc) => (
            <li key={acc.email}>
              <button
                type="button"
                onClick={() => quickLogin(acc)}
                disabled={Boolean(busyEmail)}
                className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left transition hover:ring-1 hover:ring-ink disabled:opacity-60"
              >
                <span>
                  <span className="block text-xs font-medium">{acc.name}</span>
                  <span className="block text-[10px] text-muted">{acc.note}</span>
                </span>
                <span className="text-[11px] font-medium">{busyEmail === acc.email ? 'Logging in…' : 'Log in →'}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6">
        <p className="eyebrow mb-2">Track without login</p>
        <TrackBox />
      </div>
    </AuthShell>
  );
}
