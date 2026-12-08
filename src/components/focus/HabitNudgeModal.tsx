import React, { useState, useEffect, useRef } from 'react';
import { Wind, Heart, Sparkles, X, Play } from 'lucide-react';
import { Button } from '../ui/Button';
import { useTimerStore } from '../../stores/useTimerStore';
import { useUIStore } from '../../stores/useUIStore';
import { useRecordNudge, useRespondNudge } from '../../hooks/useSupabase';

export const HabitNudgeModal: React.FC = () => {
  const { showNudgeModal, nudgeReason, closeNudgeModal, startTimer } = useTimerStore();
  const { setActiveTab } = useUIStore();
  const [breathingPhase, setBreathingPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');
  const recordNudge = useRecordNudge();
  const respondNudge = useRespondNudge();
  const interventionIdRef = useRef<string | null>(null);

  // Log the nudge server-side when it appears (habit-engine creates the row)
  useEffect(() => {
    if (!showNudgeModal) return;
    interventionIdRef.current = null;
    recordNudge.mutate('scroll_time_exceeded', {
      onSuccess: (id) => {
        interventionIdRef.current = id;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNudgeModal]);

  useEffect(() => {
    if (!showNudgeModal) return;
    const interval = setInterval(() => {
      setBreathingPhase((prev) => {
        if (prev === 'Inhale') return 'Hold';
        if (prev === 'Hold') return 'Exhale';
        return 'Inhale';
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [showNudgeModal]);

  if (!showNudgeModal) return null;

  const respondAndClose = (response: 'dismissed' | 'session_ended') => {
    const id = interventionIdRef.current;
    if (id) respondNudge.mutate({ interventionId: id, response });
    interventionIdRef.current = null;
    closeNudgeModal();
  };

  const handleStartFocus = () => {
    respondAndClose('session_ended');
    setActiveTab('focus');
    startTimer();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg bg-[#161616] border-t-2 border-[#F5B700] rounded-t-[24px] p-6 shadow-2xl animate-slideUp relative">
        <button
          onClick={() => respondAndClose('dismissed')}
          className="absolute top-4 right-4 text-[#9A9A9A] hover:text-white p-1 rounded-full"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-2 text-[#F5B700]">
          <Wind className="w-5 h-5 animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-wider font-display">
            Gentle Habit Nudge
          </span>
        </div>

        <h3 className="text-lg font-bold text-[#F5F5F5] font-display">
          Time for a gentle mind reset? 🌿
        </h3>

        <p className="text-xs text-[#9A9A9A] mt-1 leading-relaxed">
          {nudgeReason || "You've reached your passive scroll target for this session. Take 3 deep breaths before returning."}
        </p>

        {/* Interactive Breathing Ring */}
        <div className="my-6 p-6 rounded-2xl bg-[#1A1A1A] border border-white/5 flex flex-col items-center justify-center relative overflow-hidden">
          <div
            className={`w-24 h-24 rounded-full bg-gradient-to-tr from-[#F5B700]/30 to-[#FF2E88]/30 flex items-center justify-center transition-all duration-1000 ${
              breathingPhase === 'Inhale' ? 'scale-125 gold-glow' : breathingPhase === 'Hold' ? 'scale-125 pink-glow' : 'scale-90'
            }`}
          >
            <div className="w-16 h-16 rounded-full bg-[#161616] flex items-center justify-center text-sm font-bold text-[#F5B700] font-mono">
              {breathingPhase}
            </div>
          </div>
          <span className="text-[11px] text-[#9A9A9A] mt-4 font-mono">
            Focus your breathing • 3 sec rhythm
          </span>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={() => respondAndClose('dismissed')}
            className="text-xs text-[#9A9A9A] hover:text-white font-medium px-3 py-2"
          >
            Continue Browsing
          </button>

          <Button variant="gold" size="md" onClick={handleStartFocus}>
            <Play className="w-4 h-4 fill-current" />
            <span>Start 25m Focus Block</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
