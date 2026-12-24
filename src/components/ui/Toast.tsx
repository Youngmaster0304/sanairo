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
    <div className="pointer-events-none fixed inset-x-0 bottom-[88px] z-[200] flex justify-center px-6 lg:bottom-8">
      <div
        role="status"
        aria-live="polite"
        className="flex max-w-full items-center gap-2 truncate rounded-lg bg-[#262626] px-4 py-2.5 text-sm font-medium text-white shadow-lg animate-fade-up"
      >
        <span className="truncate">{toast}</span>
      </div>
    </div>
  );
};
