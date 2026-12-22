import React from 'react';
import { MessageCircle, Sparkles, ArrowUpRight } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSuggestedProfiles, useToggleFollow } from '../../hooks/useSupabase';
import { Avatar } from './Avatar';

/**
 * The right-hand column on wide screens: who you are, people to follow, and the
 * floating Messages control. It only appears when there is genuinely room
 * (>=1280px); between 1024 and 1280 the feed stays centred on its own.
 */
export const DesktopRightRail: React.FC = () => {
  const { isDarkMode, setMessagesOpen, showToast } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: suggestions = [] } = useSuggestedProfiles(5);
  const toggleFollow = useToggleFollow();

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-slate-900';
  const soft = isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500';
  const hairline = isDarkMode ? 'border-white/[0.07]' : 'border-black/[0.06]';
  const panel = isDarkMode
    ? 'border-white/[0.07] bg-[#0E1118]/70 backdrop-blur-xl'
    : 'border-black/[0.06] bg-white/80 backdrop-blur-xl';

  return (
    <>
      <aside className="hidden w-[320px] shrink-0 pt-6 xl:block">
        {user && (
          <div
            className={`mb-4 flex items-center gap-3 rounded-[22px] border p-3.5 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.8)] ${panel}`}
          >
            <div className="relative shrink-0">
              <div className="h-11 w-11 overflow-hidden rounded-full ring-2 ring-[#0095F6]/50">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span
                    className={`flex h-full w-full items-center justify-center text-sm font-bold ${
                      isDarkMode ? 'bg-[#1A2130] text-white' : 'bg-slate-200 text-slate-900'
                    }`}
                  >
                    {(user.username || 'S').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0E1118] bg-[#3DDC84]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-bold ${ink}`}>{user.username}</p>
              <p className={`truncate text-xs ${soft}`}>{user.display_name || 'Sanairo member'}</p>
            </div>
            <Sparkles className="h-4 w-4 shrink-0 text-[#4DAFFF]" aria-hidden="true" />
          </div>
        )}

        {suggestions.length > 0 && (
          <section className={`rounded-[22px] border p-4 shadow-[0_24px_60px_-40px_rgba(0,0,0,0.8)] ${panel}`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={`text-[13px] font-bold ${ink}`}>Suggested for you</h3>
              <button
                type="button"
                onClick={() => useUIStore.getState().setActiveTab('discover')}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#4DAFFF] hover:opacity-80"
              >
                See all <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>

            <ul className="flex flex-col gap-3">
              {suggestions.map(({ profile }) => (
                <li key={profile.id} className="flex items-center gap-3">
                  <Avatar src={profile.avatar_url} alt={profile.username} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[13px] font-semibold ${ink}`}>{profile.username}</p>
                    <p className={`truncate text-[11px] ${soft}`}>
                      {profile.display_name || 'New on Sanairo'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      toggleFollow.mutate(
                        { authorId: profile.id, isFollowing: false },
                        {
                          onSuccess: () => showToast(`Following @${profile.username}`),
                          onError: () => showToast('Could not follow right now'),
                        }
                      )
                    }
                    className="ripple-host shrink-0 rounded-full bg-[#0095F6]/12 px-3 py-1.5 text-[11px] font-bold text-[#4DAFFF] transition-colors hover:bg-[#0095F6]/20"
                  >
                    Follow
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={`mt-5 rounded-[22px] border px-4 py-3.5 text-[11px] leading-relaxed ${soft} ${hairline} ${isDarkMode ? 'bg-white/[0.02]' : 'bg-white/60'}`}>
          <p className="font-semibold text-[#4DAFFF]">Sanairo</p>
          <p className="mt-1">Social media, redesigned for productive life.</p>
          <p className="mt-1.5 opacity-80">Posts are reviewed for safety. Nothing here is paid placement.</p>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setMessagesOpen(true)}
        className={`fixed bottom-6 right-6 z-30 hidden items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-[0_18px_45px_-14px_rgba(0,0,0,0.8)] transition-transform hover:scale-[1.03] min-[1100px]:flex ${
          isDarkMode
            ? 'border border-white/10 bg-[#10141D]/90 text-white backdrop-blur-xl'
            : 'border border-black/10 bg-white/90 text-slate-900 backdrop-blur-xl'
        }`}
      >
        <span className="brand-gradient flex h-7 w-7 items-center justify-center rounded-full text-white">
          <MessageCircle className="h-4 w-4" />
        </span>
        Messages
      </button>
    </>
  );
};
