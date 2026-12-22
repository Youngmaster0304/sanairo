import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Volume2, VolumeX, Film, Share2, Bookmark, MoreHorizontal, Plus, ArrowLeft } from 'lucide-react';
import { useFeedPosts, useToggleLike, useToggleSave } from '../../hooks/useSupabase';
import { Avatar } from '../ui/Avatar';
import { BufferingOverlay, Spinner } from '../ui/Spinner';
import { PostActionsSheet } from '../feed/PostActionsSheet';
import { sharePost } from '../../lib/share';
import { useUIStore } from '../../stores/useUIStore';
import { PostWithAuthor } from '../../types';
import { timeAgo } from '../../lib/time';
import { videoPlaybackUrl, videoPosterUrl } from '../../lib/feedMedia';

interface ReelsViewProps {
  onOpenComments: (postId: string) => void;
}

/**
 * Short reels: a full-height, snap-scrolling stream of video posts only.
 * One shared sound preference for the whole stream (remembered across reels
 * and visits). Only the reel actually on screen plays, so audio never
 * overlaps between items. Browsers require muted autoplay, so reels start
 * muted until the viewer taps for sound; after that gesture the preference
 * carries to every following reel. Real data only — no placeholder reels.
 */
export const ReelsView: React.FC<ReelsViewProps> = ({ onOpenComments }) => {
  const { data: posts = [], isLoading } = useFeedPosts();
  const reels = posts.filter((p) => p.media_type === 'video' && !!p.media_url);
  const [soundOn, setSoundOn] = useState(() => {
    try { return localStorage.getItem('sanairo.reelsSound') === '1'; } catch { return false; }
  });
  const reelFocusPostId = useUIStore((s) => s.reelFocusPostId);
  const setReelFocusPostId = useUIStore((s) => s.setReelFocusPostId);
  const setComposerOpen = useUIStore((s) => s.setComposerOpen);
  const setActiveTab = useUIStore((s) => s.setActiveTab);

  // Tapping a video in the home feed lands here: scroll that reel into view.
  useEffect(() => {
    if (!reelFocusPostId || reels.length === 0) return;
    const el = document.querySelector(`section[data-post-id="${reelFocusPostId}"]`);
    if (el) {
      el.scrollIntoView();
      const t = window.setTimeout(() => setReelFocusPostId(null), 1200);
      return () => window.clearTimeout(t);
    }
  }, [reelFocusPostId, reels, setReelFocusPostId]);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      try { localStorage.setItem('sanairo.reelsSound', next ? '1' : '0'); } catch { /* private mode */ }
      return next;
    });
  }, []);

  if (isLoading && reels.length === 0) {
    return (
      <div
        className="flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-3 bg-[radial-gradient(60%_45%_at_50%_35%,rgba(0,149,246,0.18),transparent_70%),#06080D]"
        aria-busy="true"
        aria-label="Loading reels"
      >
        <Spinner size={36} className="text-white/80" label="Loading reels" />
        <p className="text-xs font-medium tracking-wide text-white/55">Loading reels…</p>
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="relative isolate flex h-[calc(100vh-4rem)] flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(70%_50%_at_50%_25%,rgba(0,149,246,0.22),transparent_70%),#06080D] px-8 text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-[#7C5CFF]/20 blur-[80px]"
        />
        <div className="relative mb-2 flex h-20 w-20 items-center justify-center">
          <span className="absolute inset-0 rounded-[26px] bg-[#0095F6]/40 blur-xl" aria-hidden="true" />
          <span className="brand-gradient relative flex h-20 w-20 items-center justify-center rounded-[26px] text-white shadow-[0_20px_44px_-16px_rgba(0,149,246,0.95)] ring-1 ring-white/25">
            <Film className="h-9 w-9" />
          </span>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#6FBEFF]">Reels</p>
        <h2 className="font-display text-[22px] font-bold leading-tight text-white">Bring your ideas to life</h2>
        <p className="max-w-[280px] text-[13px] leading-relaxed text-white/60">
          Share a short video — a quick tip, a process, or something you just learned. It will show up here.
        </p>
        <div className="mt-3 flex flex-col items-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="ripple-host inline-flex items-center gap-2 rounded-full brand-gradient px-5 py-2.5 text-sm font-bold text-white shadow-[0_16px_34px_-14px_rgba(0,149,246,0.95)] ring-1 ring-white/20 transition-transform active:scale-[0.97]"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
            Create a reel
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="ripple-host inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-white/85 transition-colors hover:bg-white/[0.09]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to feed
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="no-scrollbar h-[calc(100vh-4rem)] snap-y snap-mandatory overflow-y-auto bg-black lg:mx-auto lg:my-6 lg:h-[calc(100vh-3rem)] lg:max-w-[430px] lg:rounded-[28px] lg:shadow-[0_40px_100px_-40px_rgba(0,0,0,0.95)] lg:ring-1 lg:ring-white/10">
      {reels.map((post) => (
        <ReelItem key={post.id} post={post} onOpenComments={onOpenComments} muted={!soundOn} onToggleMute={toggleSound} />
      ))}
    </div>
  );
};

const ReelItem: React.FC<{
  post: PostWithAuthor;
  onOpenComments: (postId: string) => void;
  muted: boolean;
  onToggleMute: () => void;
}> = ({ post, onOpenComments, muted, onToggleMute }) => {
  const like = useToggleLike();
  const toggleSave = useToggleSave();
  const { showToast } = useUIStore();
  const videoRef = useRef<HTMLVideoElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [buffering, setBuffering] = useState(true);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const isVideo = post.media_type === 'video';
  const poster = post.media_url ? videoPosterUrl(post.media_url) : null;

  // Keep the element's muted property in step with the shared preference.
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  // Play only while this reel is actually on screen; pause the rest so
  // audio never overlaps and off-screen videos stop buffering/playing.
  useEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.6) {
            video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      },
      { threshold: [0, 0.6, 1] }
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  if (!post) return null;

  return (
    <section
      ref={sectionRef}
      data-post-id={post.id}
      className="relative h-full w-full snap-start overflow-hidden bg-[#05070B]"
    >
      {isVideo ? (
        <>
          {poster && (
            <img
              src={poster}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}
          <video
            ref={videoRef}
            src={post.media_url ? videoPlaybackUrl(post.media_url) : undefined}
            poster={poster || undefined}
            className="relative h-full w-full object-cover"
            loop
            muted={muted}
            playsInline
            onClick={onToggleMute}
            onPlaying={() => setBuffering(false)}
            onWaiting={() => setBuffering(true)}
            onCanPlay={() => setBuffering(false)}
            onError={() => setBuffering(false)}
          />
          <BufferingOverlay show={buffering} />
        </>
      ) : (
        <img
          src={post.media_url || undefined}
          alt={post.caption || 'Reel'}
          className="h-full w-full object-cover"
        />
      )}

      {/* Readability gradients */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/85" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" />

      {/* Top chrome */}
      <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/40 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-white/95 backdrop-blur-md">
        <Film className="h-3.5 w-3.5 text-[#6FBEFF]" />
        Reels
      </div>

      {isVideo && (
        <>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute reel' : 'Mute reel'}
            aria-pressed={!muted}
            className="ripple-host absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white backdrop-blur-md transition-transform active:scale-90"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          {muted && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[36%] flex justify-center">
              <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
                <VolumeX className="h-4 w-4" />
                Tap for sound
              </span>
            </div>
          )}
        </>
      )}

      {/* Author + caption */}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-7 pr-20 text-white">
        <div className="mb-2.5 flex items-center gap-2.5">
          <div className="rounded-full p-[1.5px] story-ring">
            <div className="rounded-full p-[1.5px] bg-black/80">
              <Avatar src={post.author.avatar_url} alt={post.author.username} size="sm" />
            </div>
          </div>
          <span className="text-[13.5px] font-bold tracking-[-0.01em]">{post.author.username}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/70 backdrop-blur-sm">
            {timeAgo(post.created_at)}
          </span>
        </div>
        {post.caption &&
          (captionExpanded ? (
            <div className="no-scrollbar max-h-[42vh] overflow-y-auto pr-1">
              <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed text-white/95 [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]">{post.caption}</p>
              <button
                type="button"
                onClick={() => setCaptionExpanded(false)}
                aria-expanded={true}
                aria-label="Show less"
                className="mt-1 text-[12px] font-semibold text-white/70"
              >
                less
              </button>
            </div>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-white/95 [text-shadow:0_1px_6px_rgba(0,0,0,0.5)]">
              <span className="line-clamp-2">{post.caption}</span>
              {post.caption.length > 90 && (
                <button
                  type="button"
                  onClick={() => setCaptionExpanded(true)}
                  aria-expanded={false}
                  aria-label="Show full caption"
                  className="ml-1 font-semibold text-white/70"
                >
                  more
                </button>
              )}
            </p>
          ))}
        {post.content_tags?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {post.content_tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/10 bg-white/15 px-2 py-0.5 text-[10px] font-semibold backdrop-blur-md"
              >
                #{tag.replace(/^#/, '')}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Actions */}
      <div className="absolute bottom-24 right-3 flex flex-col items-center gap-3.5 text-white">
        <button
          type="button"
          onClick={() => like.mutate({ postId: post.id, isLiked: !!post.is_liked_by_user })}
          aria-label="Like reel"
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-transform active:scale-90">
            <Heart
              className={`h-[23px] w-[23px] transition-transform ${
                post.is_liked_by_user ? 'scale-110 fill-[#FF2E88] stroke-[#FF2E88]' : 'fill-transparent stroke-[1.9]'
              }`}
            />
          </span>
          <span className="text-[11px] font-bold [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">{post.like_count || 0}</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComments(post.id)}
          aria-label="Comment on reel"
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-transform active:scale-90">
            <MessageCircle className="h-[22px] w-[22px] stroke-[1.9]" />
          </span>
          <span className="text-[11px] font-bold [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">{post.comment_count || 0}</span>
        </button>

        <button
          type="button"
          onClick={async () => {
            const outcome = await sharePost(post);
            if (outcome === 'copied') showToast('Link copied to clipboard');
            else if (outcome === 'failed') showToast('Could not share this reel');
          }}
          aria-label="Share reel"
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-transform active:scale-90">
            <Share2 className="h-[20px] w-[20px] stroke-[1.9]" />
          </span>
          <span className="text-[10.5px] font-semibold [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">Share</span>
        </button>

        <button
          type="button"
          onClick={() => {
            toggleSave.mutate({ postId: post.id, isSaved: !!post.is_saved_by_user });
            showToast(post.is_saved_by_user ? 'Removed from saved' : 'Saved');
          }}
          aria-label={post.is_saved_by_user ? 'Remove from saved' : 'Save reel'}
          aria-pressed={!!post.is_saved_by_user}
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-transform active:scale-90">
            <Bookmark
              className={`h-[21px] w-[21px] stroke-[1.9] ${
                post.is_saved_by_user ? 'fill-[#0095F6] stroke-[#0095F6]' : ''
              }`}
            />
          </span>
          <span className="text-[10.5px] font-semibold [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">Save</span>
        </button>

        <button
          type="button"
          onClick={() => setActionsOpen(true)}
          aria-label="More reel options"
          className="flex flex-col items-center gap-1"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/40 shadow-[0_10px_26px_-10px_rgba(0,0,0,0.9)] backdrop-blur-md transition-transform active:scale-90">
            <MoreHorizontal className="h-[21px] w-[21px]" />
          </span>
          <span className="text-[10.5px] font-semibold [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">More</span>
        </button>
      </div>

      <PostActionsSheet post={post} open={actionsOpen} onClose={() => setActionsOpen(false)} />
    </section>
  );
};
