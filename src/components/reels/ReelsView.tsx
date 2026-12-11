import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, MessageCircle, Volume2, VolumeX, Film, Share2, Bookmark, MoreHorizontal } from 'lucide-react';
import { useFeedPosts, useToggleLike, useToggleSave } from '../../hooks/useSupabase';
import { Avatar } from '../ui/Avatar';
import { BufferingOverlay, Spinner } from '../ui/Spinner';
import { PostActionsSheet } from '../feed/PostActionsSheet';
import { sharePost } from '../../lib/share';
import { useUIStore } from '../../stores/useUIStore';
import { PostWithAuthor } from '../../types';
import { timeAgo } from '../../lib/time';
import { videoPlaybackUrl } from '../../lib/feedMedia';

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
      <div className="flex h-[80vh] flex-col items-center justify-center gap-3 bg-black" aria-busy="true" aria-label="Loading reels">
        <Spinner size={36} className="text-white/70" label="Loading reels" />
        <p className="text-xs text-white/50">Loading reels…</p>
      </div>
    );
  }

  if (reels.length === 0) {
    return (
      <div className="flex h-[80vh] flex-col items-center justify-center gap-3 bg-black px-8 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10">
          <Film className="h-9 w-9 text-[#0095F6]" />
        </div>
        <p className="text-sm font-semibold text-white">No reels yet</p>
        <p className="text-xs text-white/60">
          Share a short video and it will show up here.
        </p>
      </div>
    );
  }

  return (
    <div className="no-scrollbar h-[calc(100dvh-4rem)] snap-y snap-mandatory overflow-y-auto bg-black lg:mx-auto lg:my-6 lg:h-[calc(100dvh-3rem)] lg:max-w-[430px] lg:rounded-2xl lg:ring-1 lg:ring-white/10">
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
    <section ref={sectionRef} data-post-id={post.id} className="relative h-full w-full snap-start overflow-hidden">
      {isVideo ? (
        <>
          <video
            ref={videoRef}
            src={post.media_url ? videoPlaybackUrl(post.media_url) : undefined}
            className="h-full w-full object-cover"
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

      {/* Readability gradient */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80" />

      {isVideo && (
        <>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute reel' : 'Mute reel'}
            aria-pressed={!muted}
            className="ripple-host absolute right-3 top-4 rounded-full bg-black/50 p-2.5 text-white backdrop-blur"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          {muted && (
            <div className="pointer-events-none absolute inset-x-0 bottom-[36%] flex justify-center">
              <span className="flex items-center gap-1.5 rounded-full bg-black/55 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur">
                <VolumeX className="h-4 w-4" /> Tap for sound
              </span>
            </div>
          )}
        </>
      )}

      {/* Author + caption */}
      <div className="absolute inset-x-0 bottom-0 px-4 pb-6 pr-20 text-white">
        <div className="mb-2 flex items-center gap-2">
          <Avatar src={post.author.avatar_url} alt={post.author.username} size="sm" />
          <span className="text-sm font-semibold">{post.author.username}</span>
          <span className="text-[10px] text-white/60">{timeAgo(post.created_at)}</span>
        </div>
        {post.caption &&
          (captionExpanded ? (
            <div className="max-h-[42vh] overflow-y-auto pr-1">
              <p className="whitespace-pre-wrap text-sm leading-snug text-white/95">{post.caption}</p>
              <button
                type="button"
                onClick={() => setCaptionExpanded(false)}
                aria-expanded={true}
                aria-label="Show less"
                className="mt-1 text-sm font-semibold text-white/70"
              >
                less
              </button>
            </div>
          ) : (
            <p className="text-sm leading-snug text-white/90">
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
              <span key={tag} className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold backdrop-blur">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Actions */}
      <div className="absolute bottom-24 right-3 flex flex-col items-center gap-5 text-white">
        <button
          onClick={() => like.mutate({ postId: post.id, isLiked: !!post.is_liked_by_user })}
          aria-label="Like reel"
          className="flex flex-col items-center gap-1"
        >
          <Heart
            className={`h-8 w-8 ${post.is_liked_by_user ? 'fill-[#FF2E88] text-[#FF2E88]' : 'fill-transparent'}`}
          />
          <span className="text-[11px] font-semibold">{post.like_count || 0}</span>
        </button>

        <button
          onClick={() => onOpenComments(post.id)}
          aria-label="Comment on reel"
          className="flex flex-col items-center gap-1"
        >
          <MessageCircle className="h-8 w-8" />
          <span className="text-[11px] font-semibold">{post.comment_count || 0}</span>
        </button>

        <button
          onClick={async () => {
            const outcome = await sharePost(post);
            if (outcome === 'copied') showToast('Link copied to clipboard');
            else if (outcome === 'failed') showToast('Could not share this reel');
          }}
          aria-label="Share reel"
          className="flex flex-col items-center gap-1"
        >
          <Share2 className="h-7 w-7" />
          <span className="text-[11px] font-semibold">Share</span>
        </button>

        <button
          onClick={() => {
            toggleSave.mutate({ postId: post.id, isSaved: !!post.is_saved_by_user });
            showToast(post.is_saved_by_user ? 'Removed from saved' : 'Saved');
          }}
          aria-label={post.is_saved_by_user ? 'Remove from saved' : 'Save reel'}
          aria-pressed={!!post.is_saved_by_user}
          className="flex flex-col items-center gap-1"
        >
          <Bookmark className={`h-7 w-7 ${post.is_saved_by_user ? 'fill-[#0095F6] text-[#0095F6]' : ''}`} />
          <span className="text-[11px] font-semibold">Save</span>
        </button>

        <button
          onClick={() => setActionsOpen(true)}
          aria-label="More reel options"
          className="flex flex-col items-center gap-1"
        >
          <MoreHorizontal className="h-7 w-7" />
          <span className="text-[11px] font-semibold">More</span>
        </button>
      </div>

      <PostActionsSheet post={post} open={actionsOpen} onClose={() => setActionsOpen(false)} />
    </section>
  );
};

