import React, { useState } from 'react';
import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal } from 'lucide-react';
import { PostWithAuthor } from '../../types';
import { useToggleLike } from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';
import { timeAgo } from '../../lib/time';

interface PostCardProps {
  post: PostWithAuthor;
  onOpenComments: (postId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({ post, onOpenComments }) => {
  const toggleLike = useToggleLike();
  const { isDarkMode } = useUIStore();
  const [showHeartPop, setShowHeartPop] = useState(false);
  const [lastTap, setLastTap] = useState(0);

  const handleLike = () => {
    toggleLike.mutate({ postId: post.id, isLiked: !!post.is_liked_by_user });
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 350;
    if (now - lastTap < DOUBLE_TAP_DELAY) {
      if (!post.is_liked_by_user) {
        handleLike();
      }
      setShowHeartPop(true);
      setTimeout(() => setShowHeartPop(false), 800);
    }
    setLastTap(now);
  };

  return (
    <article className={`pb-4 mb-2 ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-[34px] h-[34px] rounded-full overflow-hidden">
            <img src={post.author.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'} alt={post.author.username} className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col justify-center">
            <span className={`font-semibold text-sm leading-none ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
              {post.author.username}
            </span>
            {post.author.productivity_goal && (
              <span className="text-[11px] text-gray-500 leading-none mt-1">
                {post.author.productivity_goal}
              </span>
            )}
          </div>
        </div>

        <button className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} p-1`}>
          <MoreHorizontal className="w-[20px] h-[20px]" />
        </button>
      </div>

      {/* Media Image / Full Bleed */}
      {post.media_url && (
        <div
          onClick={handleDoubleTap}
          className="relative w-full aspect-square bg-gray-100 overflow-hidden select-none cursor-pointer"
        >
          <img
            src={post.media_url}
            alt={post.caption || 'Sanairo post media'}
            className="w-full h-full object-cover transition-transform duration-300"
          />

          {/* Heart Pop Animation */}
          {showHeartPop && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <Heart className="w-24 h-24 fill-white text-white animate-heart-pop drop-shadow-md" />
            </div>
          )}
        </div>
      )}

      {/* Action Icon Row */}
      <div className="flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-4">
          <button
            onClick={handleLike}
            className={`transition-all active:scale-125 ${
              post.is_liked_by_user ? 'text-[#FF3040]' : isDarkMode ? 'text-[#F5F5F5]' : 'text-black'
            }`}
          >
            <Heart
              className={`w-[26px] h-[26px] stroke-[1.5] ${post.is_liked_by_user ? 'fill-[#FF3040]' : ''}`}
            />
          </button>

          <button
            onClick={() => onOpenComments(post.id)}
            className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} hover:opacity-70 transition-opacity`}
          >
            <MessageCircle className="w-[26px] h-[26px] stroke-[1.5] transform -scale-x-100" />
          </button>

          <button className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} hover:opacity-70 transition-opacity`}>
            <Send className="w-[26px] h-[26px] stroke-[1.5] transform -rotate-45 -mt-1 ml-0.5" />
          </button>
        </div>

        <button className={`${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'} hover:opacity-70 transition-opacity`}>
          <Bookmark className="w-[26px] h-[26px] stroke-[1.5]" />
        </button>
      </div>

      {/* Likes & Caption */}
      <div className="px-3">
        <p className={`font-semibold text-sm mb-1 ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
          {post.like_count.toLocaleString()} likes
        </p>
        
        {post.caption && (
          <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
            <span className="font-semibold mr-1.5">{post.author.username}</span>
            {post.caption}
          </p>
        )}
        
        {post.comment_count > 0 && (
          <button
            onClick={() => onOpenComments(post.id)}
            className="text-[13px] text-gray-500 mt-1 hover:text-black transition-colors"
          >
            View all {post.comment_count} comments
          </button>
        )}
        
        <p className="text-[10px] text-gray-400 mt-1.5 uppercase tracking-wide">
          {timeAgo(post.created_at)}
        </p>
      </div>
    </article>
  );
};
