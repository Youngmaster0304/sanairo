import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Play,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PostWithAuthor } from '../../types';
import { useToggleLike, useToggleSave } from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { sharePost } from '../../lib/share';
import { videoPlaybackUrl, videoPosterUrl } from '../../lib/feedMedia';
import { timeAgo } from '../../lib/time';
import { Avatar } from '../ui/Avatar';
import { BufferingOverlay } from '../ui/Spinner';
import { PostActionsSheet } from './PostActionsSheet';

/**
 * Full-screen post viewer used by profile grids.
 *
 * Tapping a tile on a profile (yours or someone else's) opens the whole post
 * here: every photo and video in the post, caption, likes and the same
 * like / comment / share / save actions as the feed. One instance is mounted
 * at the app root and driven by `viewerPost` in the UI store, so it sits above
 * the public profile sheet and below bottom sheets (comments, actions).
 */
interface PostViewerModalProps {
  onOpenComments: (postId: string) => void;
}

export const PostViewerModal: React.FC<PostViewerModalProps> = ({ onOpenComments }) => {
  const post = useUIStore((s) => s.viewerPost);
  if (!post) return null;
  return <PostViewerInner key={post.id} post={post} onOpenComments={onOpenComments} />;
};

const ViewerVideo: React.FC<{
  url: string;
  active: boolean;
  videoClass: string;
}> = ({ url, active, videoClass }) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [buffering, setBuffering] = useState(true);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = muted;
    if (active) {
      el.play().catch(() => {
        // Unmuted playback can be blocked without a gesture; fall back to muted.
        el.muted = true;
        setMuted(true);
        el.play().catch(() => {});
      });
    } else {
      el.pause();
    }
  }, [active, muted]);

  return (
    <>
      <video
        ref={ref}
        src={videoPlaybackUrl(url)}
        poster={videoPosterUrl(url) || undefined}
        className={videoClass}
        loop
        playsInline
        muted={muted}
        preload="metadata"
        onClick={() => {
          const el = ref.current;
          if (!el) return;
          if (el.paused) el.play().catch(() => {});
          else el.pause();
        }}
        onPlay={() => {
          setPlaying(true);
          setBuffering(false);
        }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => setBuffering(false)}
        onCanPlay={() => setBuffering(false)}
        onError={() => setBuffering(false)}
      />
      {active && buffering && <BufferingOverlay show />}
      {active && !playing && !buffering && (
        <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55">
            <Play className="h-7 w-7 translate-x-[1px] fill-white text-white" />
          </span>
        </span>
      )}
      {active && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMuted((m) => !m);
          }}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          aria-pressed={!muted}
          className="ripple-host absolute bottom-3 right-3 z-20 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-black/70 px-3 py-2 text-[11px] font-semibold leading-none text-white ring-1 ring-white/15 transition-transform active:scale-95"
        >
          {muted ? <VolumeX className="h-4 w-4 shrink-0" /> : <Volume2 className="h-4 w-4 shrink-0" />}
          <span>{muted ? 'Sound off' : 'Sound on'}</span>
        </button>
      )}
    </>
  );
};

const PostViewerInner: React.FC<{ post: PostWithAuthor; onOpenComments: (postId: string) => void }> = ({
  post,
  onOpenComments,
}) => {
  const { isDarkMode, showToast, setViewerPost, setPublicProfileUsername } = useUIStore();
  const toggleLike = useToggleLike();
  const toggleSave = useToggleSave();
  const [liked, setLiked] = useState(!!post.is_liked_by_user);
  const [saved, setSaved] = useState(!!post.is_saved_by_user);
  const [likeCount, setLikeCount] = useState(post.like_count || 0);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  const overlayId = useId();
  const close = () => setViewerPost(null);
  const closeRef = useRef(close);
  closeRef.current = close;
  const registerOverlay = useUIStore((s) => s.registerOverlay);
  const unregisterOverlay = useUIStore((s) => s.unregisterOverlay);

  // Android hardware back closes the viewer (topmost overlay first).
  useEffect(() => {
    registerOverlay(overlayId, () => closeRef.current());
    return () => unregisterOverlay(overlayId);
  }, [overlayId, registerOverlay, unregisterOverlay]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // A bottom sheet (comments, actions) stacked above the viewer handles its
      // own Escape; only close the viewer when nothing sits on top of it.
      const stack = useUIStore.getState().overlayStack;
      if (stack.length > 0 && stack[stack.length - 1].id !== overlayId) return;
      closeRef.current();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overlayId]);

  const items =
    post.media_items && post.media_items.length > 0
      ? post.media_items
      : post.media_url
        ? [{ url: post.media_url, media_type: post.media_type }]
        : [];
  const isCarousel = items.length > 1;

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const faint = isDarkMode ? 'text-[#6E6E6E]' : 'text-slate-400';
  const hairline = isDarkMode ? 'border-white/10' : 'border-black/10';
  const panel = isDarkMode ? 'bg-[#0A0A0B]' : 'bg-white';

  const handleLike = () => {
    // Optimistic and always responsive: a quick second tap fires the opposite
    // mutation, and Postgres keeps one like row either way (last tap wins).
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => Math.max(0, c + (next ? 1 : -1)));
    toggleLike.mutate(
      { postId: post.id, isLiked: liked },
      {
        onError: () => {
          setLiked(!next);
          setLikeCount((c) => Math.max(0, c + (next ? -1 : 1)));
          showToast('Could not update like. Try again.');
        },
      }
    );
  };

  const handleSave = () => {
    const next = !saved;
    setSaved(next);
    toggleSave.mutate(
      { postId: post.id, isSaved: saved },
      {
        onError: () => {
          setSaved(!next);
          showToast('Could not update saved posts. Try again.');
        },
      }
    );
    showToast(next ? 'Saved' : 'Removed from saved');
  };

  const handleShare = async () => {
    const result = await sharePost(post);
    if (result === 'copied') showToast('Link copied to clipboard');
    else if (result === 'failed') showToast('Could not share this post');
  };

  const openAuthor = () => {
    close();
    setPublicProfileUsername(post.author.username);
  };

  const scrollToIndex = (index: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    el.scrollTo({ left: clamped * el.clientWidth, behavior: 'smooth' });
    setCarouselIndex(clamped);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-stretch justify-center bg-black/80 md:items-center md:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Post by @${post.author.username}`}
        className={`flex h-full w-full flex-col overflow-hidden md:h-[min(92vh,820px)] md:w-[520px] md:rounded-2xl md:border ${panel} ${hairline}`}
      >
        {/* Header */}
        <div className={`flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2.5 ${hairline}`}>
          <button
            type="button"
            onClick={openAuthor}
            aria-label={`View ${post.author.username}'s profile`}
            className="ripple-host flex min-w-0 items-center gap-2.5 rounded-full py-0.5 pr-3 text-left"
          >
            <Avatar src={post.author.avatar_url || undefined} alt={post.author.username} size="sm" />
            <span className="min-w-0">
              <span className={`block truncate text-sm font-bold leading-tight ${ink}`}>{post.author.username}</span>
              {post.author.display_name && post.author.display_name !== post.author.username && (
                <span className={`block truncate text-[11px] leading-tight ${soft}`}>{post.author.display_name}</span>
              )}
            </span>
          </button>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setActionsOpen(true)}
              aria-label="More options"
              className={`ripple-host flex h-9 w-9 items-center justify-center rounded-full transition-colors ${ink} ${
                isDarkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-black/[0.05]'
              }`}
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={close}
              aria-label="Close post"
              className={`ripple-host flex h-9 w-9 items-center justify-center rounded-full transition-colors ${ink} ${
                isDarkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-black/[0.05]'
              }`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media: on phones it fills all the space between header and caption,
            on wider screens it is a fixed stage. Media is always absolutely
            positioned inside this box so it can never collapse into a side
            column or get cropped by flex sizing. */}
        {items.length > 0 && (
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-black">
            {isCarousel ? (
              <>
                <div
                  ref={scrollRef}
                  className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    if (el.clientWidth > 0) setCarouselIndex(Math.round(el.scrollLeft / el.clientWidth));
                  }}
                >
                  {items.map((item, i) => (
                    <div key={i} className="relative h-full min-w-full snap-center overflow-hidden bg-black">
                      {item.media_type === 'video' ? (
                        <ViewerVideo url={item.url} active={i === carouselIndex} videoClass="absolute inset-0 h-full w-full object-contain" />
                      ) : (
                        <img
                          src={item.url}
                          alt={post.caption || 'Sanairo post media'}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          className="absolute inset-0 h-full w-full object-contain"
                        />
                      )}
                    </div>
                  ))}
                </div>
                <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">
                  {carouselIndex + 1}/{items.length}
                </span>
                {carouselIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => scrollToIndex(carouselIndex - 1)}
                    aria-label="Previous media"
                    className="ripple-host absolute left-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-transform active:scale-90"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
                {carouselIndex < items.length - 1 && (
                  <button
                    type="button"
                    onClick={() => scrollToIndex(carouselIndex + 1)}
                    aria-label="Next media"
                    className="ripple-host absolute right-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-transform active:scale-90"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
                <div className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1.5">
                  {items.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        i === carouselIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/45'
                      }`}
                    />
                  ))}
                </div>
              </>
            ) : items[0].media_type === 'video' ? (
              <ViewerVideo url={items[0].url} active videoClass="absolute inset-0 h-full w-full object-contain" />
            ) : (
              <img
                src={items[0].url}
                alt={post.caption || 'Sanairo post media'}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain"
              />
            )}
          </div>
        )}

        {/* Actions + caption; always visible below the media, scrolls when tall */}
        <div
          className={`overscroll-contain ${
            items.length > 0
              ? 'max-h-[42vh] shrink-0 overflow-y-auto md:max-h-[38vh]'
              : 'min-h-0 flex-1 overflow-y-auto'
          }`}
        >
          <div className="flex items-center justify-between px-2 pt-2">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleLike}
                aria-label={liked ? 'Unlike post' : 'Like post'}
                aria-pressed={liked}
                className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90 ${
                  liked ? 'text-[#FF3040]' : ink
                }`}
              >
                <Heart
                  className={`h-[25px] w-[25px] ${liked ? 'scale-105 fill-[#FF3040] stroke-[1.8]' : 'stroke-[1.7]'}`}
                />
              </button>
              <button
                type="button"
                onClick={() => onOpenComments(post.id)}
                aria-label="Open comments"
                className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90 ${ink}`}
              >
                <MessageCircle className="h-[25px] w-[25px] -scale-x-100 stroke-[1.7]" />
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share post"
                className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90 ${ink}`}
              >
                <Share2 className="h-[24px] w-[24px] stroke-[1.7]" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleSave}
              aria-label={saved ? 'Remove from saved' : 'Save post'}
              aria-pressed={saved}
              className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-90 ${
                saved ? 'text-[#0095F6]' : ink
              }`}
            >
              <Bookmark className={`h-[24px] w-[24px] stroke-[1.7] ${saved ? 'fill-[#0095F6]' : ''}`} />
            </button>
          </div>

          <div className="px-4 pb-5 pt-0.5">
            <p className={`text-[13px] font-bold ${ink}`}>
              {likeCount.toLocaleString()} {likeCount === 1 ? 'like' : 'likes'}
            </p>

            {post.caption && (
              <p className={`mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed ${isDarkMode ? 'text-[#E4E4E4]' : 'text-slate-700'}`}>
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
                      isDarkMode ? 'bg-[#0095F6]/10 text-[#4DAFFF]' : 'bg-[#0095F6]/10 text-[#0077D4]'
                    }`}
                  >
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenComments(post.id)}
              className={`mt-2 block text-[13px] font-medium transition-colors hover:text-[#4DAFFF] ${soft}`}
            >
              {post.comment_count > 0
                ? `View all ${post.comment_count} ${post.comment_count === 1 ? 'comment' : 'comments'}`
                : 'Add a comment'}
            </button>

            <p className={`mt-2 text-[10px] font-semibold uppercase tracking-[0.14em] ${faint}`}>
              {timeAgo(post.created_at)}
            </p>
          </div>
        </div>
      </div>

      <PostActionsSheet post={post} open={actionsOpen} onClose={() => setActionsOpen(false)} />
    </div>,
    document.body
  );
};
