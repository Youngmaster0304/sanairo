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
 * Shared empty state: one plain card that explains the screen and offers one
 * clear next step. Flat surface, hairline border, solid blue action.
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
      className={`relative overflow-hidden rounded-2xl border text-center ${
        compact ? 'px-4 py-8' : 'px-5 py-9'
      } ${
        isDarkMode
          ? 'border-white/[0.08] bg-[#121214]'
          : 'border-black/[0.08] bg-white'
      } ${className}`}
    >
      {art ? (
        <div className="mb-4 flex justify-center">{art}</div>
      ) : icon ? (
        <div className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0095F6] text-white ${compact ? 'h-12 w-12' : ''}`}>
          {icon}
        </div>
      ) : null}

      {eyebrow && (
        <p className={`mb-1.5 text-[11px] font-semibold uppercase tracking-wider ${isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500'}`}>
          {eyebrow}
        </p>
      )}

      <h3
        className={`font-bold leading-tight ${compact ? 'text-[17px]' : 'text-[20px]'} ${
          isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]'
        }`}
      >
        {title}
      </h3>

      {description && (
        <p
          className={`mx-auto mt-2 max-w-[320px] text-[13px] leading-relaxed ${
            isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500'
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
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium ${
                isDarkMode ? 'bg-white/[0.06] text-[#D4D4D4]' : 'bg-[#F5F5F5] text-slate-600'
              }`}
            >
              {hint.icon}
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
              className="ripple-host inline-flex items-center justify-center gap-2 rounded-lg bg-[#0095F6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0084DA] active:scale-[0.98]"
            >
              {primaryAction.icon}
              {primaryAction.label}
            </button>
          )}
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className={`ripple-host inline-flex items-center justify-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-semibold transition-colors active:scale-[0.98] ${
                isDarkMode
                  ? 'border-white/15 bg-transparent text-[#F5F5F5] hover:bg-white/[0.06]'
                  : 'border-black/15 bg-white text-[#111111] hover:bg-slate-50'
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
