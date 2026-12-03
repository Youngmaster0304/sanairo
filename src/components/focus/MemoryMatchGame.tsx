import React, { useEffect, useState } from 'react';
import { RotateCcw, Trophy, CheckCircle2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { useSubmitGameScore } from '../../hooks/useSupabase';
import confetti from 'canvas-confetti';

const CARDS_DATA = [
  { id: 1, icon: '🧠', title: 'Brain' },
  { id: 2, icon: '⚡', title: 'Focus' },
  { id: 3, icon: '📚', title: 'Learn' },
  { id: 4, icon: '🧠', title: 'Brain' },
  { id: 5, icon: '⚡', title: 'Focus' },
  { id: 6, icon: '📚', title: 'Learn' },
];

export const MemoryMatchGame: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [cards, setCards] = useState(() => [...CARDS_DATA].sort(() => Math.random() - 0.5));
  const [flippedIndex, setFlippedIndex] = useState<number[]>([]);
  const [matchedIds, setMatchedIds] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);

  const isCompleted = matchedIds.length === CARDS_DATA.length;
  const submitScore = useSubmitGameScore();

  useEffect(() => {
    if (flippedIndex.length === 2) {
      const [first, second] = flippedIndex;
      setMoves((m) => m + 1);

      if (cards[first].icon === cards[second].icon) {
        setMatchedIds((prev) => [...prev, cards[first].id, cards[second].id]);
        setFlippedIndex([]);
      } else {
        const timer = setTimeout(() => {
          setFlippedIndex([]);
        }, 800);
        return () => clearTimeout(timer);
      }
    }
  }, [flippedIndex, cards]);

  // Fewer moves = better: score = 1000 - (moves x 10), min 0
  useEffect(() => {
    if (isCompleted) {
      submitScore.mutate({
        nameHint: 'memory match',
        gameType: 'memory',
        score: Math.max(0, 1000 - moves * 10),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCompleted]);

  useEffect(() => {
    if (isCompleted) {
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.7 } });
    }
  }, [isCompleted]);

  const handleCardClick = (index: number) => {
    if (flippedIndex.length === 2) return;
    if (flippedIndex.includes(index)) return;
    if (matchedIds.includes(cards[index].id)) return;

    setFlippedIndex((prev) => [...prev, index]);
  };

  const handleRestart = () => {
    setCards([...CARDS_DATA].sort(() => Math.random() - 0.5));
    setFlippedIndex([]);
    setMatchedIds([]);
    setMoves(0);
  };

  return (
    <div className="p-4 bg-[#161616] rounded-2xl border border-[#F5B700]/40 gold-glow">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-base font-bold text-[#F5F5F5] font-display flex items-center gap-1.5">
            <span>Memory Match</span>
            <span className="text-xs bg-[#F5B700]/20 text-[#F5B700] px-2 py-0.5 rounded-full font-mono">
              Brain Game
            </span>
          </h4>
          <p className="text-xs text-[#9A9A9A]">Find matching pairs to sharpen recall</p>
        </div>
        <div className="text-xs text-[#F5B700] font-mono font-bold bg-[#1A1A1A] px-2.5 py-1 rounded-full border border-white/10">
          Moves: {moves}
        </div>
      </div>

      {isCompleted ? (
        <div className="py-8 text-center space-y-3">
          <div className="w-12 h-12 bg-[#3DDC84]/20 text-[#3DDC84] rounded-full flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6" />
          </div>
          <h5 className="text-lg font-bold text-[#F5F5F5]">Memory Challenge Complete! 🎉</h5>
          <p className="text-xs text-[#9A9A9A]">Completed in {moves} moves. +50 Focus XP!</p>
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
        <div className="grid grid-cols-3 gap-3 my-4">
          {cards.map((card, idx) => {
            const isFlipped = flippedIndex.includes(idx) || matchedIds.includes(card.id);
            return (
              <button
                key={idx}
                onClick={() => handleCardClick(idx)}
                className={`h-20 rounded-xl border flex flex-col items-center justify-center transition-all duration-300 text-2xl select-none ${
                  isFlipped
                    ? 'bg-[#F5B700] text-[#0D0D0D] border-[#F5B700] font-bold rotate-y-180 scale-105'
                    : 'bg-[#1A1A1A] border-white/10 hover:border-[#F5B700]/50 text-[#9A9A9A]'
                }`}
              >
                {isFlipped ? (
                  <>
                    <span>{card.icon}</span>
                    <span className="text-[10px] font-sans mt-1">{card.title}</span>
                  </>
                ) : (
                  <span className="text-base text-white/30">?</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
