import React, { useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Share2, Bookmark, MoreHorizontal, Play, Volume2, VolumeX, Repeat2 as RepeatIcon, Sparkles } from 'lucide-react';
import { PostWithAuthor } from '../../types';
import { useStories, useToggleLike, useToggleSave } from '../../hooks/useSupabase';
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
let feedSoundOn = false;

const PostCardComponent: React.FC<PostCardProps> = ({ post, onOpenComments }) => {
  const toggleLike = useToggleLike();
  const toggleSave = useToggleSave();
  const { isDarkMode, showToast, sharedPostId, setPublicProfileUsername, setActiveTab, setReelFocusPostId, setStoryAuthorId } = useUIStore();
  const { data: allStories = [] } = useStories();
  const authorHasStory = allStories.some((s) => s.author_id === post.author_id);
  const isHighlighted = sharedPostId === post.id;
  const [showHeartPop, setShowHeartPop] = useState(false);
  const lastTapRef = useRef(0);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const [mediaFailed, setMediaFailed] = useState(false);
  const [isMuted, setIsMuted] = useState(() => !feedSoundOn);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [imgAspect, setImgAspect] = useState<number | null>(null);
  const navTimerRef = useRef<number | undefined>(undefined);
  const [imageReady, setImageReady] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaWrapRef = useRef<HTMLDivElement>(null);
  const userPausedRef = useRef(false);

  const mediaItems =
    post.media_items && post.media_items.length > 0
      ? post.media_items
      : post.media_url
        ? [{ url: post.media_url, media_type: post.media_type }]
        : [];
  const isCarousel = mediaItems.length > 1;
  const isVideo = mediaItems[0]?.media_type === 'video';
  const poster = isVideo && post.media_url ? videoPosterUrl(post.media_url) : null;

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-slate-900';
  const soft = isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500';
  const faint = isDarkMode ? 'text-[#667085]' : 'text-slate-400';

  const handleLike = () => {
    toggleLike.mutate({ postId: post.id, isLiked: !!post.is_liked_by_user });
  };

  // Pointer-based taps: real finger taps drift a few px and become scrolls,
  // which cancels click events entirely — that is why button clicks felt dead
  // on phones while synthetic clicks worked in tests. A tap = pointerdown/up
  // within 14px of movement.
  const handleMediaPointerDown = (e: React.PointerEvent) => {
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMediaPointerUp = (e: React.PointerEvent) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!start) return;
    const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (moved > 14) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const now = Date.now();
    if (now - lastTapRef.current < 350) {
      // Double tap: like (and cancel any pending single-tap action)
      window.clearTimeout(navTimerRef.current);
      if (!post.is_liked_by_user) handleLike();
      setShowHeartPop(true);
      window.setTimeout(() => setShowHeartPop(false), 800);
      lastTapRef.current = 0;
      return;
    }
    lastTapRef.current = now;
    handleVideoTap();
  };

  const applyMuted = (next: boolean) => {
    const el = videoRef.current;
    if (el) {
      el.muted = next;
      el.defaultMuted = next;
      if (next) el.setAttribute('muted', '');
      else el.removeAttribute('muted');
      el.volume = 1;
      if (!next) el.play().catch(() => {});
    }
    setIsMuted(next);
    feedSoundOn = !next;
    try { localStorage.setItem('sanairo.reelsSound', next ? '0' : '1'); } catch { /* private mode */ }
  };

  const handleMuteToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    applyMuted(!isMuted);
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

  useEffect(() => () => window.clearTimeout(navTimerRef.current), []);

  const goToReel = () => {
    setReelFocusPostId(post.id);
    setActiveTab('reels');
  };

  /** First tap on a muted video unmutes in place; a later tap opens Reels. */
  const handleVideoTap = () => {
    if (isMuted && videoRef.current) {
      applyMuted(false);
      return;
    }
    window.clearTimeout(navTimerRef.current);
    navTimerRef.current = window.setTimeout(goToReel, 320);
  };

  return (
    <article
      data-post-id={post.id}
      className={`group/card relative mb-3 scroll-mt-24 overflow-hidden transition-shadow duration-500 lg:mb-5 lg:rounded-[26px] lg:ring-1 lg:shadow-[0_34px_90px_-56px_rgba(0,0,0,0.95)] ${
        isDarkMode
          ? 'bg-[#0B0E15]/90 lg:ring-white/[0.06]'
          : 'bg-white shadow-[0_24px_70px_-52px_rgba(15,23,42,0.4)] lg:ring-black/[0.05]'
      } ${
        isHighlighted
          ? 'ring-2 ring-[#0095F6] lg:ring-2 shadow-[0_0_0_4px_rgba(0,149,246,0.18)]'
          : ''
      }`}
      // Skip layout/paint for cards far outside the viewport: this is what
      // keeps the feed smooth when a user has scrolled through dozens of posts.
      style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 640px' }}
    >
      {post.reposted_by && (
        <div className={`flex items-center gap-1.5 px-4 pt-3 text-[11px] font-semibold ${soft}`}>
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0095F6]/12 text-[#4DAFFF]">
            <RepeatIcon className="h-3 w-3" />
          </span>
          Reposted by {post.reposted_by.username}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <button
          type="button"
          onClick={() => {
            if (authorHasStory) setStoryAuthorId(post.author_id);
            else setPublicProfileUsername(post.author.username);
          }}
          aria-label={`View ${post.author.username}'s profile`}
          className="ripple-host group/author flex min-w-0 items-center gap-3 rounded-full py-0.5 pr-3 text-left"
        >
          <div
            className={`relative shrink-0 rounded-full p-[2px] transition-transform duration-200 group-active/author:scale-95 ${
              authorHasStory ? 'story-ring story-glow' : isDarkMode ? 'bg-white/[0.12]' : 'bg-slate-200'
            }`}
          >
            <div className={`rounded-full p-[2px] ${isDarkMode ? 'bg-[#0B0E15]' : 'bg-white'}`}>
              <div className={`h-[42px] w-[42px] overflow-hidden rounded-full ${isDarkMode ? 'bg-[#171C27]' : 'bg-slate-100'}`}>
                {post.author.avatar_url ? (
                  <img src={post.author.avatar_url} alt={post.author.username} className="h-full w-full object-cover" />
                ) : (
                  // A stranger's stock face reads as a bug; the initial does not.
                  <span className={`flex h-full w-full items-center justify-center text-sm font-bold ${ink}`}>
                    {(post.author.username || 'S').slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-col justify-center gap-1">
            <span className={`truncate text-[14px] font-bold leading-none tracking-[-0.01em] ${ink}`}>
              {post.author.username}
            </span>
            {post.author.productivity_goal ? (
              <span className={`flex items-center gap-1 truncate text-[11px] leading-none ${soft}`}>
                <Sparkles className="h-3 w-3 shrink-0 text-[#4DAFFF]" aria-hidden="true" />
                {post.author.productivity_goal}
              </span>
            ) : (
              <span className={`text-[11px] leading-none ${faint}`}>Sanairo creator</span>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActionsOpen(true)}
          aria-label="More options"
          className={`ripple-host flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors active:scale-95 ${
            isDarkMode ? 'text-[#C7D2E3] hover:bg-white/[0.06] hover:text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
        </button>
      </div>

      {/* Media: edge-to-edge; videos autoplay muted in view, images keep their aspect (4:5-centric), >1 items become a swipe carousel */}
      {mediaItems.length > 0 && (
        <div
          ref={mediaWrapRef}
          onPointerDown={handleMediaPointerDown}
          onPointerUp={handleMediaPointerUp}
          className="relative left-1/2 aspect-[4/5] w-screen max-w-[100vw] -translate-x-1/2 cursor-pointer touch-pan-y select-none overflow-hidden bg-black lg:left-auto lg:w-full lg:translate-x-0"
          style={!isCarousel && imgAspect ? { aspectRatio: String(imgAspect) } : undefined}
        >
          {mediaFailed ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#121826] to-[#0A0D14] px-6 text-center">
              <span className="text-sm font-medium text-[#9A9A9A]">This media couldn’t be loaded</span>
              <a
                href={mediaItems[0].url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[#4DAFFF] underline"
                onClick={(e) => e.stopPropagation()}
              >
                Open original
              </a>
            </div>
          ) : isCarousel ? (
            <>
              <div
                className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  setCarouselIndex(Math.round(el.scrollLeft / el.clientWidth));
                }}
              >
                {mediaItems.map((item, i) => (
                  <div key={i} className="relative h-full min-w-full snap-center">
                    {item.media_type === 'video' ? (
                      <>
                        <video
                          src={videoPlaybackUrl(item.url)}
                          poster={videoPosterUrl(item.url) || undefined}
                          className="h-full w-full object-cover"
                          playsInline
                          loop
                          muted
                          preload="metadata"
                          onError={() => setMediaFailed(true)}
                        />
                        <span className="pointer-events-none absolute inset-0" />
                      </>
                    ) : (
                      <img
                        src={item.url}
                        alt={post.caption || 'Sanairo post media'}
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                        onError={() => setMediaFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                ))}
              </div>
              <span className="pointer-events-none absolute right-3 top-3 rounded-full border border-white/10 bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                {carouselIndex + 1}/{mediaItems.length}
              </span>
              <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-sm">
                {mediaItems.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-200 ${
                      i === carouselIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/45'
                    }`}
                  />
                ))}
              </div>
            </>
          ) : isVideo ? (
            <>
              <video
                ref={videoRef}
                src={videoPlaybackUrl(mediaItems[0].url)}
                poster={poster || undefined}
                className="h-full w-full object-cover"
                playsInline
                loop
                muted={isMuted}
                preload="metadata"
                onError={() => setMediaFailed(true)}
                onPlay={() => { setIsPlaying(true); setIsBuffering(false); }}
                onPause={() => setIsPlaying(false)}
                onWaiting={() => setIsBuffering(true)}
                onPlaying={() => setIsBuffering(false)}
                onCanPlay={() => setIsBuffering(false)}
                onLoadedMetadata={(e) => {
                  const t = e.currentTarget;
                  if (t.videoWidth > 0 && t.videoHeight > 0) {
                    const ratio = t.videoWidth / t.videoHeight;
                    setImgAspect(Math.min(1.91, Math.max(0.5, ratio)));
                  }
                }}
              />
              <BufferingOverlay show={isBuffering} />
              {/* Play badge while paused; taps go through the wrapper's
                  pointer logic (movement-tolerant, unlike click on phones) */}
              {!isPlaying && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/20 bg-black/45 shadow-[0_12px_36px_-10px_rgba(0,0,0,0.8)] backdrop-blur-md">
                    <Play className="h-7 w-7 translate-x-[1px] fill-white text-white" />
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={handleMuteToggle}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                aria-pressed={!isMuted}
                className="ripple-host absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-2 text-[11px] font-semibold text-white backdrop-blur-md transition-transform active:scale-95"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                {isMuted ? 'Sound off' : 'Sound on'}
              </button>
            </>
          ) : (
            <>
              {!imageReady && <Skeleton className="absolute inset-0 h-full w-full rounded-none" />}
              <img
                src={mediaItems[0].url}
                alt={post.caption || 'Sanairo post media'}
                loading="lazy"
                decoding="async"
                draggable={false}
                onLoad={(e) => {
                  setImageReady(true);
                  const t = e.currentTarget;
                  if (t.naturalWidth > 0 && t.naturalHeight > 0) {
                    const ratio = t.naturalWidth / t.naturalHeight;
                    setImgAspect(Math.min(1.91, Math.max(0.5, ratio)));
                  }
                }}
                onError={() => setMediaFailed(true)}
                className={`h-full w-full object-cover transition-opacity duration-300 ${imageReady ? 'opacity-100' : 'opacity-0'}`}
              />
            </>
          )}

          {/* Heart Pop Animation */}
          {showHeartPop && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <Heart className="h-24 w-24 animate-heart-pop fill-white text-white drop-shadow-md" />
            </div>
          )}
        </div>
      )}

      {/* Action Icon Row */}
      <div className="flex items-center justify-between px-3 pt-3">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleLike}
            aria-label={post.is_liked_by_user ? 'Unlike post' : 'Like post'}
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 hover:bg-[#FF3040]/10 active:scale-90 ${
              post.is_liked_by_user ? 'text-[#FF3040]' : ink
            }`}
          >
            <Heart
              className={`h-[25px] w-[25px] transition-transform duration-200 ${
                post.is_liked_by_user ? 'scale-105 fill-[#FF3040] stroke-[1.8]' : 'stroke-[1.7]'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => onOpenComments(post.id)}
            aria-label="Open comments"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 hover:bg-[#0095F6]/10 hover:text-[#4DAFFF] active:scale-90 ${ink}`}
          >
            <MessageCircle className="h-[25px] w-[25px] -scale-x-100 stroke-[1.7]" />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share post"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 hover:bg-[#0095F6]/10 hover:text-[#4DAFFF] active:scale-90 ${ink}`}
          >
            <Share2 className="h-[24px] w-[24px] stroke-[1.7]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            toggleSave.mutate({ postId: post.id, isSaved: !!post.is_saved_by_user });
            showToast(post.is_saved_by_user ? 'Removed from saved' : 'Saved');
          }}
          aria-label={post.is_saved_by_user ? 'Remove from saved' : 'Save post'}
          aria-pressed={!!post.is_saved_by_user}
          className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 hover:bg-[#0095F6]/10 active:scale-90 ${
            post.is_saved_by_user ? 'text-[#4DAFFF]' : ink
          }`}
        >
          <Bookmark className={`h-[24px] w-[24px] stroke-[1.7] ${post.is_saved_by_user ? 'fill-[#0095F6]' : ''}`} />
        </button>
      </div>

      {/* Likes, Caption & Meta */}
      <div className="px-4 pb-4 pt-1">
        <p className={`text-[13px] font-bold tracking-[-0.01em] ${ink}`}>
          {post.like_count.toLocaleString()} {post.like_count === 1 ? 'like' : 'likes'}
        </p>

        {post.caption && (
          <p className={`mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed ${isDarkMode ? 'text-[#DCE3EE]' : 'text-slate-700'}`}>
            <span className={`mr-1.5 font-bold ${ink}`}>{post.author.username}</span>
            {post.caption}
          </p>
        )}

        {post.content_tags && post.content_tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {post.content_tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                  isDarkMode ? 'bg-[#0095F6]/10 text-[#6FBEFF]' : 'bg-[#0095F6]/8 text-[#0077D4]'
                }`}
              >
                #{tag.replace(/^#/, '')}
              </span>
            ))}
          </div>
        )}

        {post.comment_count > 0 && (
          <button
            type="button"
            onClick={() => onOpenComments(post.id)}
            className={`mt-1.5 block text-[13px] font-medium transition-colors hover:text-[#4DAFFF] ${soft}`}
          >
            View all {post.comment_count} {post.comment_count === 1 ? 'comment' : 'comments'}
          </button>
        )}

        <p className={`mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] ${faint}`}>
          {timeAgo(post.created_at)}
        </p>
      </div>
      <PostActionsSheet post={post} open={actionsOpen} onClose={() => setActionsOpen(false)} />
    </article>
  );
};

// Memoised: liking one post must not re-render the whole feed.
export const PostCard = React.memo(PostCardComponent);
