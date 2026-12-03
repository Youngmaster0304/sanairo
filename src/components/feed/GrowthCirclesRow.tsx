import React from 'react';
import { useGrowthCircles } from '../../hooks/useSupabase';
import { useAuthStore } from '../../stores/useAuthStore';

export const GrowthCirclesRow: React.FC = () => {
  const { data: following = [] } = useGrowthCircles();
  const currentUser = useAuthStore((s) => s.user);

  // "Your Story" first, then people you follow
  const stories = [
    {
      id: 'me',
      username: currentUser?.username || 'Your Story',
      avatar_url:
        currentUser?.avatar_url ||
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80',
      isMe: true,
    },
    ...following,
  ];

  return (
    <div className="pt-2 pb-3 bg-white border-b border-gray-100">
      <div className="flex items-center gap-4 overflow-x-auto no-scrollbar px-4">
        {stories.map((story) => (
          <div
            key={story.id}
            className="flex flex-col items-center gap-1 min-w-[70px] cursor-pointer group"
          >
            <div className={`p-[3px] rounded-full ${'isMe' in story && story.isMe ? 'bg-transparent border border-gray-300' : 'bg-gradient-to-tr from-yellow-400 to-pink-500'}`}>
              <div className="w-[64px] h-[64px] rounded-full border-2 border-white overflow-hidden bg-white">
                <img src={story.avatar_url || undefined} alt={story.username} className="w-full h-full object-cover" />
              </div>
            </div>
            <span className="text-[11px] font-medium text-black truncate max-w-[74px] text-center">
              {story.username}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
