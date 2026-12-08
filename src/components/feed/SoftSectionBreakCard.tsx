import React from 'react';
import { X, Clock, Wind, ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { useUIStore } from '../../stores/useUIStore';
import { useFeedStore } from '../../stores/useFeedStore';

export const SoftSectionBreakCard: React.FC = () => {
  const { setActiveTab } = useUIStore();
  const { scrollMinutes, dismissSoftBreakCard } = useFeedStore();

  const handleStartPause = () => {
    dismissSoftBreakCard();
    setActiveTab('focus');
  };

  return (
    <div className="my-6 p-4 rounded-card bg-gradient-to-r from-[#1A1A1A] via-[#241e0a] to-[#1A1A1A] border-2 border-[#F5B700] gold-glow relative overflow-hidden shadow-2xl">
      <button
        onClick={dismissSoftBreakCard}
        className="absolute top-3 right-3 text-[#9A9A9A] hover:text-white p-1 rounded-full hover:bg-white/10"
        aria-label="Dismiss soft break"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-3.5">
        <div className="p-3 rounded-2xl bg-[#F5B700] text-[#0D0D0D] font-bold shrink-0 mt-0.5">
          <Wind className="w-6 h-6 stroke-[2.5px]" />
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider bg-[#F5B700]/20 text-[#F5B700] px-2 py-0.5 rounded-full border border-[#F5B700]/40">
              Mindful Pause
            </span>
            <div className="flex items-center gap-1 text-xs text-[#9A9A9A]">
              <Clock className="w-3.5 h-3.5 text-[#F5B700]" />
              <span>{scrollMinutes} min scrolling</span>
            </div>
          </div>

          <h3 className="text-base font-bold text-[#F5F5F5] font-display">
            Time for a mindful pause
          </h3>

          <p className="text-xs text-[#9A9A9A] mt-1 leading-relaxed">
            You've been scrolling for a while. Take a slow breath, stretch your shoulders, and
            start a short focus session before continuing.
          </p>

          <div className="flex items-center gap-3 mt-4">
            <Button variant="gold" size="sm" onClick={handleStartPause}>
              <span>Start a focus session</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>

            <button
              onClick={dismissSoftBreakCard}
              className="text-xs text-[#9A9A9A] hover:text-white underline font-medium"
            >
              Keep scrolling
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
