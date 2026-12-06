/**
 * Animated modal (GSAP): the backdrop fades in and the panel pops up.
 * Replaces the browser's plain window.prompt / confirm.
 * Closes with Escape, the × button, or a click on the backdrop.
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';

export default function Modal({ open, onClose, title, children, tone = 'default' }) {
  const backdrop = useRef(null);
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    gsap.fromTo(backdrop.current, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'power1.out' });
    gsap.fromTo(
      panel.current,
      { opacity: 0, y: 30, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }
    );
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const stripe = { default: 'bg-ink', danger: 'bg-signal', success: 'bg-ok' }[tone];

  return createPortal(
    <div ref={backdrop} onMouseDown={onClose} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div ref={panel} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className={`h-1 ${stripe}`} />
        <div className="flex items-start justify-between px-6 pt-5">
          <h2 className="text-xl font-light">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-muted hover:text-ink">×</button>
        </div>
        <div className="px-6 pb-6 pt-3">{children}</div>
      </div>
    </div>,
    document.body
  );
}
