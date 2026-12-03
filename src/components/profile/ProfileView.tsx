import React, { useRef, useState } from 'react';
import { ArrowLeft, PlusSquare, Menu, Grid, UserSquare2, Zap, Target, BookOpen } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useFeedPosts, useFocusStats } from '../../hooks/useSupabase';
import { uploadAvatar } from '../../lib/storage';
import { useUIStore } from '../../stores/useUIStore';

export const ProfileView: React.FC = () => {
  const { user, signOut, updateProfile } = useAuthStore();
  const { setComposerOpen } = useUIStore();
  const { data: posts = [] } = useFeedPosts();
  const { data: stats } = useFocusStats();
  const completedSessionsToday = stats?.sessionsToday ?? 0;
  const streakDays = stats?.streakDays ?? 0;
  const [activeTab, setActiveTab] = useState<'posts' | 'tagged'>('posts');
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const myPosts = posts.filter((p) => p.author_id === user?.id);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setAvatarUploading(true);
    setAvatarError(null);
    try {
      const url = await uploadAvatar(file, user.id);
      await updateProfile({ avatar_url: url });
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not update photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  if (!user) return null;

  return (
    <div className="bg-white min-h-screen pb-4">
      {/* Profile Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-black tracking-tight">{user.username}</h2>
        </div>
        <div className="flex items-center gap-5">
          <button
            onClick={() => setComposerOpen(true)}
            title="Create post"
            aria-label="Create post"
            className="p-0.5"
          >
            <PlusSquare className="w-6 h-6 text-black" />
          </button>
          <button
            onClick={() => signOut()}
            title="Log out"
            aria-label="Log out"
            className="p-0.5"
          >
            <Menu className="w-6 h-6 text-black" />
          </button>
        </div>
      </div>

      {avatarError && (
        <div className="mx-4 my-1 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl px-3 py-2" role="alert">
          {avatarError}
        </div>
      )}

      {/* Profile Info (Avatar + Stats) */}
      <div className="px-4 py-2 flex items-center justify-between">
        <button
          onClick={() => avatarInputRef.current?.click()}
          title={avatarUploading ? 'Uploading…' : 'Change profile photo'}
          aria-label="Change profile photo"
          disabled={avatarUploading}
          className="w-[86px] h-[86px] rounded-full overflow-hidden border border-gray-200 p-0.5 relative group disabled:opacity-60"
        >
          <div className="w-full h-full rounded-full overflow-hidden">
            <img
              src={user.avatar_url || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity">
            {avatarUploading ? '…' : 'Edit'}
          </span>
        </button>
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleAvatarChange}
        />

        <div className="flex-1 flex items-center justify-evenly ml-4">
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-black leading-tight">{myPosts.length}</span>
            <span className="text-sm text-black leading-tight">Posts</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-black leading-tight">{streakDays}</span>
            <span className="text-sm text-black leading-tight">Streak</span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold text-black leading-tight">{completedSessionsToday}</span>
            <span className="text-sm text-black leading-tight">Sessions</span>
          </div>
        </div>
      </div>

      {/* Bio Section */}
      <div className="px-4 py-2">
        <h3 className="font-bold text-sm text-black">{user.display_name || user.username}</h3>
        {user.bio && (
          <p className="text-sm text-black mt-0.5">{user.bio}</p>
        )}
        {user.productivity_goal && (
          <p className="text-sm text-gray-500 mt-0.5 flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-[#F5B700]" />
            {user.productivity_goal}
          </p>
        )}
      </div>

      {/* Interests */}
      {user.interests && user.interests.length > 0 && (
        <div className="px-4 py-2 flex flex-wrap gap-1.5">
          {user.interests.map((interest) => (
            <span
              key={interest}
              className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700"
            >
              {interest}
            </span>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div className="px-4 py-2 flex items-center gap-2">
        <button className="flex-1 bg-gray-100 text-black font-semibold text-sm py-1.5 rounded-lg">
          Edit profile
        </button>
        <button className="flex-1 bg-gray-100 text-black font-semibold text-sm py-1.5 rounded-lg">
          Share profile
        </button>
      </div>

      {/* Focus Stats Card */}
      <div className="mx-4 mt-3 p-4 rounded-card bg-[#1A1A1F] border border-white/5">
        <h4 className="text-xs font-bold text-[#F5B700] uppercase tracking-wider mb-3">Today's Focus</h4>
        <div className="grid grid-cols-3 gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#F5B700]/10">
              <Zap className="w-4 h-4 text-[#F5B700]" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">{completedSessionsToday}</span>
              <span className="text-[10px] text-gray-400">Sessions</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#3DDC84]/10">
              <Target className="w-4 h-4 text-[#3DDC84]" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">{streakDays}d</span>
              <span className="text-[10px] text-gray-400">Streak</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#FF2E88]/10">
              <BookOpen className="w-4 h-4 text-[#FF2E88]" />
            </div>
            <div>
              <span className="text-sm font-bold text-white block">{user.interests?.length || 0}</span>
              <span className="text-[10px] text-gray-400">Interests</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-t border-gray-200 mt-4">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex-1 flex items-center justify-center py-3 border-b-2 ${
            activeTab === 'posts' ? 'border-black text-black' : 'border-transparent text-gray-400'
          }`}
        >
          <Grid className="w-[22px] h-[22px] stroke-[1.5]" />
        </button>
        <button
          onClick={() => setActiveTab('tagged')}
          className={`flex-1 flex items-center justify-center py-3 border-b-2 ${
            activeTab === 'tagged' ? 'border-black text-black' : 'border-transparent text-gray-400'
          }`}
        >
          <UserSquare2 className="w-[26px] h-[26px] stroke-[1.5]" />
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-3 gap-0.5">
        {myPosts.map((post) => (
          <div key={post.id} className="aspect-square bg-gray-100">
            <img
              src={post.media_url || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=400&q=80'}
              alt={post.caption || 'User post'}
              className="w-full h-full object-cover"
            />
          </div>
        ))}
        {myPosts.length === 0 && (
          <div className="col-span-3 py-16 text-center">
            <p className="text-gray-400 text-sm">No posts yet</p>
          </div>
        )}
      </div>
    </div>
  );
};
