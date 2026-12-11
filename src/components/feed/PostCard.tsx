import React, { useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Share2, Bookmark, MoreHorizontal, Play, Volume2, VolumeX, Repeat2 as RepeatIcon } from 'lucide-react';
import { PostWithAuthor } from '../../types';
import { useToggleLike, useToggleSave } from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { timeAgo } from '../../lib/time';
import { sharePost } from '../../lib/share';
import { videoPlaybackUrl, videoPosterUrl } from '../../lib/feedMedia';
import { BufferingOverlay } from '../ui/Spinner';
import { PostActionsSheet } from './PostActionsSheet';
import { Skeleton } from '../ui/Skeletons';

interface PostCardProps {
  post: PostWithAuthor;
  onOpenComments: (postId: string) => void;
}

// Session-wide sound choice for feed videos: once the user unmutes one video
// (a tap = user activation), later feed videos may start with sound. Autoplay
// still falls back to muted when the browser rejects unmuted playback.
let feedSoundOn = (() => {
  try { return localStorage.getItem('sanairo.reelsSound') === '1'; } catch { return false; }
})();

const PostCardComponent: React.FC<PostCardProps> = ({ post, onOpenComments }) => {
  const toggleLike = useToggleLike();
  const toggleSave = useToggleSave();
  const { isDarkMode, showToast, sharedPostId, setPublicProfileUsername } = useUIStore();
  const isHighlighted = sharedPostId === post.id;
  const [showHeartPop, setShowHeartPop] = useState(false);
  const [lastTap, setLastTap] = useState(0);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [isMuted, setIsMuted] = useState(() => !feedSoundOn);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaWrapRef = useRef<HTMLDivElement>(null);
  const userPausedRef = useRef(false);

  const isVideo = post.media_type === 'video';
  const poster = isVideo && post.media_url ? videoPosterUrl(post.media_url) : null;

  const handleLike = () => {
    toggleLike.mutate({ postId: post.id, isLiked: !!post.is_liked_by_user });
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 350;
    if (now - lastTap < DOUBLE_TAP_DELAY) {
      if (!post.is_liked_by_user) {
        handleLike();
      }
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 800);
    }
    setLastTap(now);
  };

  const handleShare = async () => {
    const result = await sharePost(post);
    if (result === 'copied') showToast('Link copied to clipboard');
    else if (result === 'failed') showToast('Could not share this post');
  };

  /** Play, falling back to muted autoplay when the browser blocks sound. */
  const tryPlay = async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      await el.play();
    } catch {
      el.muted = true;
      setIsMuted(true);
      feedSoundOn = false;
      try { await el.play(); } catch { /* still blocked: poster stays up */ }
    }
  };

  /** Autoplay while the card is on screen; pause off-screen. */
  useEffect(() => {
    if (!isVideo) return;
    const wrap = mediaWrapRef.current;
    const video = videoRef.current;
    if (!wrap || !video) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.5 && !userPausedRef.current) {
            void tryPlay();
          } else if (entry.intersectionRatio === 0) {
            userPausedRef.current = false;
            video.pause();
          } else if (entry.intersectionRatio < 0.5) {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.5, 1] }
    );
    observer.observe(wrap);
    return () => observer.disconnect();
    // tryPlay is stable enough for this observer's lifetime (refs + setState)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVideo]);

  /** Tap the video to play/pause; a big play badge shows while paused. */
  const togglePlayback = async () => {
    const el = videoRef.current;
    if (!el) return;
    try {
      if (el.paused) {
        userPausedRef.current = false;
        await tryPlay();
        setIsPlaying(true);
      } else {
        userPausedRef.current = true;
        el.pause();
        setIsPlaying(false);
      }
    } catch {
      setIsPlaying(false);
    }
  };

  return (
    <article
      data-post-id={post.id}
      className={`pb-4 mb-2 scroll-mt-20 transition-colors duration-500 ${isHighlighted ? 'ring-2 ring-[#0095F6] ring-offset-2 ring-offset-transparent rounded-lg' : ''} ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}
      // Skip layout/paint for cards far outside the viewport: this is what
      // keeps the feed smooth when a user has scrolled through dozens of posts.
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 640px' }}
    >
      {post.reposted_by && (
        <div className={`flex items-center gap-1.5 px-3 pt-2.5 text-[11px] font-semibold ${isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500'}`}>
          <RepeatIcon className="h-3.5 w-3.5" />
          Reposted by {post.reposted_by.username}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <button
          type="button"
          onClick={() => setPublicProfileUsername(post.author.username)}
          aria-label={`View ${post.author.username}'s profile`}
          className="ripple-host flex items-center gap-2.5 rounded-lg p-0.5 text-left"
        >
          <div className={`w-[34px] h-[34px] rounded-full overflow-hidden ${isDarkMode ? 'bg-[#1A1A1A]' : 'bg-gray-200'}`}>
            {post.author.avatar_url ? (
              <img src={post.author.avatar_url} alt={post.author.username} className="w-full h-full object-cover" />
            ) : (
              // A stranger's stock face reads as a bug; the initial does not.
              <span className={`w-full h-full flex items-center justify-center text-[13px] font-bold ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
                {(post.author.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex flex-col justify-center">
            <span className={`font-semibold text-sm leading-none ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
              {post.author.username}
            </span>
            {post.author.productivity_goal && (
              <span className="text-[11px] text-gray-500 leading-none mt-1">
                {post.author.productivity_goal}
              </span>
            )}
          </div>
        </button>

        <button
          onClick={() => setActionsOpen(true)}
          aria-label="More options"
          className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} p-1`}
        >
          <MoreHorizontal className="w-[20px] h-[20px]" />
        </button>
      </div>

      {/* Media: videos play inline, images render as before */}
      {post.media_url && (
        <div
          ref={mediaWrapRef}
          onClick={handleDoubleTap}
          className="relative w-full aspect-square bg-black overflow-hidden select-none cursor-pointer"
        >
          {mediaFailed ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111111] text-center px-6">
              <span className="text-[#9A9A9A] text-sm font-medium">This media couldn’t be loaded</span>
              <a
                href={post.media_url}
                target="_blank"
                rel="noreferrer"
                className="text-[#0095F6] text-xs font-semibold underline"
                onClick={(e) => e.stopPropagation()}
              >
                Open original
              </a>
            </div>
          ) : isVideo ? (
            <>
              <video
                ref={videoRef}
                src={videoPlaybackUrl(post.media_url)}
                poster={poster || undefined}
                className="w-full h-full object-cover"
                playsInline
                loop
                muted={isMuted}
                // Metadata only: the poster paints instantly and autoplay can
                // start from the first frames without downloading the whole clip.
                preload="metadata"
                onError={() => setMediaFailed(true)}
                onPlay={() => { setIsPlaying(true); setIsBuffering(false); }}
                onPause={() => setIsPlaying(false)}
                onWaiting={() => setIsBuffering(true)}
                onPlaying={() => setIsBuffering(false)}
                onCanPlay={() => setIsBuffering(false)}
              />
              <BufferingOverlay show={isBuffering} />
              {/* Tap target for play/pause, kept separate from double-tap like */}
              <button
                type="button"
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                onClick={(e) => { e.stopPropagation(); void togglePlayback(); }}
                className="absolute inset-0 w-full h-full flex items-center justify-center"
              >
                {!isPlaying && (
                  <span className="w-14 h-14 rounded-full bg-black/55 flex items-center justify-center backdrop-blur-sm">
                    <Play className="w-7 h-7 text-white fill-white translate-x-[1px]" />
                  </span>
                )}
              </button>
              {isMuted && (
                <span className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                  <VolumeX className="h-3.5 w-3.5" /> Tap for sound
                </span>
              )}
              <button
                type="button"
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                onClick={(e) => {
                  e.stopPropagation();
                  const el = videoRef.current;
                  if (el) {
                    const next = !isMuted;
                    el.muted = next;
                    setIsMuted(next);
                    feedSoundOn = !next;
                    try { localStorage.setItem('sanairo.reelsSound', next ? '0' : '1'); } catch { /* private mode */ }
                    if (!next) el.play().catch(() => {});
                  }
                }}
                className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-black/55 flex items-center justify-center text-white backdrop-blur-sm"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </>
          ) : (
            <>
              {!imageReady && <Skeleton className="absolute inset-0 w-full h-full rounded-none" />}
              <img
                src={post.media_url}
                alt={post.caption || 'Sanairo post media'}
                loading="lazy"
                decoding="async"
                onLoad={() => setImageReady(true)}
                onError={() => setMediaFailed(true)}
                className={`w-full h-full object-cover transition-opacity duration-300 ${imageReady ? 'opacity-100' : 'opacity-0'}`}
              />
            </>
          )}

          {/* Heart Pop Animation */}
          {showHeartPop && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <Heart className="w-24 h-24 fill-white text-white animate-heart-pop drop-shadow-md" />
            </div>
          )}
        </div>
      )}

      {/* Action Icon Row */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-4">
          <button
            onClick={handleLike}
            aria-label={post.is_liked_by_user ? 'Unlike post' : 'Like post'}
            className={`transition-all active:scale-125 ${
              post.is_liked_by_user ? 'text-[#FF3040]' : isDarkMode ? 'text-[#F5F5F5]' : 'text-black'
            }`}
          >
            <Heart
              className={`w-[26px] h-[26px] stroke-[1.5] ${post.is_liked_by_user ? 'fill-[#FF3040]' : ''}`}
            />
          </button>

          <button
            onClick={() => onOpenComments(post.id)}
            aria-label="Open comments"
            className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} hover:opacity-70 transition-opacity`}
          >
            <MessageCircle className="w-[26px] h-[26px] stroke-[1.5] transform -scale-x-100" />
          </button>

          <button
            onClick={handleShare}
            aria-label="Share post"
            className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} hover:opacity-70 transition-opacity`}
          >
            <Share2 className="w-[26px] h-[26px] stroke-[1.5]" />
          </button>
        </div>

        <button
          onClick={() => {
            toggleSave.mutate({ postId: post.id, isSaved: !!post.is_saved_by_user });
            showToast(post.is_saved_by_user ? 'Removed from saved' : 'Saved');
          }}
          aria-label={post.is_saved_by_user ? 'Remove from saved' : 'Save post'}
          aria-pressed={!!post.is_saved_by_user}
          className={`transition-opacity hover:opacity-70 ${
            post.is_saved_by_user ? 'text-[#0095F6]' : isDarkMode ? 'text-[#F5F5F5]' : 'text-black'
          }`}
        >
          <Bookmark className={`w-[26px] h-[26px] stroke-[1.5] ${post.is_saved_by_user ? 'fill-[#0095F6]' : ''}`} />
        </button>
      </div>

      {/* Likes & Caption */}
      <div className="px-3">
        <p className={`font-semibold text-sm mb-1 ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
          {post.like_count.toLocaleString()} likes
        </p>

        {post.caption && (
          <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
            <span className="font-semibold mr-1.5">{post.author.username}</span>
            {post.caption}
          </p>
        )}

        {post.comment_count > 0 && (
          <button
            onClick={() => onOpenComments(post.id)}
            className="text-[13px] text-gray-500 mt-1 hover:text-black transition-colors"
          >
            View all {post.comment_count} comments
          </button>
        )}

        <p className="text-[10px] text-gray-400 mt-1.5 uppercase tracking-wide">
          {timeAgo(post.created_at)}
        </p>
      </div>
      <PostActionsSheet post={post} open={actionsOpen} onClose={() => setActionsOpen(false)} />
    </article>
  );
};

// Memoised: liking one post must not re-render the whole feed.
export const PostCard = React.memo(PostCardComponent);
