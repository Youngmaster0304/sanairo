import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Emoji + GIF picker for the comment composer.
 *
 * Emoji are bundled locally (works offline, no API key). GIF search uses Tenor
 * when VITE_TENOR_API_KEY is configured; without a key the GIF tab explains the
 * one-time setup instead of showing a broken grid.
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

const TENOR_KEY = (import.meta.env.VITE_TENOR_API_KEY as string | undefined)?.trim();

interface TenorGif {
  id: string;
  title: string;
  media_formats: Record<string, { url: string } | undefined>;
}

interface EmojiPickerProps {
  onPickEmoji: (emoji: string) => void;
  onPickGif: (url: string) => void;
  onClose: () => void;
}

export const EmojiPicker: React.FC<EmojiPickerProps> = ({ onPickEmoji, onPickGif, onClose }) => {
  const [tab, setTab] = useState<'emoji' | 'gif'>('emoji');
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<TenorGif[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [gifError, setGifError] = useState<string | null>(null);

  // Tenor trending list when the GIF tab opens with no query.
  useEffect(() => {
    if (tab !== 'gif' || !TENOR_KEY) return;
    let cancelled = false;
    const run = async () => {
      setIsSearching(true);
      setGifError(null);
      try {
        const endpoint = query.trim()
          ? `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(query.trim())}&key=${TENOR_KEY}&limit=24&media_filter=gif,tinygif`
          : `https://tenor.googleapis.com/v2/featured?key=${TENOR_KEY}&limit=24&media_filter=gif,tinygif`;
        const res = await fetch(endpoint);
        if (!res.ok) throw new Error(`GIF search failed (${res.status})`);
        const body = (await res.json()) as { results?: TenorGif[] };
        if (!cancelled) setGifs(body.results || []);
      } catch (e) {
        if (!cancelled) setGifError(e instanceof Error ? e.message : 'Could not load GIFs.');
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    };
    const timer = setTimeout(run, query ? 350 : 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [tab, query]);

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
          <button
            type="button"
            onClick={() => setTab('gif')}
            className={`px-3 py-1 rounded-full text-[11px] font-bold ${tab === 'gif' ? 'bg-[#F5B700] text-[#0D0D0D]' : 'text-[#9A9A9A]'}`}
          >
            GIF
          </button>
        </div>
        <button type="button" onClick={onClose} aria-label="Close picker" className="p-1 text-[#9A9A9A]">
          <X className="w-4 h-4" />
        </button>
      </div>

      {tab === 'emoji' ? (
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
        </div>
      ) : (
        <div className="px-2 pb-2 pt-1">
          {!TENOR_KEY ? (
            <p className="text-[11px] text-[#9A9A9A] px-1 py-3 leading-relaxed">
              GIF search needs a free Tenor API key. Add <code className="text-[#F5B700]">VITE_TENOR_API_KEY</code> to
              the build environment and it will appear here. Emoji already work.
            </p>
          ) : (
            <>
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
              {gifError ? (
                <p className="text-[11px] text-red-400 px-1 py-3">{gifError}</p>
              ) : isSearching && gifs.length === 0 ? (
                <p className="text-[11px] text-[#9A9A9A] px-1 py-3">Loading GIFs…</p>
              ) : (
                <div className="grid grid-cols-3 gap-1 max-h-[150px] overflow-y-auto no-scrollbar">
                  {gifs.map((gif) => {
                    const url = gif.media_formats.tinygif?.url || gif.media_formats.gif?.url;
                    if (!url) return null;
                    return (
                      <button
                        key={gif.id}
                        type="button"
                        onClick={() => onPickGif(url)}
                        className="aspect-square overflow-hidden rounded-lg bg-black"
                      >
                        <img src={url} alt={gif.title || 'GIF'} className="w-full h-full object-cover" loading="lazy" />
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
