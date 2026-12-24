import React, { useId, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Share2, Lock, ChevronDown, Star, VolumeX, EyeOff, UserPlus, Clock3, Play } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  useFollowCounts,
  useFollowFlags,
  useFollowState,
  useProfileByUsername,
  usePublicPosts,
  useSetFollowFlag,
  useToggleFollow,
  useToggleMute,
  useStories,
  useToggleRestrict,
} from '../../hooks/useSupabase';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { shareProfile } from '../../lib/share';
import { videoPosterUrl } from '../../lib/feedMedia';
import { Spinner } from '../ui/Spinner';
import { Skeleton } from '../ui/Skeletons';

/**
 * A profile opened from a shared link (`?u=<username>`).
 *
 * "Share profile" used to copy a link whose `?u=` was ignored, so the recipient
 * landed on their own feed. This is the read-only counterpart: who the person
 * is, what they post, and a Follow button.
 */
interface PublicProfileModalProps {
  username: string;
  onClose: () => void;
}

export const PublicProfileModal: React.FC<PublicProfileModalProps> = ({ username, onClose }) => {
  const { isDarkMode, showToast, setStoryAuthorId, setViewerPost } = useUIStore();
  const { data: allStories = [] } = useStories();
  const me = useAuthStore((s) => s.user);
  const { data: profile, isLoading } = useProfileByUsername(username);
  const { data: posts = [], isLoading: postsLoading } = usePublicPosts(profile?.id);
  const { data: followState } = useFollowState(profile?.id);
  const toggleFollow = useToggleFollow();
  const { data: counts } = useFollowCounts(profile?.id);
  const { data: flags } = useFollowFlags(profile?.id);
  const setFollowFlag = useSetFollowFlag();
  const toggleMute = useToggleMute();
  const toggleRestrict = useToggleRestrict();
  const [optionsOpen, setOptionsOpen] = useState(false);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const panel = isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white';

  const isMe = !!me && profile?.id === me.id;

  const overlayId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const registerOverlay = useUIStore((s) => s.registerOverlay);
  const unregisterOverlay = useUIStore((s) => s.unregisterOverlay);
  useEffect(() => {
    registerOverlay(overlayId, () => onCloseRef.current());
    return () => unregisterOverlay(overlayId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMessage = () => {
    if (!me) { showToast('Sign in to send messages'); return; }
    if (!profile) return;
    window.dispatchEvent(new CustomEvent('sanairo:open-dm', { detail: { userId: profile.id } }));
    onClose();
  };

  const handleUnfollow = () => {
    if (!profile) return;
    toggleFollow.mutate(
      { authorId: profile.id, isFollowing: true },
      {
        onSuccess: () => { showToast(`Unfollowed @${profile.username}`); setOptionsOpen(false); },
        onError: () => showToast('Could not unfollow. Try again.'),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/70 md:items-center md:justify-center md:p-6">
      <div
        className={`flex h-full w-full flex-col overflow-hidden md:h-auto md:max-h-[90vh] md:w-[460px] md:rounded-2xl md:border md:shadow-2xl ${panel} ${hairline}`}
      >
        <div className={`flex items-center justify-between border-b px-3 py-3 ${hairline}`}>
          <button type="button" onClick={onClose} aria-label="Close profile" className={`rounded-full p-1 ${ink}`}>
            <ArrowLeft className="h-5 w-5" />
          </button>
          <p className={`text-sm font-semibold ${ink}`}>@{proxyUsername(username)}</p>
          <button
            type="button"
            aria-label="Share this profile"
            onClick={async () => {
              const outcome = await shareProfile(username);
              if (outcome === 'copied') showToast('Profile link copied');
              else if (outcome === 'failed') showToast('Could not share this profile');
            }}
            className={`rounded-full p-1 ${ink}`}
          >
            <Share2 className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner size={30} className={ink} label="Loading profile" />
            </div>
          ) : !profile ? (
            <div className="flex flex-col items-center gap-3 px-8 py-20 text-center">
              <Lock className={`h-8 w-8 ${soft}`} />
              <p className={`text-sm font-semibold ${ink}`}>This account is not available</p>
              <p className={`text-xs ${soft}`}>The username in this link no longer exists.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 px-4 py-4">
                <button
                  type="button"
                  aria-label={`View ${profile.username}'s story`}
                  onClick={() => {
                    if (allStories.some((s) => s.author_id === profile.id)) {
                      setStoryAuthorId(profile.id);
                      onClose();
                    } else {
                      showToast('No active story');
                    }
                  }}
                  className={`ripple-host h-[76px] w-[76px] shrink-0 overflow-hidden rounded-full ${isDarkMode ? 'bg-[#1A1A1A]' : 'bg-gray-200'}`}
                >
                  {profile.avatar_url ? (
                    <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className={`flex h-full w-full items-center justify-center text-2xl font-bold ${ink}`}>
                      {(profile.username || 'S').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`flex items-center gap-1 truncate text-base font-bold ${ink}`}>
                    <span className="truncate">{profile.username}</span>
                    {profile.is_private && <Lock className="h-4 w-4 shrink-0" aria-label="Private account" />}
                  </p>
                  <p className={`truncate text-xs ${soft}`}>{profile.display_name || 'Sanairo Member'}</p>
                  <div className={`mt-1.5 flex gap-4 text-xs ${soft}`}>
                    <span>
                      <span className={`font-semibold ${ink}`}>{posts.length}</span> posts
                    </span>
                    <span>
                      <span className={`font-semibold ${ink}`}>{counts?.followers ?? followState?.followers ?? 0}</span> followers
                    </span>
                    <span>
                      <span className={`font-semibold ${ink}`}>{counts?.following ?? 0}</span> following
                    </span>
                  </div>
                </div>
              </div>

              {profile.bio && <p className={`px-4 pb-3 text-sm leading-relaxed ${ink}`}>{profile.bio}</p>}

              {!isMe && profile && (
                <div className="flex gap-2 px-4 pb-4">
                  {followState?.isFollowing ? (
                    <button
                      type="button"
                      onClick={() => setOptionsOpen(true)}
                      aria-label="Following options"
                      className={`ripple-host flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-black'}`}
                    >
                      Following <ChevronDown className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={toggleFollow.isPending}
                      onClick={() =>
                        toggleFollow.mutate(
                          {
                            authorId: profile.id,
                            isFollowing: false,
                            isRequested: !!followState?.requested,
                          },
                          {
                            onSuccess: (result) =>
                              showToast(
                                result === 'requested'
                                  ? 'Follow request sent'
                                  : result === 'cancelled'
                                    ? 'Follow request cancelled'
                                    : `Following @${profile.username}`
                              ),
                            onError: () => showToast('Could not update follow. Try again.'),
                          }
                        )
                      }
                      className={`ripple-host flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-sm font-bold disabled:opacity-60 ${
                        followState?.requested
                          ? isDarkMode
                            ? 'bg-white/10 text-white'
                            : 'bg-gray-100 text-black'
                          : 'bg-[#0095F6] text-white'
                      }`}
                    >
                      {followState?.requested ? (
                        <>
                          Requested <Clock3 className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        'Follow'
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleMessage}
                    aria-label={`Message ${profile.username}`}
                    className={`ripple-host flex flex-1 items-center justify-center rounded-lg py-2 text-sm font-semibold ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-black'}`}
                  >
                    Message
                  </button>
                  <button
                    type="button"
                    aria-label="Share this profile"
                    onClick={async () => {
                      const outcome = await shareProfile(profile.username);
                      if (outcome === 'copied') showToast('Profile link copied');
                      else if (outcome === 'failed') showToast('Could not share this profile');
                    }}
                    className={`ripple-host rounded-lg px-3 ${isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-black'}`}
                  >
                    <UserPlus className="h-5 w-5" />
                  </button>
                </div>
              )}

              {postsLoading ? (
                <div className="grid grid-cols-3 gap-0.5" aria-busy="true" aria-label="Loading posts">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton key={i} className="aspect-square w-full rounded-none" />
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <p className={`px-4 py-12 text-center text-sm ${soft}`}>
                  {profile.is_private && !followState?.isFollowing && !isMe
                    ? 'This account is private. Follow to see their posts.'
                    : 'No posts yet'}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-0.5">
                  {posts.map((post) => {
                    const thumb = post.media_url
                      ? post.media_type === 'video'
                        ? videoPosterUrl(post.media_url) || post.media_url
                        : post.media_url
                      : null;
                    const isVideo = post.media_type === 'video';
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setViewerPost(post)}
                        aria-label={`Open post${post.caption ? `: ${post.caption.slice(0, 40)}` : ''}`}
                        className={`ripple-host group relative aspect-square overflow-hidden text-left ${isDarkMode ? 'bg-white/5' : 'bg-gray-100'}`}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={post.caption || 'Post'}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-200 group-active:scale-[0.98]"
                          />
                        ) : (
                          <span className={`flex h-full w-full items-center justify-center px-2 text-center text-[11px] leading-snug ${soft}`}>
                            {(post.caption || 'Post').slice(0, 60)}
                          </span>
                        )}
                        {isVideo && (
                          <span className="pointer-events-none absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            <Play className="h-3 w-3 fill-white" />
                            Reel
                          </span>
                        )}
                        {post.media_items && post.media_items.length > 1 && (
                          <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            {post.media_items.length}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
        {profile && (
          <div className="relative z-[80]">
            <BottomSheetModal isOpen={optionsOpen} onClose={() => setOptionsOpen(false)} title={`@${profile.username}`}>
              <div className="flex flex-col">
                <button
                  type="button"
                  aria-pressed={!!flags?.closeFriend}
                  onClick={() =>
                    setFollowFlag.mutate(
                      { authorId: profile.id, field: 'is_close_friend', value: !flags?.closeFriend },
                      { onSuccess: () => showToast(flags?.closeFriend ? 'Removed from Close Friends' : 'Added to Close Friends') }
                    )
                  }
                  className={`ripple-host flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[15px] ${ink}`}
                >
                  <span className="flex-1">Add to Close Friends list</span>
                  <Star className="h-6 w-6 shrink-0" fill={flags?.closeFriend ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  aria-pressed={!!flags?.favorite}
                  onClick={() =>
                    setFollowFlag.mutate(
                      { authorId: profile.id, field: 'is_favorite', value: !flags?.favorite },
                      { onSuccess: () => showToast(flags?.favorite ? 'Removed from favorites' : 'Added to favorites') }
                    )
                  }
                  className={`ripple-host flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[15px] ${ink}`}
                >
                  <span className="flex-1">Add to favorites</span>
                  <Star className="h-6 w-6 shrink-0" fill={flags?.favorite ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  aria-pressed={!!flags?.muted}
                  onClick={() =>
                    toggleMute.mutate(
                      { authorId: profile.id, muted: !!flags?.muted },
                      { onSuccess: () => showToast(flags?.muted ? 'Unmuted' : `Muted @${profile.username}`) }
                    )
                  }
                  className={`ripple-host flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[15px] ${ink}`}
                >
                  <VolumeX className="h-6 w-6 shrink-0" />
                  <span className="flex-1">Mute</span>
                  <span className={`text-xs font-semibold ${soft}`}>{flags?.muted ? 'Muted' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={!!flags?.restricted}
                  onClick={() =>
                    toggleRestrict.mutate(
                      { authorId: profile.id, restricted: !!flags?.restricted },
                      { onSuccess: () => showToast(flags?.restricted ? 'Restriction removed' : `Restricted @${profile.username}`) }
                    )
                  }
                  className={`ripple-host flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[15px] ${ink}`}
                >
                  <EyeOff className="h-6 w-6 shrink-0" />
                  <span className="flex-1">Restrict</span>
                  <span className={`text-xs font-semibold ${soft}`}>{flags?.restricted ? 'Restricted' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleUnfollow}
                  className={`ripple-host flex w-full items-center gap-3 rounded-xl px-3 py-3.5 text-left text-[15px] ${ink}`}
                >
                  Unfollow
                </button>
              </div>
            </BottomSheetModal>
          </div>
        )}
      </div>
    </div>
  );
};

/** Strip a leading @ so either form works in a shared link. */
function proxyUsername(raw: string): string {
  return raw.replace(/^@+/, '');
}
