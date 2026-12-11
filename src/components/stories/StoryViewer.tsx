import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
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

  if (!current) return null;

  const authorName = current.author?.username || 'Sanairo';

  return (
    <div className="fixed inset-0 z-[120] bg-black flex flex-col animate-fade-in">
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
          <button className="p-1.5 text-white/80" aria-label="Story options">
            <MoreHorizontal className="w-5 h-5" />
          </button>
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
              src={current.media_url}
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
    </div>
  );
};
