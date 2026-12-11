import React, { useEffect, useId, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Trash2, Heart, MessageCircle, Send } from 'lucide-react';
import { useSendMessage, useStartConversation } from '../../hooks/useMessages';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { useDeleteStory, useUpdateStoryCaption } from '../../hooks/useSupabase';
import { videoPlaybackUrl } from '../../lib/feedMedia';
import { Story } from '../../../lib/types';
import { timeAgo } from '../../lib/time';
import { BufferingOverlay } from '../ui/Spinner';

interface StoryViewerProps {
  stories: Story[];
  onClose: () => void;
}

const IMAGE_DURATION_MS = 5000;

/**
 * Fullscreen story player. Images advance on a timer (with the tap-anywhere
 * progress bar), videos advance when playback ends. Tapping the right third
 * goes forward, the left third goes back.
 */
export const StoryViewer: React.FC<StoryViewerProps> = ({ stories, onClose }) => {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [buffering, setBuffering] = useState(true);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [optionsView, setOptionsView] = useState<'menu' | 'edit' | 'delete'>('menu');
  const [captionDraft, setCaptionDraft] = useState('');
  const me = useAuthStore((st) => st.user);
  const { showToast } = useUIStore();
  const updateCaption = useUpdateStoryCaption();
  const deleteStory = useDeleteStory();
  const timerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const current = stories[index];

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const goNext = () => {
    clearTimer();
    setBuffering(true);
    setProgress(0);
    setIndex((i) => {
      if (i + 1 >= stories.length) {
        onClose();
        return i;
      }
      return i + 1;
    });
  };

  const goPrev = () => {
    clearTimer();
    setBuffering(true);
    setProgress(0);
    setIndex((i) => (i - 1 < 0 ? 0 : i - 1));
  };

  useEffect(() => {
    if (!current) return;
    setProgress(0);

    if (current.media_type === 'video') {
      // Video drives its own progress; just make sure it starts.
      const el = videoRef.current;
      if (el) {
        el.currentTime = 0;
        void el.play().catch(() => {});
      }
      return;
    }

    const startedAt = Date.now();
    timerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - startedAt) / IMAGE_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) goNext();
    }, 50);

    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, current?.id]);

  // Reset the viewer when it is opened for a different author.
  useEffect(() => {
    setIndex(0);
    setProgress(0);
  }, [stories[0]?.author_id]);

  useEffect(() => clearTimer, []);

  const overlayId = useId();
  const registerOverlay = useUIStore((s) => s.registerOverlay);
  const unregisterOverlay = useUIStore((s) => s.unregisterOverlay);
  useEffect(() => {
    registerOverlay(overlayId, onClose);
    return () => unregisterOverlay(overlayId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!current) return null;

  const authorName = current.author?.username || 'Sanairo';
  const isOwnStory = !!me && (current.author?.id === me.id || current.author_id === me.id);
  const startConversation = useStartConversation();
  const sendMessage = useSendMessage();
  const [reacted, setReacted] = useState(false);
  const [reacting, setReacting] = useState(false);
  const authorId = current.author?.id || current.author_id;

  const handleReply = () => {
    if (!authorId) return;
    window.dispatchEvent(new CustomEvent('sanairo:open-dm', { detail: { userId: authorId } }));
    onClose();
  };

  const handleReact = async () => {
    if (!authorId || reacting) return;
    setReacting(true);
    try {
      const cid = await startConversation.mutateAsync(authorId);
      await sendMessage.mutateAsync({ conversationId: cid, body: '❤️' });
      setReacted(true);
      showToast('Reaction sent');
    } catch {
      showToast('Could not send reaction');
    } finally {
      setReacting(false);
    }
  };

  const handleShareStory = async () => {
    try {
      if (typeof navigator !== 'undefined' && 'share' in navigator) {
        await navigator.share({ title: 'Sanairo story', url: current.media_url });
      } else {
        await (navigator as Navigator & { clipboard?: Clipboard }).clipboard?.writeText(current.media_url);
        showToast('Story link copied');
      }
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const openOptions = () => {
    clearTimer();
    setCaptionDraft(current.caption || '');
    setOptionsView('menu');
    setOptionsOpen(true);
  };

  const saveCaption = async () => {
    try {
      await updateCaption.mutateAsync({ storyId: current.id, caption: captionDraft.trim() });
      showToast('Caption updated');
      setOptionsOpen(false);
    } catch {
      showToast('Could not update the caption');
    }
  };

  const removeStory = async () => {
    try {
      await deleteStory.mutateAsync({ storyId: current.id });
      showToast('Story deleted');
      setOptionsOpen(false);
      onClose();
    } catch {
      showToast('Could not delete the story');
    }
  };

  return (
    <div className="fixed inset-0 z-[120] animate-fade-in bg-black">
      <div className="relative mx-auto h-full w-full lg:max-w-[440px]">
        {/* Media (full-bleed) */}
        {current.media_type === 'video' ? (
          <>
            <video
              ref={videoRef}
              src={videoPlaybackUrl(current.media_url)}
              className="absolute inset-0 h-full w-full object-cover"
              playsInline
              autoPlay
              onEnded={goNext}
              onLoadedData={() => setBuffering(false)}
              onPlaying={() => setBuffering(false)}
              onWaiting={() => setBuffering(true)}
              onError={goNext}
            />
            <BufferingOverlay show={buffering} />
          </>
        ) : (
          <>
            <img
              src={current.media_url}
              alt={current.caption || 'Story'}
              className="absolute inset-0 h-full w-full object-cover"
              onLoad={() => setBuffering(false)}
              onError={goNext}
            />
            <BufferingOverlay show={buffering} />
          </>
        )}

        {/* Tap zones */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous story"
          className="absolute bottom-0 left-0 top-0 z-10 w-1/3"
        />
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story"
          className="absolute bottom-0 right-0 top-0 z-10 w-1/3"
        />

        {/* Readability gradients */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/70 to-transparent" />

        {/* Progress segments */}
        <div className="absolute inset-x-0 top-0 z-20 flex gap-1 px-3 pt-3">
          {stories.map((s, i) => {
            const value = i < index ? 100 : i === index ? progress : 0;
            return (
              <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
                <div className="h-full bg-white transition-[width] duration-100" style={{ width: `${value}%` }} />
              </div>
            );
          })}
        </div>

        {/* Header: author + actions */}
        <div className="absolute inset-x-0 top-6 z-20 flex items-center justify-between px-3 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-white/20 ring-1 ring-white/40">
              {current.author?.avatar_url && (
                <img src={current.author.avatar_url} alt={authorName} className="h-full w-full object-cover" />
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.6)]">{authorName}</p>
              <p className="text-[11px] text-white/70">{timeAgo(current.created_at)}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {isOwnStory && (
              <button type="button" onClick={openOptions} className="p-1.5 text-white/90" aria-label="Story options">
                <MoreHorizontal className="h-6 w-6" />
              </button>
            )}
            <button type="button" onClick={onClose} className="p-1.5 text-white" aria-label="Close story">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Caption */}
        {current.caption && (
          <p className="pointer-events-none absolute inset-x-4 bottom-24 z-10 whitespace-pre-wrap text-sm leading-relaxed text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
            {current.caption}
          </p>
        )}

        {/* Bottom bar: reply pill + reaction actions (other people's stories) */}
        {!isOwnStory && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex items-center gap-3 px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2">
            <button
              type="button"
              onClick={handleReply}
              aria-label={`Message ${authorName}`}
              className="ripple-host min-w-0 flex-1 rounded-full border border-white/50 px-4 py-2.5 text-left text-sm text-white/90 backdrop-blur-sm"
            >
              Send message…
            </button>
            <button
              type="button"
              onClick={handleReact}
              disabled={reacting}
              aria-label="Send a heart reaction"
              className="ripple-host shrink-0 rounded-full p-1.5 text-white disabled:opacity-50"
            >
              <Heart className={`h-7 w-7 ${reacted ? 'fill-[#FF3040] text-[#FF3040]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleReply}
              aria-label="Reply to story"
              className="ripple-host shrink-0 rounded-full p-1.5 text-white"
            >
              <MessageCircle className="h-7 w-7" />
            </button>
            <button
              type="button"
              onClick={handleShareStory}
              aria-label="Share story"
              className="ripple-host shrink-0 rounded-full p-1.5 text-white"
            >
              <Send className="h-6 w-6" />
            </button>
          </div>
        )}

        {optionsOpen && isOwnStory && (
          <div className="absolute inset-x-3 bottom-20 z-30 rounded-2xl border border-white/10 bg-[#161616] p-2 shadow-2xl" role="dialog" aria-label="Story options">
            {optionsView === 'menu' && (
              <div className="flex flex-col">
                <button type="button" onClick={() => setOptionsView('edit')} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-white hover:bg-white/5">
                  <Pencil className="h-5 w-5 shrink-0" /> Edit caption
                </button>
                <button type="button" onClick={() => setOptionsView('delete')} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-[#FF3040] hover:bg-[#FF3040]/10">
                  <Trash2 className="h-5 w-5 shrink-0" /> Delete story
                </button>
                <button type="button" onClick={() => setOptionsOpen(false)} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-white/70 hover:bg-white/5">
                  <X className="h-5 w-5 shrink-0" /> Close
                </button>
              </div>
            )}
            {optionsView === 'edit' && (
              <div className="p-2">
                <p className="mb-2 text-sm font-semibold text-white">Story caption</p>
                <input
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  maxLength={140}
                  placeholder="Add a caption…"
                  aria-label="Story caption"
                  className="w-full rounded-xl border-none bg-white/10 px-4 py-3 text-sm text-white outline-none placeholder-[#9A9A9A] focus:ring-2 focus:ring-[#0095F6]"
                />
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setOptionsView('menu')} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white">Back</button>
                  <button type="button" onClick={saveCaption} disabled={updateCaption.isPending} className="flex-1 rounded-xl bg-[#0095F6] py-2.5 text-sm font-bold text-white disabled:opacity-50">
                    {updateCaption.isPending ? 'Saving…' : 'Save'}
                  </button>
                </div>
              </div>
            )}
            {optionsView === 'delete' && (
              <div className="p-2">
                <p className="text-sm font-semibold text-white">Delete this story?</p>
                <p className="mt-1 text-xs leading-relaxed text-white/60">It disappears for everyone right away. This cannot be undone.</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setOptionsView('menu')} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white">Keep story</button>
                  <button type="button" onClick={removeStory} disabled={deleteStory.isPending} className="flex-1 rounded-xl bg-[#FF3040] py-2.5 text-sm font-bold text-white disabled:opacity-50">
                    {deleteStory.isPending ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
