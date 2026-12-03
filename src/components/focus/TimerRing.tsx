import React, { useEffect, useRef } from 'react';
import { Play, Pause, RotateCcw, Zap, Target, Coffee } from 'lucide-react';
import { useTimerStore } from '../../stores/useTimerStore';
import { useSaveFocusSession } from '../../hooks/useSupabase';
import { SessionType } from '../../../lib/types';
import { Button } from '../ui/Button';

export const TimerRing: React.FC = () => {
  const {
    mode,
    setMode,
    status,
    timeRemaining,
    totalDuration,
    startTimer,
    pauseTimer,
    resetTimer,
    tick,
  } = useTimerStore();

  const saveSession = useSaveFocusSession();
  const startedAtRef = useRef<string | null>(null);
  const savedRef = useRef(false);

  // Ticking effect interval
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (status === 'running') {
      interval = setInterval(() => {
        tick();
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [status, tick]);

  // Persist session lifecycle: stamp start, save on completion, rearm on restart
  useEffect(() => {
    if (status === 'running') {
      if (savedRef.current) {
        // New session started right after a completed one — rearm
        savedRef.current = false;
        startedAtRef.current = new Date().toISOString();
      }
      if (!startedAtRef.current) startedAtRef.current = new Date().toISOString();
    }
    if (status === 'completed' && !savedRef.current && startedAtRef.current) {
      savedRef.current = true;
      saveSession.mutate({
        sessionType: mode,
        startedAt: startedAtRef.current,
        durationSeconds: totalDuration,
      });
    }
    if (status === 'idle') {
      startedAtRef.current = null;
      savedRef.current = false;
    }
  }, [status, mode, totalDuration, saveSession]);

  // Calculate format MM:SS
  const minutes = Math.floor(timeRemaining / 60);
  const seconds = timeRemaining % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // SVG ring stroke calculations
  const progressPercent = ((totalDuration - timeRemaining) / totalDuration) * 100;
  const radius = 110;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  const modes: { id: SessionType; label: string; icon: React.ReactNode }[] = [
    { id: 'pomodoro', label: '25m Pomodoro', icon: <Zap className="w-3.5 h-3.5" /> },
    { id: 'deep_work', label: '50m Deep Work', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'app_limit', label: '5m Break', icon: <Coffee className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex flex-col items-center justify-center py-6">
      {/* Mode Selector Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#1A1A1A] rounded-full border border-white/10 mb-8">
        {modes.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
              mode === m.id
                ? 'bg-[#F5B700] text-[#0D0D0D] font-bold shadow-md'
                : 'text-[#9A9A9A] hover:text-white'
            }`}
          >
            {m.icon}
            <span>{m.label}</span>
          </button>
        ))}
      </div>

      {/* Center Circular Progress Ring */}
      <div className="relative w-64 h-64 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 260 260">
          {/* Background circle track */}
          <circle
            cx="130"
            cy="130"
            r={radius}
            className="stroke-[#1A1A1A]"
            strokeWidth="12"
            fill="transparent"
          />

          {/* Animated Gold Arc */}
          <circle
            cx="130"
            cy="130"
            r={radius}
            className="stroke-[#F5B700] transition-all duration-300 gold-glow"
            strokeWidth="12"
            strokeLinecap="round"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
          />
        </svg>

        {/* Center Countdown Display */}
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-4xl font-extrabold text-[#F5F5F5] font-display tracking-tight">
            {formattedTime}
          </span>
          <span className="text-xs text-[#F5B700] font-medium tracking-wide uppercase mt-1 font-mono">
            {status === 'running' ? 'Focusing...' : status === 'paused' ? 'Paused' : 'Ready'}
          </span>
        </div>
      </div>

      {/* Timer Controls */}
      <div className="flex items-center gap-4 mt-8">
        {status === 'running' ? (
          <Button variant="gold" size="lg" onClick={pauseTimer} className="px-8 shadow-xl">
            <Pause className="w-5 h-5 fill-current" />
            <span>Pause</span>
          </Button>
        ) : (
          <Button variant="gold" size="lg" onClick={startTimer} className="px-8 shadow-xl">
            <Play className="w-5 h-5 fill-current ml-0.5" />
            <span>Start Session</span>
          </Button>
        )}

        <button
          onClick={resetTimer}
          className="p-3 rounded-full bg-[#1A1A1A] border border-white/10 text-[#9A9A9A] hover:text-[#F5B700] transition-colors"
          title="Reset timer"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
