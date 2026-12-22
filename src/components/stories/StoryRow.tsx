import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useStories } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { useUIStore } from '../../stores/useUIStore';
import { Story } from '../../../lib/types';
import { StoryComposer } from './StoryComposer';

interface AuthorBucket {
  key: string;
  authorId: string | null;
  username: string;
  avatarUrl: string | null;
  stories: Story[];
  isMe: boolean;
}

/**
 * Instagram-style story ring above the feed.
 *
 * "Your story" is always first (with a + badge); each other author that has a
 * live (< 24h) story gets a gradient ring. Tapping a ring plays that author's
 * stories full screen.
 */
export const StoryRow: React.FC = () => {
  const { data: stories = [] } = useStories();
  const currentUser = useAuthStore((s) => s.user);
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const setStoryAuthorId = useUIStore((s) => s.setStoryAuthorId);
  const [isComposerOpen, setComposerOpen] = useState(false);

  const buckets = useMemo<AuthorBucket[]>(() => {
    const map = new Map<string, AuthorBucket>();

    for (const story of stories) {
      const key = story.author_id;
      const existing = map.get(key);
      if (existing) {
        existing.stories.push(story);
        continue;
      }
      map.set(key, {
        key,
        authorId: story.author_id,
        username: story.author?.username || 'Sanairo',
        avatarUrl: story.author?.avatar_url || null,
        stories: [story],
        isMe: story.author_id === currentUser?.id,
      });
    }

    const all = [...map.values()];
    const mine = all.find((b) => b.isMe);
    const others = all
      .filter((b) => !b.isMe)
      .sort((a, b) => {
        const aLatest = a.stories[a.stories.length - 1]?.created_at || '';
        const bLatest = b.stories[b.stories.length - 1]?.created_at || '';
        return bLatest.localeCompare(aLatest);
      });

    const meTile: AuthorBucket = mine ?? {
      key: 'me',
      authorId: currentUser?.id ?? null,
      username: 'Your story',
      avatarUrl: currentUser?.avatar_url ?? null,
      stories: [],
      isMe: true,
    };

    return [meTile, ...others];
  }, [stories, currentUser?.id, currentUser?.avatar_url]);

  const openStory = (bucket: AuthorBucket) => {
    if (bucket.stories.length === 0 || !bucket.authorId) {
      setComposerOpen(true);
      return;
    }
    setStoryAuthorId(bucket.authorId);
  };

  return (
    <div
      className={`relative border-b ${
        isDarkMode ? 'border-white/[0.06] bg-transparent' : 'border-black/[0.05] bg-transparent'
      }`}
    >
      <div className="no-scrollbar flex items-start gap-4 overflow-x-auto px-4 pb-3 pt-3">
        {buckets.map((bucket) => {
          const hasStories = bucket.stories.length > 0;
          const latest = bucket.stories[bucket.stories.length - 1];

          return (
            <div key={bucket.key} className="flex min-w-[72px] flex-col items-center gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => openStory(bucket)}
                  aria-label={bucket.isMe ? 'Your story' : `${bucket.username}'s story`}
                  className={`block rounded-full p-[2.5px] transition-transform duration-200 active:scale-95 ${
                    hasStories
                      ? 'story-ring story-glow'
                      : isDarkMode
                        ? 'bg-white/[0.12]'
                        : 'bg-slate-200'
                  }`}
                >
                  <div className={`rounded-full p-[2px] ${isDarkMode ? 'bg-[#0A0C13]' : 'bg-[#F5F7FB]'}`}>
                    <div
                      className={`h-[62px] w-[62px] overflow-hidden rounded-full ${
                        isDarkMode ? 'bg-[#161B26]' : 'bg-slate-100'
                      }`}
                    >
                      {bucket.isMe && latest && latest.media_type === 'image' ? (
                        <img src={latest.media_url} alt="Your story" className="h-full w-full object-cover" />
                      ) : bucket.avatarUrl ? (
                        <img src={bucket.avatarUrl} alt={bucket.username} className="h-full w-full object-cover" />
                      ) : (
                        <div
                          className={`flex h-full w-full items-center justify-center text-xl font-bold ${
                            isDarkMode ? 'bg-[#161B26] text-[#7C869A]' : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {bucket.username.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                    </div>
                  </div>
                </button>

                {bucket.isMe && (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    aria-label="Add to your story"
                    className={`ripple-host absolute -bottom-0.5 -right-0.5 flex h-[24px] w-[24px] items-center justify-center rounded-full brand-gradient text-white shadow-[0_6px_16px_-4px_rgba(0,149,246,0.9)] ring-2 ${
                      isDarkMode ? 'ring-[#0A0C13]' : 'ring-[#F5F7FB]'
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5 stroke-[3]" />
                  </button>
                )}
              </div>
              <span
                className={`max-w-[74px] truncate text-center text-[11px] leading-none ${
                  hasStories ? 'font-semibold' : 'font-medium'
                } ${isDarkMode ? 'text-[#E7ECF5]' : 'text-slate-700'}`}
              >
                {bucket.isMe ? 'Your story' : bucket.username}
              </span>
            </div>
          );
        })}
      </div>

      <StoryComposer open={isComposerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  );
};
