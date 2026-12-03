import React from 'react';
import { Flame, Clock, CheckCircle2, Award, Zap } from 'lucide-react';
import { Card } from '../ui/Card';
import { useFocusStats } from '../../hooks/useSupabase';

export const FocusStatsCard: React.FC = () => {
  const { data: stats } = useFocusStats();
  const totalFocusMinutesToday = stats?.minutesToday ?? 0;
  const completedSessionsToday = stats?.sessionsToday ?? 0;
  const streakDays = stats?.streakDays ?? 0;

  return (
    <Card borderAccent="gold" className="my-4">
      <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-[#F5B700]" />
          <h3 className="text-sm font-bold text-[#F5F5F5] font-display">
            Personal Focus & Productivity Stats
          </h3>
        </div>
        <span className="text-[10px] uppercase font-bold tracking-wider bg-[#F5B700]/20 text-[#F5B700] px-2 py-0.5 rounded-full font-mono">
          Level 4 Builder
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center py-2">
        <div className="p-2.5 rounded-xl bg-[#161616] border border-white/5 space-y-1">
          <div className="flex items-center justify-center gap-1 text-[#F5B700]">
            <Clock className="w-4 h-4" />
            <span className="text-base font-extrabold font-mono">{totalFocusMinutesToday}m</span>
          </div>
          <span className="text-[10px] text-[#9A9A9A] block">Focus Today</span>
        </div>

        <div className="p-2.5 rounded-xl bg-[#161616] border border-white/5 space-y-1">
          <div className="flex items-center justify-center gap-1 text-[#3DDC84]">
            <CheckCircle2 className="w-4 h-4" />
            <span className="text-base font-extrabold font-mono">{completedSessionsToday}</span>
          </div>
          <span className="text-[10px] text-[#9A9A9A] block">Sessions Done</span>
        </div>

        <div className="p-2.5 rounded-xl bg-[#161616] border border-white/5 space-y-1">
          <div className="flex items-center justify-center gap-1 text-[#FF2E88]">
            <Flame className="w-4 h-4 fill-current" />
            <span className="text-base font-extrabold font-mono">{streakDays}d</span>
          </div>
          <span className="text-[10px] text-[#9A9A9A] block">Current Streak</span>
        </div>
      </div>
    </Card>
  );
};
