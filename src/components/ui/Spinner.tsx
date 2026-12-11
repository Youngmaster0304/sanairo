import React from 'react';

/**
 * Circular progress indicator for slow or buffering media.
 *
 * Deliberately CSS-only: a spinner that needs a library load is useless exactly
 * when the network is slow, which is the only time it is shown.
 */

interface SpinnerProps {
  /** Pixel size of the square. */
  size?: number;
  className?: string;
  /** Accessible description; set to '' for purely decorative use. */
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 24, className = '', label = 'Loading' }) => (
  <span
    role={label ? 'status' : undefined}
    aria-label={label || undefined}
    aria-hidden={label ? undefined : true}
    className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    style={{ width: size, height: size }}
  />
);

interface BufferingOverlayProps {
  show: boolean;
  label?: string;
}

/** Centred spinner + caption laid over a video or image surface. */
export const BufferingOverlay: React.FC<BufferingOverlayProps> = ({ show, label = 'Buffering' }) => {
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black/25">
      <Spinner size={38} className="text-white" label={label} />
      <span className="text-[11px] font-semibold tracking-wide text-white/80">{label}…</span>
    </div>
  );
};
