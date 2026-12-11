import React, { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { GifResult, isGifSearchEnabled, searchGifs } from '../../lib/gifs';

/**
 * Emoji + GIF picker for the comment composer.
 *
 * Emoji are bundled locally (offline, no key, always available). GIF search only
 * appears when a GIF provider key is configured — a tab that tells people to set
 * an environment variable is not something to ship to users.
 */

const EMOJI_GROUPS: { label: string; emoji: string[] }[] = [
  {
    label: 'Smileys',
    emoji: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🥲', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🤩', '🥳', '😏', '😒', '😞', '😔', '😟', '😕', '🙁', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🫣', '🤭', '🫢', '🤫', '🫡', '🤥', '😶', '😐', '😑', '😬', '🫠', '🙄', '😯', '😴', '🤤', '😪', '😵', '🫨', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕'],
  },
  {
    label: 'Gestures',
    emoji: ['👍', '👎', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🫶', '👏', '🙌', '👐', '🤲', '🫱', '🫲'],
  },
  {
    label: 'Hearts',
    emoji: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️', '💯', '🔥', '✨', '⭐', '🌟', '💫', '⚡', '🎉', '🎊', '🥳', '🏆', '🥇', '🎯', '🚀', '💪'],
  },
  {
    label: 'Life',
    emoji: ['☀️', '🌙', '🌍', '🌈', '🌸', '🌻', '🌱', '🌳', '🍀', '🍁', '🌊', '⛰️', '🏕️', '🏃', '🚴', '🧘', '📚', '✍️', '💻', '📱', '🎧', '🎵', '🎨', '🎬', '📸', '🍕', '🍔', '🍜', '🍣', '☕', '🍵', '🍰', '🍎', '🥑', '🐬', '🐶', '🐱', '🦋', '🌺'],
  },
];

interface EmojiPickerProps {
  onPickEmoji: (emoji: string) => void;
  onPickGif: (url: string) => void;
  onClose: () => void;
}

export const EmojiPicker: React.FC<EmojiPickerProps> = ({ onPickEmoji, onPickGif, onClose }) => {
  const gifsAvailable = isGifSearchEnabled;
  const [tab, setTab] = useState<'emoji' | 'gif'>('emoji');
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [gifError, setGifError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (tab !== 'gif' || !gifsAvailable) return;

    // Cancel the previous request so fast typing cannot paint an old result set.
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;

    const run = async () => {
      setIsSearching(true);
      setGifError(null);
      try {
        const results = await searchGifs(query, controller.signal);
        if (controller.signal.aborted) return;
        setGifs(results);
        if (results.length === 0) setGifError('No GIFs found. Try another word.');
      } catch (e) {
        if (controller.signal.aborted) return;
        const reason = e instanceof Error ? e.message : '';
        if (reason === 'rate-limited') {
          setGifError('GIF search is busy right now. Try again in a minute.');
        } else if (reason === 'offline') {
          setGifError('Could not load GIFs. Check your connection and try again.');
        } else {
          setGifError('GIF search is unavailable right now. Try again later.');
        }
        if (import.meta.env.DEV) console.error('gif search failed', e);
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    };

    // Every keystroke that pauses here is one API request, and the provider's
    // free tier is 100 requests/hour per key, so wait a little longer.
    const timer = setTimeout(run, query ? 450 : 0);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [tab, query, gifsAvailable]);

  return (
    <div className="mt-2 rounded-2xl border border-white/10 bg-[#141414] overflow-hidden">
      <div className="flex items-center justify-between px-2 pt-2">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab('emoji')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${tab === 'emoji' ? 'bg-[#F5B700] text-[#0D0D0D]' : 'text-[#9A9A9A]'}`}
          >
            Emoji
          </button>
          {gifsAvailable && (
            <button
              type="button"
              onClick={() => setTab('gif')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold ${tab === 'gif' ? 'bg-[#F5B700] text-[#0D0D0D]' : 'text-[#9A9A9A]'}`}
            >
              GIF
            </button>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close picker" className="p-1 text-[#9A9A9A]">
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'emoji' || !gifsAvailable ? (
        <div className="max-h-[190px] overflow-y-auto no-scrollbar px-2 pb-2 pt-1">
          {EMOJI_GROUPS.map((group) => (
            <div key={group.label} className="mb-1.5">
              <p className="text-[10px] uppercase tracking-wider text-[#6E6E6E] font-bold px-1 mb-1">{group.label}</p>
              <div className="grid grid-cols-9 gap-0.5">
                {group.emoji.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onPickEmoji(emoji)}
                    className="text-[20px] leading-none h-8 rounded-lg hover:bg-white/10 active:scale-90 transition-transform"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!gifsAvailable && (
            <p className="text-[10px] text-[#6E6E6E] px-1 pt-1 pb-0.5 text-center leading-relaxed">
              GIF search is off. Emoji work offline.
            </p>
          )}
        </div>
      ) : (
        <div className="px-2 pb-2 pt-1">
          <div className="flex items-center gap-2 bg-[#1A1A1A] rounded-full px-3 py-1.5 mb-2">
            <Search className="w-3.5 h-3.5 text-[#9A9A9A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search GIFs"
              className="flex-1 bg-transparent text-xs text-[#F5F5F5] placeholder-[#9A9A9A] focus:outline-none"
            />
          </div>

          {isSearching && gifs.length === 0 ? (
            <p className="text-[11px] text-[#9A9A9A] px-1 py-3">Loading GIFs…</p>
          ) : gifError && gifs.length === 0 ? (
            <p className="text-[11px] text-[#9A9A9A] px-1 py-3">{gifError}</p>
          ) : (
            <div className="grid grid-cols-3 gap-1 max-h-[150px] overflow-y-auto no-scrollbar">
              {gifs.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onPickGif(gif.fullUrl)}
                  className="aspect-square overflow-hidden rounded-lg bg-black"
                  aria-label={gif.title || 'GIF'}
                >
                  <img src={gif.previewUrl} alt={gif.title || 'GIF'} className="w-full h-full object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}

          {/* Required attribution for the GIF provider. */}
          <p className="text-[9px] text-[#6E6E6E] text-right pt-1 pr-0.5">via KLIPY</p>
        </div>
      )}
    </div>
  );
};
