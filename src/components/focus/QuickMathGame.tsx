import React, { useEffect, useState } from 'react';
import { Calculator, Check, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';
import { useSubmitGameScore } from '../../hooks/useSupabase';

export const QuickMathGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [num1, setNum1] = useState(14);
  const [num2, setNum2] = useState(28);
  const [userAnswer, setUserAnswer] = useState('');
  const [score, setScore] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const submitScore = useSubmitGameScore();

  // Record the finished run server-side (Edge Function validates the score)
  useEffect(() => {
    if (isDone) {
      submitScore.mutate({ nameHint: 'quick math', gameType: 'logic', score });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDone]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parseInt(userAnswer) === num1 + num2) {
      setScore((s) => s + 1);
      setNum1(Math.floor(Math.random() * 40) + 10);
      setNum2(Math.floor(Math.random() * 40) + 10);
      setUserAnswer('');
      if (score >= 4) {
        setIsDone(true);
      }
    } else {
      alert('Try again!');
    }
  };

  const handleRestart = () => {
    setScore(0);
    setIsDone(false);
    setUserAnswer('');
  };

  return (
    <div className="p-4 bg-[#161616] rounded-2xl border border-[#F5B700]/40 gold-glow">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-base font-bold text-[#F5F5F5] font-display flex items-center gap-1.5">
            <span>Quick Math</span>
            <span className="text-xs bg-[#3DDC84]/20 text-[#3DDC84] px-2 py-0.5 rounded-full font-mono">
              Logic
            </span>
          </h4>
          <p className="text-xs text-[#9A9A9A]">Solve 5 mental arithmetic puzzles</p>
        </div>
        <div className="text-xs text-[#F5B700] font-mono font-bold bg-[#1A1A1A] px-2.5 py-1 rounded-full">
          Score: {score}/5
        </div>
      </div>

      {isDone ? (
        <div className="text-center py-6 space-y-3">
          <div className="text-2xl font-bold text-[#3DDC84]">Challenge Cleared! 🧮</div>
          <p className="text-xs text-[#9A9A9A]">5 mental math puzzles solved. Your focus is sharp!</p>
          <div className="flex justify-center gap-3 pt-2">
            <Button variant="gold" size="sm" onClick={handleRestart}>
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </Button>
            <Button variant="surface" size="sm" onClick={onClose}>
              <span>Done</span>
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 my-2">
          <div className="bg-[#1A1A1A] p-6 rounded-xl text-center border border-white/10">
            <span className="text-3xl font-extrabold text-[#F5F5F5] font-mono">
              {num1} + {num2} = ?
            </span>
          </div>

          <div className="flex gap-2">
            <input
              type="number"
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              placeholder="Your answer"
              className="flex-1 bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-2 text-center text-lg font-bold text-[#F5B700] focus:outline-none focus:border-[#F5B700]"
              autoFocus
            />
            <Button type="submit" variant="gold" size="md">
              <Check className="w-5 h-5" />
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
