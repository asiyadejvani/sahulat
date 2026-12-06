/**
 * GSAP animation helpers.
 *
 * useReveal(ref, deps): every element inside `ref` with the class "reveal"
 * fades + slides up one after another (stagger). Re-runs when deps change.
 *
 * countUp(el, value, format): animates a number from 0 to `value`.
 */
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';

gsap.registerPlugin(useGSAP);

export function useReveal(scopeRef, deps = []) {
  useGSAP(
    () => {
      gsap.from('.reveal', {
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.08,
        clearProps: 'transform,opacity', // leave no inline styles behind
      });
    },
    { scope: scopeRef, dependencies: deps }
  );
}

export function countUp(el, value, format = (v) => Math.round(v).toLocaleString()) {
  if (!el) return;
  const state = { v: 0 };
  gsap.to(state, {
    v: value,
    duration: 1.4,
    ease: 'power2.out',
    onUpdate: () => {
      el.textContent = format(state.v);
    },
  });
}
