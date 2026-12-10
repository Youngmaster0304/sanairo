import { useEffect, useRef } from 'react';

/**
 * Remembers the window scroll position per tab.
 *
 * Switching tabs used to jump back to the top, which made the Feed feel like it
 * was reloading. Now each tab returns to where the user left it.
 *
 * The position is tracked live on scroll rather than read at switch time: by the
 * time the tab-change effect runs, the shorter new tab has already clamped the
 * document scroll offset, so the old value would be lost. Scroll events fired by
 * that clamp are ignored for a moment after a switch.
 */
export function useTabScrollMemory(tab: string) {
  const positions = useRef<Record<string, number>>({});
  const current = useRef(tab);
  const ignoreUntil = useRef(0);

  useEffect(() => {
    const remember = () => {
      if (Date.now() < ignoreUntil.current) return;
      positions.current[current.current] = window.scrollY;
    };
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, []);

  useEffect(() => {
    if (current.current === tab) return;
    current.current = tab;
    ignoreUntil.current = Date.now() + 250;

    const target = positions.current[tab] ?? 0;
    // Two frames: let the new tab paint before restoring.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.scrollTo({ top: target, behavior: 'auto' });
      });
    });
  }, [tab]);
}
