/**
 * Sahulat Assistant - a small rule-based help chat (no external AI, no API key).
 * - Answers come from the Sahulat Data Pack "policies FAQ" (refunds, cancellation,
 *   pricing, payments, safety, support hours) plus how-to answers for the app.
 * - If the message contains a tracking number (SH-2026-0001) it calls the public
 *   tracking API and replies with the live status.
 * Matching is keyword based: simple, predictable and easy to explain.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import api from '../api/client';

// Each topic: keywords to look for, and the answer (from sahulat_policies_faq.md)
const TOPICS = [
  {
    keys: ['refund', 'money back', 'paisay wapas', 'paise wapas', 'wapis'],
    answer:
      'Refunds: full refund if the provider does not arrive within 60 minutes of the slot. Up to 50% if work is left incomplete (support reviews within 48 hours). Completed and rated bookings are not refundable after 7 days. Wallet refunds arrive in 3–5 working days (card: 7 days). If you cancel a wallet-paid booking in the app, the refund goes back to your Sahulat Wallet automatically.',
  },
  {
    keys: ['cancel', 'reschedule', 'cancellation', 'fee'],
    answer:
      'Cancellation: free up to 2 hours before your slot. Later than that, Home Services carry a PKR 200 fee (none for Health or Education). Open My bookings → your booking → "Cancel booking" (allowed until the provider is on the way).',
  },
  {
    keys: ['price', 'cost', 'charge', 'quote', 'kitne', 'rate'],
    answer:
      'Pricing: each service shows a price range. The provider confirms the final quote before starting, and charging above the confirmed quote is not allowed. Please report it if it happens.',
  },
  {
    keys: ['pay', 'payment', 'wallet', 'jazzcash', 'easypaisa', 'raast', 'card'],
    answer:
      'Payments: Raast, JazzCash, Easypaisa, debit/credit card, Sahulat Wallet and cash on service are accepted. In this app you pay from your Sahulat Wallet with "Pay now". A retry can never charge you twice. If money was deducted but the payment failed, it is reversed within 24 hours.',
  },
  {
    keys: ['verified', 'safe', 'safety', 'female', 'trust', 'badge'],
    answer:
      'Safety: every provider with the Verified badge passed an ID (CNIC) check by our admins. You can ask for a female provider for home visits where available.',
  },
  {
    keys: ['support', 'human', 'contact', 'help', 'hours', 'complaint'],
    answer:
      'Support: this assistant is available 24/7. Human support is available 9am–9pm, and urgent safety issues are escalated immediately.',
  },
  {
    keys: ['book', 'how to', 'order', 'appointment', 'kaise'],
    answer:
      'To book: go to "Book a service" → choose a service → pick your area → press "Book now" on a Verified provider → choose a date, time slot and address → Confirm. You can follow every step live on the booking page.',
  },
  {
    keys: ['service', 'ac', 'plumber', 'electrician', 'doctor', 'tutor', 'clean'],
    answer:
      'We offer Home Services (AC repair, electrician, plumber, deep cleaning, carpenter, pest control), Health (GP, lab tests at home, physio, dental), Bills & Top-ups, and Education (Math, Quran and coding tutors). Open "Book a service" to see verified providers.',
  },
  {
    keys: ['provider', 'join', 'work', 'register as'],
    answer:
      'To become a provider: sign up with the "Provider" tab, then upload your CNIC (and certificate) on the Verification page. An admin reviews it, and once verified, customers can book you.',
  },
  {
    keys: ['hello', 'hi', 'salam', 'assalam', 'aoa', 'hey'],
    answer: 'Wa alaikum salam! 👋 How can I help you today? You can ask about booking, payments, refunds, cancellation, or send a tracking number like SH-2026-0001.',
  },
];

const QUICK = ['How do I book?', 'Refund policy', 'Cancellation fee', 'Payment methods', 'Track SH-2026-0001'];
const TRACK_RE = /SH-\d{4}-\d{4,}/i;

/** Pick the topic with the most keyword hits; null if nothing matched. */
function findAnswer(text) {
  const t = text.toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const topic of TOPICS) {
    const score = topic.keys.filter((k) => t.includes(k)).length;
    if (score > bestScore) {
      best = topic;
      bestScore = score;
    }
  }
  return best?.answer || null;
}

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState([
    { from: 'bot', text: 'Hi! I am the Sahulat Assistant. Ask me about booking, payments, refunds or cancellation, or send your tracking number.' },
  ]);
  const panel = useRef(null);
  const listEnd = useRef(null);

  // Pop-in animation when the panel opens
  useEffect(() => {
    if (open && panel.current) {
      gsap.fromTo(panel.current, { opacity: 0, y: 20, scale: 0.95 }, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.7)' });
    }
  }, [open]);

  // Keep the newest message in view
  useEffect(() => {
    listEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing]);

  const reply = async (text) => {
    const tracking = text.match(TRACK_RE)?.[0];
    if (tracking) {
      try {
        const { data } = await api.get(`/bookings/track/${tracking.toUpperCase()}`);
        const b = data.booking;
        return { text: `📦 ${b.trackingNumber} (${b.service?.name}, ${b.area}) is currently: **${b.status}**.`, link: `/track/${b.trackingNumber}` };
      } catch {
        return { text: `I could not find a booking with the number ${tracking.toUpperCase()}. Please check it and try again.` };
      }
    }
    return {
      text:
        findAnswer(text) ||
        "Sorry, I didn't get that. Try asking about booking, payments, refunds, cancellation or safety, or send a tracking number like SH-2026-0001. Human support is available 9am–9pm.",
    };
  };

  const send = async (text) => {
    const msg = text.trim();
    if (!msg) return;
    setInput('');
    setMessages((m) => [...m, { from: 'user', text: msg }]);
    setTyping(true);
    const [answer] = await Promise.all([reply(msg), new Promise((r) => setTimeout(r, 600))]); // short "typing" pause
    setTyping(false);
    setMessages((m) => [...m, { from: 'bot', ...answer }]);
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {open && (
        <div ref={panel} className="mb-3 flex h-[460px] w-[340px] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5">
          {/* Header */}
          <div className="flex items-center gap-3 bg-gradient-to-br from-[#1e2a2e] to-[#4a5558] px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-lg">🤖</span>
            <div className="flex-1">
              <p className="text-sm font-medium">Sahulat Assistant</p>
              <p className="flex items-center gap-1.5 text-[11px] text-white/70">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7fe0a8]" /> Online · answers from our help centre
              </p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="text-xl leading-none text-white/70 hover:text-white">×</button>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto bg-paper px-4 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`loader-fade max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${m.from === 'user' ? 'rounded-br-sm bg-ink text-white' : 'rounded-bl-sm bg-white ring-1 ring-line'}`}>
                  {m.text.split('**').map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part))}
                  {m.link && (
                    <Link to={m.link} onClick={() => setOpen(false)} className="mt-1 block text-xs underline">Open tracking page →</Link>
                  )}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex gap-1 rounded-2xl bg-white px-3 py-3 ring-1 ring-line" style={{ width: 56 }}>
                {[0, 1, 2].map((d) => (
                  <span key={d} className="loader-letter h-1.5 w-1.5 rounded-full bg-muted" style={{ animationDelay: `${d * 0.15}s` }} />
                ))}
              </div>
            )}
            <div ref={listEnd} />
          </div>

          {/* Quick questions */}
          <div className="flex gap-2 overflow-x-auto border-t border-line px-3 py-2">
            {QUICK.map((q) => (
              <button key={q} onClick={() => send(q)} className="shrink-0 rounded-full bg-card px-3 py-1 text-[11px] hover:bg-[#e3e1dc]">{q}</button>
            ))}
          </div>

          {/* Input */}
          <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2 border-t border-line p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type your question…" className="input py-2" />
            <button className="rounded-full bg-ink px-4 text-xs font-medium text-white">Send</button>
          </form>
        </div>
      )}

      {/* Floating button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open help chat"
        className="group flex h-14 w-14 items-center justify-center rounded-full bg-ink text-2xl text-white shadow-2xl transition hover:scale-105"
      >
        {open ? '×' : '💬'}
        {!open && <span className="absolute inline-flex h-14 w-14 animate-ping rounded-full bg-ink/30" />}
      </button>
    </div>
  );
}
