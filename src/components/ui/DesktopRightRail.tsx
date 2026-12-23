import React from 'react';
import { MessageCircle, ArrowUpRight } from 'lucide-react';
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

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const hairline = isDarkMode ? 'border-white/[0.08]' : 'border-black/[0.08]';
  const panel = isDarkMode ? 'border-white/[0.08] bg-[#0A0A0B]' : 'border-black/[0.08] bg-white';

  return (
    <>
      <aside className="hidden w-[320px] shrink-0 pt-6 xl:block">
        {user && (
          <div className="mb-4 flex items-center gap-3 px-1">
            <div className="relative shrink-0">
              <div className="h-11 w-11 overflow-hidden rounded-full">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span
                    className={`flex h-full w-full items-center justify-center text-sm font-semibold ${
                      isDarkMode ? 'bg-[#262626] text-[#F5F5F5]' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {(user.username || 'S').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-semibold ${ink}`}>@{user.username}</p>
              <p className={`truncate text-[13px] ${soft}`}>{user.display_name || 'Sanairo member'}</p>
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <section className={`rounded-xl border p-4 ${panel}`}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={`text-[13px] font-semibold ${ink}`}>Suggested for you</h3>
              <button
                type="button"
                onClick={() => useUIStore.getState().setActiveTab('discover')}
                className={`inline-flex items-center gap-0.5 text-[12px] font-semibold transition-colors ${isDarkMode ? 'text-[#F5F5F5] hover:text-white' : 'text-[#111111] hover:text-slate-600'}`}
              >
                See all <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>

            <ul className="flex flex-col gap-3">
              {suggestions.map(({ profile }) => (
                <li key={profile.id} className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => useUIStore.getState().setPublicProfileUsername(profile.username)}
                    aria-label={`Open profile of ${profile.username}`}
                  >
                    <Avatar src={profile.avatar_url} alt={profile.username} size="md" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[13px] font-semibold ${ink}`}>{profile.username}</p>
                    <p className={`truncate text-[12px] ${soft}`}>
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
                    className="ripple-host shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-semibold text-[#0095F6] transition-colors hover:bg-[#0095F6]/10"
                  >
                    Follow
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={`mt-5 rounded-xl border px-4 py-3.5 text-[12px] leading-relaxed ${soft} ${hairline} ${panel}`}>
          <p className={`font-semibold ${ink}`}>Sanairo</p>
          <p className="mt-1">Social media, redesigned for productive life.</p>
          <p className="mt-1.5 opacity-80">Posts are reviewed for safety. Nothing here is paid placement.</p>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setMessagesOpen(true)}
        className={`fixed bottom-6 right-6 z-30 hidden items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-lg transition-colors min-[1100px]:flex ${
          isDarkMode
            ? 'border-white/[0.12] bg-[#121214] text-[#F5F5F5] hover:bg-[#1C1C1F]'
            : 'border-black/[0.1] bg-white text-[#111111] hover:bg-slate-50'
        }`}
      >
        <MessageCircle className="h-[18px] w-[18px] text-[#0095F6]" />
        Messages
      </button>
    </>
  );
};
