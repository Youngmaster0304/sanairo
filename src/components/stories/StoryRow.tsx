import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useStories } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';
import { Story } from '../../../lib/types';
import { StoryViewer } from './StoryViewer';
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
  const [viewing, setViewing] = useState<Story[] | null>(null);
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
    if (bucket.stories.length === 0) {
      setComposerOpen(true);
      return;
    }
    setViewing(bucket.stories);
  };

  return (
    <div className="pt-2 pb-3 bg-white border-b border-gray-100">
      <div className="flex items-center gap-4 overflow-x-auto no-scrollbar px-4">
        {buckets.map((bucket) => {
          const hasStories = bucket.stories.length > 0;
          const latest = bucket.stories[bucket.stories.length - 1];

          return (
            <div key={bucket.key} className="flex flex-col items-center gap-1 min-w-[70px]">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => openStory(bucket)}
                  aria-label={bucket.isMe ? 'Your story' : `${bucket.username}'s story`}
                  className={`block p-[3px] rounded-full ${
                    bucket.isMe
                      ? 'bg-transparent border border-gray-300'
                      : hasStories
                        ? 'bg-gradient-to-tr from-yellow-400 to-pink-500'
                        : 'bg-transparent border border-gray-300'
                  }`}
                >
                  <div className="w-[64px] h-[64px] rounded-full border-2 border-white overflow-hidden bg-gray-100">
                    {bucket.isMe && latest && latest.media_type === 'image' ? (
                      <img src={latest.media_url} alt="Your story" className="w-full h-full object-cover" />
                    ) : bucket.avatarUrl ? (
                      <img src={bucket.avatarUrl} alt={bucket.username} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-200 text-gray-500 text-lg font-bold">
                        {bucket.username.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>
                </button>

                {bucket.isMe && (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(true)}
                    aria-label="Add to your story"
                    className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#F5B700] text-black border-2 border-white flex items-center justify-center shadow"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-medium text-black truncate max-w-[74px] text-center">
                {bucket.isMe ? 'Your story' : bucket.username}
              </span>
            </div>
          );
        })}
      </div>

      {viewing && <StoryViewer stories={viewing} onClose={() => setViewing(null)} />}
      <StoryComposer open={isComposerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  );
};
