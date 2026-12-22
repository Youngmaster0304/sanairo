import React from 'react';
import logoUrl from '../../assets/logo.png';

/**
 * First-frame brand intro: the dolphin mark glides in with expanding ripples
 * while the Sanairo wordmark rises. Shown until the session restore resolves
 * (and for a minimum beat so the animation is never cut off).
 */
export const IntroSplash: React.FC = () => (
  <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#06080D] app-aurora">
    {/* Water ripples behind the mark */}
    <div className="relative flex h-52 w-52 items-center justify-center">
      <span className="intro-ring" />
      <span className="intro-ring intro-ring-delay-1" />
      <span className="intro-ring intro-ring-delay-2" />

      <img
        src={logoUrl}
        alt="Sanairo dolphin"
        className="intro-dolphin h-28 w-28 rounded-full shadow-[0_0_64px_rgba(0,149,246,0.45)] ring-1 ring-white/20"
      />
    </div>

    <h1 className="intro-word mt-6 font-serif text-4xl font-bold tracking-[0.18em] text-white">
      SANAIRO
    </h1>

    <p className="intro-tag mt-3 text-[11px] uppercase tracking-[0.32em] text-[#8D97AA]">
      Productive, not addictive
    </p>

    <div className="intro-wave mt-10 flex items-end gap-1.5" aria-hidden="true">
      <span /><span /><span /><span /><span />
    </div>
  </div>
);
