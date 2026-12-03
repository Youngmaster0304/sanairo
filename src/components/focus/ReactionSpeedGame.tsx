import React, { useEffect, useState } from 'react';
import { Zap, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';
import { useSubmitGameScore } from '../../hooks/useSupabase';

export const ReactionSpeedGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [gameState, setGameState] = useState<'idle' | 'waiting' | 'ready' | 'result'>('idle');
  const [startTime, setStartTime] = useState(0);
  const [reactionTime, setReactionTime] = useState<number | null>(null);
  const [timerId, setTimerId] = useState<NodeJS.Timeout | null>(null);
  const submitScore = useSubmitGameScore();

  // Leaderboards score higher = better, so submit (500 - ms), clamped at 0
  useEffect(() => {
    if (gameState === 'result' && reactionTime !== null) {
      submitScore.mutate({
        nameHint: 'reaction',
        gameType: 'speed',
        score: Math.max(0, 500 - reactionTime),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState]);

  const startTest = () => {
    setGameState('waiting');
    const delay = Math.floor(Math.random() * 2000) + 1500;
    const tid = setTimeout(() => {
      setGameState('ready');
      setStartTime(Date.now());
    }, delay);
    setTimerId(tid);
  };

  const handleTap = () => {
    if (gameState === 'waiting') {
      if (timerId) clearTimeout(timerId);
      setGameState('idle');
      alert('Too early! Wait for green.');
    } else if (gameState === 'ready') {
      const ms = Date.now() - startTime;
      setReactionTime(ms);
      setGameState('result');
    }
  };

  return (
    <div className="p-4 bg-[#161616] rounded-2xl border border-[#F5B700]/40 gold-glow">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-base font-bold text-[#F5F5F5] font-display flex items-center gap-1.5">
            <span>Reaction Speed</span>
            <span className="text-xs bg-[#FF2E88]/20 text-[#FF2E88] px-2 py-0.5 rounded-full font-mono">
              Speed
            </span>
          </h4>
          <p className="text-xs text-[#9A9A9A]">Tap as fast as you can when green appears</p>
        </div>
      </div>

      {gameState === 'idle' && (
        <div className="text-center py-6">
          <Button variant="gold" size="lg" onClick={startTest}>
            <Zap className="w-5 h-5" />
            <span>Start Reaction Test</span>
          </Button>
        </div>
      )}

      {(gameState === 'waiting' || gameState === 'ready') && (
        <div
          onClick={handleTap}
          className={`h-40 rounded-xl flex items-center justify-center text-center cursor-pointer select-none transition-colors ${
            gameState === 'ready' ? 'bg-[#3DDC84] text-[#0D0D0D]' : 'bg-[#FF2E88] text-white'
          }`}
        >
          <span className="text-xl font-bold font-display">
            {gameState === 'ready' ? 'TAP NOW! ⚡' : 'Wait for green...'}
          </span>
        </div>
      )}

      {gameState === 'result' && (
        <div className="text-center py-6 space-y-3">
          <div className="text-3xl font-extrabold text-[#F5B700] font-mono">
            {reactionTime} ms
          </div>
          <p className="text-xs text-[#9A9A9A]">
            {reactionTime && reactionTime < 250
              ? 'Lightning fast reflexes! ⚡'
              : 'Good focus score! Keep practicing.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="gold" size="sm" onClick={startTest}>
              <RotateCcw className="w-4 h-4" />
              <span>Retry</span>
            </Button>
            <Button variant="surface" size="sm" onClick={onClose}>
              <span>Close</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
