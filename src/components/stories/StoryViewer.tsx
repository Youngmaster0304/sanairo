import React, { useEffect, useId, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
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
    <div className="fixed inset-0 z-[120] bg-black flex flex-col animate-fade-in lg:[&>*]:mx-auto lg:[&>*]:w-full lg:[&>*]:max-w-[440px]">
      {/* Progress bars */}
      <div className="flex gap-1 px-3 pt-3">
        {stories.map((s, i) => {
          const value = i < index ? 100 : i === index ? progress : 0;
          return (
            <div key={s.id} className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden">
              <div className="h-full bg-white transition-[width] duration-100" style={{ width: `${value}%` }} />
            </div>
          );
        })}
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-white/10 shrink-0">
            {current.author?.avatar_url && (
              <img src={current.author.avatar_url} alt={authorName} className="w-full h-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-semibold truncate">{authorName}</p>
            <p className="text-white/60 text-[10px]">{timeAgo(current.created_at)}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {isOwnStory && (
            <button onClick={openOptions} className="p-1.5 text-white/80" aria-label="Story options">
              <MoreHorizontal className="w-5 h-5" />
            </button>
          )}
          <button onClick={onClose} className="p-1.5 text-white" aria-label="Close story">
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Media */}
      <div className="relative flex-1 overflow-hidden">
        {current.media_type === 'video' ? (
          <>
            <video
              ref={videoRef}
              src={videoPlaybackUrl(current.media_url)}
              className="absolute inset-0 w-full h-full object-contain bg-black"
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
              className="absolute inset-0 w-full h-full object-contain"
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
          className="absolute left-0 top-0 bottom-0 w-1/3 z-10"
        />
        <button
          type="button"
          onClick={goNext}
          aria-label="Next story"
          className="absolute right-0 top-0 bottom-0 w-1/3 z-10"
        />

        {/* Desktop arrows (harmless on touch) */}
        <span className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none">
          <ChevronLeft className="w-7 h-7" />
        </span>
        <span className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none">
          <ChevronRight className="w-7 h-7" />
        </span>

        {current.caption && (
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent pointer-events-none">
            <p className="text-white text-sm leading-relaxed">{current.caption}</p>
          </div>
        )}
      </div>
      {optionsOpen && isOwnStory && (
        <div className="absolute inset-x-3 bottom-20 z-10 rounded-2xl border border-white/10 bg-[#161616] p-2 shadow-2xl" role="dialog" aria-label="Story options">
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
                className="w-full rounded-xl border-none bg-white/10 px-4 py-3 text-sm text-white placeholder-[#9A9A9A] outline-none focus:ring-2 focus:ring-[#0095F6]"
              />
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setOptionsView('menu')} className="flex-1 rounded-xl bg-white/10 py-2.5 text-sm font-semibold text-white">Back</button>
                <button type="button" onClick={saveCaption} disabled={updateCaption.isPending} className="flex-1 rounded-xl bg-[#0095F6] py-2.5 text-sm font-bold text-[#0D0D0D] disabled:opacity-50">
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
  );
};
