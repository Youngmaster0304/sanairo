import React from 'react';
import { useUIStore } from '../../stores/useUIStore';

export interface EmptyAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}

interface EmptyStateProps {
  icon?: React.ReactNode;
  eyebrow?: string;
  title: string;
  description?: string;
  primaryAction?: EmptyAction;
  secondaryAction?: EmptyAction;
  hints?: { icon?: React.ReactNode; label: string }[];
  /** Smaller vertical rhythm for in-tab empty states (profile grid, etc.). */
  compact?: boolean;
  className?: string;
  /** Optional custom artwork that replaces the default icon medallion. */
  art?: React.ReactNode;
}

/**
 * Shared, branded empty state. Empty screens are the first thing a new user
 * sees, so they explain the value and offer one clear next step instead of a
 * dead line of grey text.
 */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  eyebrow,
  title,
  description,
  primaryAction,
  secondaryAction,
  hints,
  compact = false,
  className = '',
  art,
}) => {
  const isDarkMode = useUIStore((s) => s.isDarkMode);

  return (
    <div
      className={`card-sheen relative isolate overflow-hidden rounded-[28px] border text-center ${
        compact ? 'px-4 py-8' : 'px-5 py-9'
      } ${
        isDarkMode
          ? 'border-white/[0.08] bg-[#0E1118]/80 shadow-[0_30px_80px_-50px_rgba(0,0,0,0.9)]'
          : 'border-black/[0.06] bg-white shadow-[0_24px_60px_-40px_rgba(15,23,42,0.35)]'
      } ${className}`}
    >
      {/* Ambient blue halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-56 w-72 -translate-x-1/2 rounded-full bg-[#0095F6]/20 blur-[70px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-10 -z-10 h-48 w-48 rounded-full bg-[#7C5CFF]/15 blur-[70px]"
      />

      {art ? (
        <div className="mb-4 flex justify-center">{art}</div>
      ) : icon ? (
        <div className="relative mx-auto mb-4 flex h-16 w-16 items-center justify-center">
          <span className="absolute inset-0 rounded-[22px] bg-[#0095F6]/25 blur-xl" aria-hidden="true" />
          <span className="brand-gradient relative flex h-16 w-16 items-center justify-center rounded-[22px] text-white shadow-[0_16px_36px_-14px_rgba(0,149,246,0.9)] ring-1 ring-white/20">
            {icon}
          </span>
        </div>
      ) : null}

      {eyebrow && (
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#4DAFFF]">
          {eyebrow}
        </p>
      )}

      <h3
        className={`font-display font-bold leading-tight ${
          compact ? 'text-lg' : 'text-[22px]'
        } ${isDarkMode ? 'text-white' : 'text-slate-900'}`}
      >
        {title}
      </h3>

      {description && (
        <p
          className={`mx-auto mt-2 max-w-[300px] text-[13px] leading-relaxed ${
            isDarkMode ? 'text-[#98A2B3]' : 'text-slate-500'
          }`}
        >
          {description}
        </p>
      )}

      {hints && hints.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
          {hints.map((hint) => (
            <span
              key={hint.label}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                isDarkMode
                  ? 'border-white/[0.07] bg-white/[0.04] text-[#C7D2E3]'
                  : 'border-black/[0.05] bg-slate-50 text-slate-600'
              }`}
            >
              {hint.icon && <span className="text-[#4DAFFF]">{hint.icon}</span>}
              {hint.label}
            </span>
          ))}
        </div>
      )}

      {(primaryAction || secondaryAction) && (
        <div className="mt-6 flex flex-col items-stretch justify-center gap-2 sm:flex-row sm:items-center">
          {primaryAction && (
            <button
              type="button"
              onClick={primaryAction.onClick}
              className="ripple-host inline-flex items-center justify-center gap-2 rounded-full brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-[0_14px_34px_-14px_rgba(0,149,246,0.9)] transition-transform active:scale-[0.97]"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className={`ripple-host inline-flex items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors active:scale-[0.97] ${
                isDarkMode
                  ? 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]'
                  : 'border-black/[0.08] bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              {secondaryAction.icon}
              {secondaryAction.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
