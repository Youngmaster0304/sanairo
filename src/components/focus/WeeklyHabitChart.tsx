import React, { useMemo } from 'react';
import { BarChart2, TrendingUp, CheckCircle } from 'lucide-react';
import { Card } from '../ui/Card';
import { useFocusSessions } from '../../hooks/useSupabase';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAILY_GOAL_MIN = 120;

export const WeeklyHabitChart: React.FC = () => {
  const { data: sessions = [] } = useFocusSessions();

  const { weekData, totalMinutes, goalDays, trendPct } = useMemo(() => {
    // Last 7 days (today last), minutes from completed sessions
    const days: { day: string; productiveMins: number }[] = [];
    const now = new Date();
    now.setHours(23, 59, 59, 999);

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);

      const mins = sessions
        .filter((s) => {
          const t = new Date(s.started_at);
          return t >= d && t < next;
        })
        .reduce((sum, s) => sum + Math.round((s.duration_seconds || 0) / 60), 0);

      days.push({ day: DAY_LABELS[d.getDay()], productiveMins: mins });
    }

    const total = days.reduce((sum, d) => sum + d.productiveMins, 0);
    const goalDays = days.filter((d) => d.productiveMins >= DAILY_GOAL_MIN).length;

    // Previous 7-day window for the trend badge
    const prevStart = new Date(now);
    prevStart.setDate(prevStart.getDate() - 13);
    prevStart.setHours(0, 0, 0, 0);
    const prevEnd = new Date(now);
    prevEnd.setDate(prevEnd.getDate() - 7);
    prevEnd.setHours(0, 0, 0, 0);
    const prevTotal = sessions
      .filter((s) => {
        const t = new Date(s.started_at);
        return t >= prevStart && t < prevEnd;
      })
      .reduce((sum, s) => sum + Math.round((s.duration_seconds || 0) / 60), 0);

    const trendPct = prevTotal > 0 ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;

    return { weekData: days, totalMinutes: total, goalDays, trendPct };
  }, [sessions]);

  const maxVal = Math.max(60, ...weekData.map((d) => d.productiveMins));

  return (
    <Card className="my-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-[#F5B700]" />
          <div>
            <h3 className="text-sm font-bold text-[#F5F5F5] font-display">
              Weekly Habit Breakdown
            </h3>
            <p className="text-[11px] text-[#9A9A9A]">Completed focus sessions per day</p>
          </div>
        </div>

        {trendPct !== null && (
          <div
            className={`flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${
              trendPct >= 0
                ? 'text-[#3DDC84] bg-[#3DDC84]/10 border-[#3DDC84]/20'
                : 'text-[#FF2E88] bg-[#FF2E88]/10 border-[#FF2E88]/20'
            }`}
          >
            <TrendingUp className={`w-3.5 h-3.5 ${trendPct < 0 ? 'rotate-180' : ''}`} />
            <span>{trendPct >= 0 ? '+' : ''}{trendPct}% Focus</span>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs mb-4">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#F5B700] inline-block" />
          <span className="text-[#F5F5F5]">Productive Time</span>
        </div>
      </div>

      {/* Bar Chart Bars */}
      <div className="h-40 flex items-end justify-between gap-2 pt-4 pb-1 px-1 border-b border-white/10">
        {weekData.map((item) => {
          const productiveHeight = Math.max(
            item.productiveMins > 0 ? 4 : 0,
            Math.round((item.productiveMins / maxVal) * 100)
          );

          return (
            <div key={item.day} className="flex-1 flex flex-col items-center gap-1.5 group">
              <div className="w-full flex items-end justify-center gap-1 h-32 relative">
                {/* Productive Gold Bar */}
                <div
                  style={{ height: `${productiveHeight}%` }}
                  className="w-3 bg-[#F5B700] rounded-t-sm transition-all duration-500 group-hover:bg-[#ffc61a] gold-glow"
                  title={`${item.day}: ${item.productiveMins}m focused`}
                />
              </div>

              <span className="text-[10px] text-[#9A9A9A] font-mono group-hover:text-[#F5B700] transition-colors">
                {item.day}
              </span>
            </div>
          );
        })}
      </div>

      {/* Summary footer */}
      <div className="mt-3 flex items-center justify-between text-xs text-[#9A9A9A]">
        <div className="flex items-center gap-1">
          <CheckCircle className="w-3.5 h-3.5 text-[#3DDC84]" />
          <span>
            Daily goal ({DAILY_GOAL_MIN}m) met {goalDays}/7 days
          </span>
        </div>
        <span className="text-[#F5B700] font-semibold">
          Total: {(totalMinutes / 60).toFixed(1)} hrs
        </span>
      </div>
    </Card>
  );
};
