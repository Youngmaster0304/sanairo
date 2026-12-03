import { create } from 'zustand';
import { SessionType } from '../../lib/types';

interface TimerStore {
  mode: SessionType;
  setMode: (mode: SessionType) => void;
  status: 'idle' | 'running' | 'paused' | 'completed';
  timeRemaining: number; // in seconds
  totalDuration: number; // in seconds
  totalFocusMinutesToday: number;
  completedSessionsToday: number;
  streakDays: number;
  showNudgeModal: boolean;
  nudgeReason: string | null;
  
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  tick: () => void;
  triggerHabitNudge: (reason: string) => void;
  closeNudgeModal: () => void;
}

const DURATIONS: Record<SessionType, number> = {
  pomodoro: 25 * 60,
  deep_work: 50 * 60,
  app_limit: 5 * 60, // Short break mode
};

export const useTimerStore = create<TimerStore>((set, get) => ({
  mode: 'pomodoro',
  status: 'idle',
  timeRemaining: 25 * 60,
  totalDuration: 25 * 60,
  totalFocusMinutesToday: 75,
  completedSessionsToday: 3,
  streakDays: 14,
  showNudgeModal: false,
  nudgeReason: null,

  setMode: (mode) => {
    const duration = DURATIONS[mode];
    set({
      mode,
      totalDuration: duration,
      timeRemaining: duration,
      status: 'idle',
    });
  },

  startTimer: () => {
    const { timeRemaining, mode } = get();
    // Restart cleanly if the previous session ran to zero
    if (timeRemaining <= 0) {
      set({ status: 'running', timeRemaining: DURATIONS[mode], totalDuration: DURATIONS[mode] });
    } else {
      set({ status: 'running' });
    }
  },
  pauseTimer: () => set({ status: 'paused' }),
  
  resetTimer: () => {
    const { mode } = get();
    set({
      status: 'idle',
      timeRemaining: DURATIONS[mode],
    });
  },

  tick: () => {
    const { timeRemaining, status, totalDuration } = get();
    if (status !== 'running') return;

    if (timeRemaining <= 1) {
      const durationMins = Math.round(totalDuration / 60);
      set((state) => ({
        status: 'completed',
        timeRemaining: 0,
        totalFocusMinutesToday: state.totalFocusMinutesToday + durationMins,
        completedSessionsToday: state.completedSessionsToday + 1,
      }));
    } else {
      set({ timeRemaining: timeRemaining - 1 });
    }
  },

  triggerHabitNudge: (reason) => set({ showNudgeModal: true, nudgeReason: reason }),
  closeNudgeModal: () => set({ showNudgeModal: false, nudgeReason: null }),
}));
