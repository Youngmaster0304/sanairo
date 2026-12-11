import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';

/**
 * Shown right after a post is removed by automatic moderation. States the
 * warning number and what happens next, so the rule is never a surprise.
 */
export const ContentWarningModal: React.FC = () => {
  const { contentWarning, setContentWarning } = useUIStore();
  if (!contentWarning) return null;

  const { count, reason, categories, banned } = contentWarning;
  const remaining = count === null ? null : Math.max(0, 3 - count);

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 px-6 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-[#141414] p-6 text-center text-white shadow-2xl">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#FF3040]/15">
          <ShieldAlert className="h-8 w-8 text-[#FF3040]" />
        </div>

        <h2 className="text-lg font-bold">
          {banned ? 'Account suspended' : 'Post removed'}
        </h2>
        <p className="mt-2 text-sm text-white/70">
          {banned
            ? 'This was your third content violation, so posting and commenting are now disabled on this account.'
            : 'Our automatic review found content that breaks the community guidelines.'}
        </p>

        {reason && (
          <p className="mt-3 rounded-xl bg-white/5 px-3 py-2 text-xs text-white/60">
            {reason}
            {categories.length > 0 ? ` (${categories.join(', ')})` : ''}
          </p>
        )}

        {!banned && count !== null && (
          <div className="mt-4 rounded-xl border border-[#FF3040]/30 bg-[#FF3040]/10 px-3 py-3">
            <p className="text-sm font-bold text-[#FF8A92]">Warning {count} of 3</p>
            <p className="mt-1 text-xs text-white/70">
              {remaining === 0
                ? 'Your account has reached the limit.'
                : `${remaining} more violation${remaining === 1 ? '' : 's'} will suspend your account.`}
            </p>
          </div>
        )}

        <p className="mt-4 text-[11px] leading-relaxed text-white/40">
          Nudity, sexual content and suggestive imagery are not allowed in photos,
          videos or captions on Sanairo.
        </p>

        <button
          onClick={() => setContentWarning(null)}
          className="mt-5 w-full rounded-xl bg-[#0095F6] py-3 text-sm font-bold text-black active:scale-[0.98]"
        >
          I understand
        </button>
      </div>
    </div>
  );
};
