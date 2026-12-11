import React, { useState } from 'react';
import { Sparkles, Target, Check, ArrowRight } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Button } from '../ui/Button';
import { TagChip } from '../ui/TagChip';
import { contentTags, ContentTag } from '../../constants/theme';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';

export const OnboardingModal: React.FC = () => {
  const { isOnboardingOpen, setOnboardingOpen } = useUIStore();
  const { completeOnboarding } = useAuthStore();

  const [selectedInterests, setSelectedInterests] = useState<ContentTag[]>([
    'Learning',
    'Focus Tip',
    'Tech & Code',
  ]);
  const [goal, setGoal] = useState('2 hours deep work daily');

  const toggleInterest = (tag: ContentTag) => {
    if (selectedInterests.includes(tag)) {
      setSelectedInterests(selectedInterests.filter((t) => t !== tag));
    } else {
      setSelectedInterests([...selectedInterests, tag]);
    }
  };

  const handleFinish = (e: React.FormEvent) => {
    e.preventDefault();
    completeOnboarding(selectedInterests, goal);
    setOnboardingOpen(false);
  };

  return (
    <BottomSheetModal
      isOpen={isOnboardingOpen}
      onClose={() => setOnboardingOpen(false)}
      title="Welcome to Sanairo 👋"
    >
      <form onSubmit={handleFinish} className="space-y-4">
        <div className="text-center space-y-1">
          <h3 className="text-xl font-extrabold text-[#0095F6] font-display">
            Personalize Your Feed
          </h3>
          <p className="text-xs text-[#9A9A9A]">
            Sanairo serves content tailored for your growth, not infinite distraction.
          </p>
        </div>

        {/* 1. Pick Interests */}
        <div className="p-4 rounded-card bg-[#1A1A1A] border border-white/5 space-y-3">
          <label className="text-xs font-bold text-[#F5F5F5] flex items-center gap-1 font-display">
            <Sparkles className="w-4 h-4 text-[#0095F6]" />
            <span>Select Your Productive Interests</span>
          </label>

          <div className="flex items-center gap-2 flex-wrap">
            {contentTags.map((tag) => (
              <TagChip
                key={tag}
                label={tag}
                selected={selectedInterests.includes(tag)}
                onClick={() => toggleInterest(tag)}
              />
            ))}
          </div>
        </div>

        {/* 2. Set Daily Goal */}
        <div className="p-4 rounded-card bg-[#1A1A1A] border border-white/5 space-y-2">
          <label className="text-xs font-bold text-[#F5F5F5] flex items-center gap-1 font-display">
            <Target className="w-4 h-4 text-[#3DDC84]" />
            <span>Your Daily Productivity Goal</span>
          </label>

          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. 90 minutes deep work daily"
            className="w-full bg-[#161616] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-[#F5F5F5] focus:outline-none focus:border-[#0095F6]"
            required
          />
        </div>

        <Button type="submit" variant="gold" size="lg" fullWidth className="mt-4">
          <span>Start Productive Browsing</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      </form>
    </BottomSheetModal>
  );
};
