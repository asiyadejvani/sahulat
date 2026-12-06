/**
 * Providers for one service, filtered by area, plus the booking form.
 * Only verified providers can be booked (also enforced by the server).
 */
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AREAS, TIME_SLOTS } from '../../utils/constants';
import ServiceArt from '../../components/ServiceArt';
import { pkr, tomorrow } from '../../utils/format';
import { Avatar, Button, Empty, ErrorNote, Field, PageHeader, Spinner, VerifiedBadge } from '../../components/ui';

export default function ServiceProviders() {
  const { id } = useParams();
  const { user, refreshMe } = useAuth();
  const navigate = useNavigate();
  const [area, setArea] = useState(user?.area || '');
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null); // provider profile chosen for booking
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api.get(`/services/${id}/providers`, { params: area ? { area } : {} }).then(({ data }) => setData(data));
  }, [id, area]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm();

  const openBooking = (profile) => {
    if (!user) return navigate('/login', { state: { from: `/services/${id}` } });
    setError('');
    setSelected(profile);
    reset({
      area: profile.areasServed.includes(user.area) ? user.area : profile.areasServed[0],
      date: tomorrow(),
      timeSlot: '11:00',
      price: data.service.minPrice,
      address: '',
      notes: '',
    });
  };

  const onBook = async (form) => {
    setError('');
    try {
      const { data: res } = await api.post('/bookings', {
        ...form,
        price: Number(form.price),
        serviceId: id,
        providerId: selected.user._id,
      });
      await refreshMe();
      navigate(`/bookings/${res.booking._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  if (!data) return <Spinner />;
  const { service, providers } = data;

  return (
    <div className="mx-auto max-w-7xl px-5 py-14">
      <Link to="/services" className="text-xs text-muted">← All services</Link>
      <ServiceArt service={service} className="mb-8 mt-4 h-44" />
      <PageHeader eyebrow={service.category} title={service.name}>
        <div className="w-56">
          <Field label="Your area">
            <select className="input" value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">All areas</option>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </select>
          </Field>
        </div>
      </PageHeader>
      <p className="-mt-4 mb-8 text-sm text-muted">
        Price range {pkr(service.minPrice)} – {pkr(service.maxPrice)}. The provider confirms the final quote before starting.
      </p>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Provider list */}
        <div className="grid gap-4 sm:grid-cols-2">
          {providers.length === 0 && <Empty title="No providers in this area yet">Try another area.</Empty>}
          {providers.map((p) => (
            <div key={p._id} className={`rounded-xl bg-card p-5 ${selected?._id === p._id ? 'ring-2 ring-ink' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <Avatar user={p.user} size={40} />
                  <div>
                  <p className="font-medium">{p.user?.name}</p>
                  <p className="text-xs text-muted">{p.experienceYears} yrs experience · ★ {p.ratingAvg?.toFixed(1)}</p>
                  </div>
                </div>
                {p.isVerified ? <VerifiedBadge /> : <span className="text-[11px] text-muted">Verification pending</span>}
              </div>
              <p className="mt-3 text-xs text-muted">Serves: {p.areasServed.join(', ')}</p>
              <Button
                className="mt-5"
                variant={p.isVerified ? 'dark' : 'outline'}
                disabled={!p.isVerified || (user && user.role !== 'Customer')}
                onClick={() => openBooking(p)}
              >
                {p.isVerified ? 'Book now' : 'Not bookable yet'}
              </Button>
            </div>
          ))}
        </div>

        {/* Booking form */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          {!selected ? (
            <div className="rounded-xl border border-dashed border-line p-6 text-sm text-muted">
              Choose a verified provider to start your booking.
            </div>
          ) : (
            <form onSubmit={handleSubmit(onBook)} className="card space-y-4 p-6">
              <div>
                <p className="eyebrow">Booking with</p>
                <p className="text-lg font-light">{selected.user?.name}</p>
              </div>
              <Field label="Area">
                <select className="input" {...register('area', { required: true })}>
                  {selected.areasServed.map((a) => <option key={a}>{a}</option>)}
                </select>
              </Field>
              <Field label="Address" error={errors.address}>
                <input className="input" placeholder="House 12, Street 4, Phase 6" {...register('address', { required: 'Address is required' })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date" error={errors.date}>
                  <input className="input" type="date" min={tomorrow()} {...register('date', { required: 'Pick a date' })} />
                </Field>
                <Field label="Time slot">
                  <select className="input" {...register('timeSlot')}>
                    {TIME_SLOTS.map((t) => <option key={t}>{t}</option>)}
                  </select>
                </Field>
              </div>
              <Field label={`Offered price (PKR ${service.minPrice}–${service.maxPrice})`} error={errors.price}>
                <input
                  className="input"
                  type="number"
                  {...register('price', {
                    required: 'Price is required',
                    min: { value: service.minPrice, message: `Minimum ${service.minPrice}` },
                    max: { value: service.maxPrice, message: `Maximum ${service.maxPrice}` },
                  })}
                />
              </Field>
              <Field label="Notes (optional)">
                <textarea className="input" rows={2} placeholder="e.g. AC not cooling" {...register('notes')} />
              </Field>
              <ErrorNote message={error} />
              <Button type="submit" loading={isSubmitting} className="w-full py-3">
                Confirm booking
              </Button>
            </form>
          )}
        </aside>
      </div>
    </div>
  );
}
