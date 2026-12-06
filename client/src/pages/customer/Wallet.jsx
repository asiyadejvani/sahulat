/** Sahulat Wallet: balance, simulated top-up, transaction history. */
import { useCallback, useEffect, useState } from 'react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { dateTime, pkr } from '../../utils/format';
import { Button, ErrorNote, PageHeader, Spinner } from '../../components/ui';

export default function Wallet() {
  const { refreshMe } = useAuth();
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState(5000);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () => api.get('/wallet').then(({ data }) => setData(data)).catch((err) => setError(err.message)),
    []
  );
  useEffect(() => {
    load();
  }, [load]);

  const topUp = async () => {
    setBusy(true);
    setError('');
    try {
      // A fresh key per click: a network retry of THIS click will not top up twice
      await api.post('/wallet/topup', { amount: Number(amount) }, { headers: { 'Idempotency-Key': crypto.randomUUID() } });
      await Promise.all([load(), refreshMe()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data) return error ? <div className="mx-auto max-w-xl px-5 py-16"><ErrorNote message={error} /></div> : <Spinner />;

  return (
    <div className="mx-auto max-w-5xl px-5 py-14">
      <PageHeader eyebrow="Sahulat Wallet" title={pkr(data.balance)} />
      <div className="grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="card overflow-hidden">
          <p className="eyebrow border-b border-line px-5 py-4">Recent transactions</p>
          <ul>
            {data.transactions.length === 0 && <li className="px-5 py-8 text-center text-sm text-muted">No transactions yet</li>}
            {data.transactions.map((t) => (
              <li key={t._id} className="flex items-center justify-between border-b border-line px-5 py-3 text-sm last:border-0">
                <div>
                  <p>{t.description}</p>
                  <p className="text-xs text-muted">{dateTime(t.createdAt)}{t.receiptNumber && ` · ${t.receiptNumber}`}</p>
                </div>
                <span className={t.type === 'Payment' ? 'text-ink' : 'text-ok'}>
                  {t.type === 'Payment' ? '−' : '+'} {pkr(t.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl bg-card p-5">
          <p className="eyebrow">Top up (simulated)</p>
          <input className="input mt-3" type="number" min={100} max={50000} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <div className="mt-2 flex gap-2">
            {[1000, 5000, 10000].map((v) => (
              <button key={v} onClick={() => setAmount(v)} className="rounded-full bg-white px-3 py-1 text-[11px]">{v.toLocaleString()}</button>
            ))}
          </div>
          <ErrorNote message={error} />
          <Button className="mt-4 w-full" loading={busy} onClick={topUp}>Add money</Button>
          <p className="mt-3 text-[11px] text-muted">Demo money only. No real payment is made.</p>
        </div>
      </div>
    </div>
  );
}
