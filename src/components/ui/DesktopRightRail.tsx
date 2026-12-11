import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSuggestedProfiles, useToggleFollow } from '../../hooks/useSupabase';
import { Avatar } from './Avatar';

/**
 * The right-hand column on wide screens: who you are, people to follow, and the
 * floating Messages control. It only appears when there is genuinely room
 * (>=1280px); between 1024 and 1280 the feed stays centred on its own.
 *
 * This exists so the desktop build offers messaging and follow controls without
 * the phone header, which the rail replaced.
 */
export const DesktopRightRail: React.FC = () => {
  const { isDarkMode, setMessagesOpen, showToast } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: suggestions = [] } = useSuggestedProfiles(5);
  const toggleFollow = useToggleFollow();

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';

  return (
    <>
      <aside className="hidden w-[320px] shrink-0 pt-6 xl:block">
        {user && (
          <div className="mb-6 flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <span
                  className={`flex h-full w-full items-center justify-center text-sm font-bold ${
                    isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5]' : 'bg-gray-200 text-black'
                  }`}
                >
                  {(user.username || 'S').slice(0, 1).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-semibold ${ink}`}>{user.username}</p>
              <p className={`truncate text-xs ${soft}`}>{user.display_name || 'Sanairo member'}</p>
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className={`text-sm font-semibold ${soft}`}>Suggested for you</h3>
              <button
                type="button"
                onClick={() => useUIStore.getState().setActiveTab('discover')}
                className={`text-xs font-semibold ${ink} hover:opacity-70`}
              >
                See all
              </button>
            </div>

            <ul className="flex flex-col gap-3">
              {suggestions.map(({ profile }) => (
                <li key={profile.id} className="flex items-center gap-3">
                  <Avatar src={profile.avatar_url} alt={profile.username} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${ink}`}>{profile.username}</p>
                    <p className={`truncate text-xs ${soft}`}>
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
                    className="text-xs font-bold text-[#0095F6] hover:opacity-70"
                  >
                    Follow
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className={`mt-6 border-t pt-4 text-[11px] leading-relaxed ${soft} ${hairline}`}>
          <p>Sanairo — social media, redesigned for productive life.</p>
          <p className="mt-1">Posts are reviewed for safety. Nothing here is paid placement.</p>
        </div>
      </aside>

      <button
        type="button"
        onClick={() => setMessagesOpen(true)}
        className={`fixed bottom-6 right-6 z-30 hidden items-center gap-2 rounded-full px-4 py-3 text-sm font-semibold shadow-xl transition-transform hover:scale-[1.03] min-[1100px]:flex ${
          isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5] ring-1 ring-white/10' : 'bg-white text-black ring-1 ring-black/10'
        }`}
      >
        <MessageCircle className="h-5 w-5" />
        Messages
      </button>
    </>
  );
};
