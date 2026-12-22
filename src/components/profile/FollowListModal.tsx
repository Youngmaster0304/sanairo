import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { Avatar } from '../ui/Avatar';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useFollowList, useToggleFollow } from '../../hooks/useSupabase';
import { Spinner } from '../ui/Spinner';

/** Followers / Following list opened from the profile counts. */
interface FollowListModalProps {
  userId: string | null;
  kind: 'followers' | 'following';
  open: boolean;
  onClose: () => void;
}

export const FollowListModal: React.FC<FollowListModalProps> = ({ userId, kind, open, onClose }) => {
  const { isDarkMode, showToast } = useUIStore();
  const me = useAuthStore((s) => s.user);
  const { data: entries = [], isLoading } = useFollowList(open ? userId : null, kind);
  const toggleFollow = useToggleFollow();
  const [query, setQuery] = useState('');

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const field = isDarkMode ? 'bg-white/10 text-[#F5F5F5] placeholder-[#8E8E8E]' : 'bg-gray-100 text-black placeholder-gray-500';

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.profile.username.toLowerCase().includes(q) ||
        (e.profile.display_name || '').toLowerCase().includes(q)
    );
  }, [entries, query]);

  const title = kind === 'followers' ? 'Followers' : 'Following';

  return (
    <BottomSheetModal isOpen={open} onClose={onClose} title={title}>
      <div className="flex flex-col">
        <div className="relative mb-3">
          <Search className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${soft}`} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${kind}…`}
            aria-label={`Search ${kind}`}
            className={`w-full rounded-xl border-none py-2.5 pl-9 pr-4 text-sm outline-none ${field}`}
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-10">
            <Spinner size={24} className={ink} label={`Loading ${kind}`} />
          </div>
        ) : visible.length === 0 ? (
          <p className={`py-10 text-center text-sm ${soft}`}>
            {query ? 'No one matches that search.' : kind === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {visible.map(({ profile, isFollowing }) => {
              const isMe = me?.id === profile.id;
              return (
                <li key={profile.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                  <Avatar src={profile.avatar_url} alt={profile.username} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-semibold ${ink}`}>{profile.username}</p>
                    {profile.display_name && <p className={`truncate text-xs ${soft}`}>{profile.display_name}</p>}
                  </div>
                  {!isMe && (
                    <button
                      type="button"
                      disabled={toggleFollow.isPending}
                      onClick={() =>
                        toggleFollow.mutate(
                          { authorId: profile.id, isFollowing },
                          {
                            onSuccess: (result: string) => showToast(result === 'requested' ? 'Follow request sent' : result === 'cancelled' ? `Request to @${profile.username} cancelled` : isFollowing ? `Unfollowed @${profile.username}` : `Following @${profile.username}`),
                            onError: () => showToast('Could not update follow'),
                          }
                        )
                      }
                      className={`ripple-host shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-opacity active:opacity-70 disabled:opacity-50 ${
                        isFollowing
                          ? isDarkMode
                            ? 'bg-white/10 text-white'
                            : 'bg-gray-100 text-black'
                          : 'bg-[#0095F6] text-white'
                      }`}
                    >
                      {isFollowing ? 'Following' : kind === 'followers' ? 'Follow back' : 'Follow'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </BottomSheetModal>
  );
};
