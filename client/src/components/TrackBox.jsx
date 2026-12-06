/** Small "enter tracking number" form that opens the public tracking page. */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export default function TrackBox({ dark = false }) {
  const [value, setValue] = useState('');
  const navigate = useNavigate();

  const submit = (e) => {
    e.preventDefault();
    if (value.trim()) navigate(`/track/${value.trim().toUpperCase()}`);
  };

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="SH-2026-0001"
        className={`input ${dark ? 'border-white/20 bg-white/10 text-white placeholder:text-white/40' : ''}`}
      />
      <button className={`rounded-full px-5 text-xs font-medium ${dark ? 'bg-white text-ink' : 'bg-ink text-white'}`}>Track</button>
    </form>
  );
}
