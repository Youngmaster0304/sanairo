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
    <div className="fixed inset-x-0 bottom-24 z-[90] flex justify-center pointer-events-none px-6">
      <div
        role="status"
        aria-live="polite"
        className="bg-[#1A1A1A]/95 text-[#F5F5F5] text-sm font-medium px-4 py-2.5 rounded-full shadow-lg border border-white/10 animate-fade-in max-w-full truncate"
      >
        {toast}
      </div>
    </div>
  );
};
