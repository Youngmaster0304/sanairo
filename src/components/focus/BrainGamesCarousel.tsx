import React, { useState } from 'react';
import { Gamepad2, Brain, Zap, Calculator, Trophy, Play } from 'lucide-react';
import { MemoryMatchGame } from './MemoryMatchGame';
import { ReactionSpeedGame } from './ReactionSpeedGame';
import { QuickMathGame } from './QuickMathGame';
import { BottomSheetModal } from '../ui/BottomSheetModal';

export const BrainGamesCarousel: React.FC = () => {
  const [activeGame, setActiveGame] = useState<'memory' | 'speed' | 'logic' | null>(null);

  const games = [
    {
      id: 'memory' as const,
      name: 'Memory Match',
      category: 'Memory',
      icon: <Brain className="w-5 h-5 text-[#F5B700]" />,
      bgGradient: 'from-[#F5B700]/20 via-[#1A1A1A] to-[#1A1A1A]',
      description: 'Sharpen short-term memory with card pairs',
    },
    {
      id: 'speed' as const,
      name: 'Reaction Speed',
      category: 'Speed',
      icon: <Zap className="w-5 h-5 text-[#FF2E88]" />,
      bgGradient: 'from-[#FF2E88]/20 via-[#1A1A1A] to-[#1A1A1A]',
      description: 'Test target tap reaction reflexes',
    },
    {
      id: 'logic' as const,
      name: 'Quick Math',
      category: 'Logic',
      icon: <Calculator className="w-5 h-5 text-[#3DDC84]" />,
      bgGradient: 'from-[#3DDC84]/20 via-[#1A1A1A] to-[#1A1A1A]',
      description: 'Solve mental arithmetic under pressure',
    },
  ];

  return (
    <div className="py-4">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <Gamepad2 className="w-4 h-4 text-[#F5B700]" />
          <h3 className="text-sm font-bold text-[#F5F5F5] font-display">Daily Brain Games</h3>
        </div>
        <span className="text-xs text-[#9A9A9A]">2 min breaks</span>
      </div>

      {/* Snapchat-style Horizontal Scroll Carousel */}
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-2">
        {games.map((g) => (
          <div
            key={g.id}
            onClick={() => setActiveGame(g.id)}
            className={`min-w-[200px] p-4 rounded-card bg-gradient-to-br ${g.bgGradient} border border-white/10 hover:border-[#F5B700]/50 transition-all cursor-pointer group shadow-md active:scale-95`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 rounded-xl bg-[#1A1A1A] border border-white/5">
                {g.icon}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A9A9A] font-mono">
                {g.category}
              </span>
            </div>

            <h4 className="text-sm font-bold text-[#F5F5F5] font-display group-hover:text-[#F5B700] transition-colors">
              {g.name}
            </h4>
            <p className="text-[11px] text-[#9A9A9A] mt-1 leading-snug">
              {g.description}
            </p>

            <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#F5B700]">
              <span className="flex items-center gap-1">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Now</span>
              </span>
              <Trophy className="w-3.5 h-3.5 text-[#9A9A9A]" />
            </div>
          </div>
        ))}
      </div>

      {/* Play Game Modal */}
      <BottomSheetModal
        isOpen={activeGame !== null}
        onClose={() => setActiveGame(null)}
      >
        {activeGame === 'memory' && (
          <MemoryMatchGame onClose={() => setActiveGame(null)} />
        )}
        {activeGame === 'speed' && (
          <ReactionSpeedGame onClose={() => setActiveGame(null)} />
        )}
        {activeGame === 'logic' && (
          <QuickMathGame onClose={() => setActiveGame(null)} />
        )}
      </BottomSheetModal>
    </div>
  );
};
