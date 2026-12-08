import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { Button } from '../ui/Button';

/**
 * Shown when a post could not be checked automatically and is therefore hidden
 * until a human reviews it. Explains that nothing was published and no warning
 * was recorded.
 */
export const UnderReviewModal: React.FC = () => {
  const { reviewNotice, setReviewNotice } = useUIStore();

  if (!reviewNotice) return null;

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm px-5 animate-fadeIn">
      <div className="w-full max-w-sm bg-[#161616] border border-white/10 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-[#F5B700]/15 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#F5B700]" />
          </div>
          <h3 className="text-lg font-bold text-[#F5F5F5] font-display">Under review</h3>
        </div>

        <p className="text-sm text-[#BDBDBD] leading-relaxed">
          {reviewNotice ||
            'Your post is queued for a safety check.'}{' '}
          It is hidden from everyone until it has been reviewed — usually within a
          few hours.
        </p>
        <p className="text-xs text-white/40 mt-3">
          No warning was added to your account. You can keep using Sanairo normally.
        </p>

        <div className="mt-5">
          <Button variant="gold" size="md" fullWidth onClick={() => setReviewNotice(null)}>
            Got it
          </Button>
        </div>
      </div>
    </div>
  );
};
