import React from 'react';
import { useUIStore } from '../../stores/useUIStore';

/**
 * Single-line confirmation toast. Sits above the bottom navigation so it never
 * covers the tab bar, and uses a pointer-events-none wrapper so it can't block
 * taps on the feed underneath.
 */
export const Toast: React.FC = () => {
  const toast = useUIStore((s) => s.toast);
  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[104px] z-[90] flex justify-center px-6">
      <div
        role="status"
        aria-live="polite"
        className="flex max-w-full items-center gap-2 truncate rounded-full border border-white/10 bg-[#0E121B]/95 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_18px_50px_-14px_rgba(0,0,0,0.85)] backdrop-blur-xl animate-fade-up"
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full brand-gradient shadow-[0_0_10px_rgba(0,149,246,0.9)]" aria-hidden="true" />
        <span className="truncate">{toast}</span>
      </div>
    </div>
  );
};
