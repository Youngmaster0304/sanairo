import React, { useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Share2, Bookmark, MoreHorizontal, Play, Volume2, VolumeX, Repeat2 as RepeatIcon } from 'lucide-react';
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
          onClick={() => {
            if (authorHasStory) setStoryAuthorId(post.author_id);
            else setPublicProfileUsername(post.author.username);
          }}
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
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#111111] px-6 text-center">
              <span className="text-sm font-medium text-[#9A9A9A]">This media couldn’t be loaded</span>
              <a
                href={mediaItems[0].url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-[#0095F6] underline"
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
              <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white">
                {carouselIndex + 1}/{mediaItems.length}
              </span>
              <div className="pointer-events-none absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
                {mediaItems.map((_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 w-1.5 rounded-full ${i === carouselIndex ? 'bg-white' : 'bg-white/40'}`}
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
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm">
                    <Play className="h-7 w-7 translate-x-[1px] fill-white text-white" />
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={handleMuteToggle}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                aria-pressed={!isMuted}
                className="ripple-host absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-2 text-[11px] font-semibold text-white backdrop-blur-sm"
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
