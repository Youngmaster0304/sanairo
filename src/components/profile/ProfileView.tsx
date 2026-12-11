import React, { useRef, useState } from 'react';
import { ArrowLeft, PlusSquare, Menu, Grid, Bookmark, Zap, Target, BookOpen } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useFeedPosts, useFocusStats, useSavedPosts } from '../../hooks/useSupabase';
import { uploadAvatar } from '../../lib/storage';
import { useUIStore } from '../../stores/useUIStore';
import { EditProfileModal } from './EditProfileModal';
import { AccountSheet } from './AccountSheet';
import { shareProfile } from '../../lib/share';
import { videoPosterUrl } from '../../lib/feedMedia';

export const ProfileView: React.FC = () => {
  const { user, updateProfile } = useAuthStore();
  const { setComposerOpen, isDarkMode, showToast } = useUIStore();
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const inkSoft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const chip = isDarkMode ? 'bg-white/10 text-[#E5E5E5]' : 'bg-gray-100 text-gray-700';
  const buttonBg = isDarkMode ? 'bg-white/10 text-[#F5F5F5] hover:bg-white/15' : 'bg-gray-100 text-black hover:bg-gray-200';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const { data: posts = [] } = useFeedPosts();
  const { data: savedPosts = [] } = useSavedPosts();
  const { data: stats } = useFocusStats();
  const completedSessionsToday = stats?.sessionsToday ?? 0;
  const streakDays = stats?.streakDays ?? 0;
  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');
  const [editOpen, setEditOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const myPosts = posts.filter((p) => p.author_id === user?.id);
  const visiblePosts = activeTab === 'posts' ? myPosts : savedPosts;

  const handleShareProfile = async () => {
    if (!user) return;
    const outcome = await shareProfile(user.username);
    if (outcome === 'copied') showToast('Profile link copied');
    else if (outcome === 'failed') showToast('Could not share your profile');
  };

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
    <div className={`min-h-screen pb-4 ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
      {/* Profile Header */}
      <div className={`flex items-center justify-between px-4 py-3 ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
        <div className="flex items-center gap-3">
          <h2 className={`text-xl font-bold tracking-tight ${ink}`}>{user.username}</h2>
        </div>
        <div className="flex items-center gap-5">
          <button
            onClick={() => setComposerOpen(true)}
            title="Create post"
            aria-label="Create post"
            className="p-0.5"
          >
            <PlusSquare className={`w-6 h-6 ${ink}`} />
          </button>
          <button
            onClick={() => setAccountOpen(true)}
            title="Account"
            aria-label="Account menu"
            className="p-0.5"
          >
            <Menu className={`w-6 h-6 ${ink}`} />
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
          className={`w-[86px] h-[86px] rounded-full overflow-hidden border p-0.5 relative group disabled:opacity-60 ${hairline}`}
        >
          <div className="w-full h-full rounded-full overflow-hidden">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <div
                className={`w-full h-full flex items-center justify-center text-3xl font-bold ${
                  isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5]' : 'bg-gray-200 text-black'
                }`}
              >
                {(user.username || 'S').slice(0, 1).toUpperCase()}
              </div>
            )}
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
            <span className={`text-lg font-bold leading-tight ${ink}`}>{myPosts.length}</span>
            <span className={`text-sm leading-tight ${inkSoft}`}>Posts</span>
          </div>
          <div className="flex flex-col items-center">
            <span className={`text-lg font-bold leading-tight ${ink}`}>{streakDays}</span>
            <span className={`text-sm leading-tight ${inkSoft}`}>Streak</span>
          </div>
          <div className="flex flex-col items-center">
            <span className={`text-lg font-bold leading-tight ${ink}`}>{completedSessionsToday}</span>
            <span className={`text-sm leading-tight ${inkSoft}`}>Sessions</span>
          </div>
        </div>
      </div>

      {/* Bio Section */}
      <div className="px-4 py-2">
        <h3 className={`font-bold text-sm ${ink}`}>{user.display_name || user.username}</h3>
        {user.bio && (
          <p className={`text-sm mt-0.5 ${ink}`}>{user.bio}</p>
        )}
        {user.productivity_goal && (
          <p className={`text-sm mt-0.5 flex items-center gap-1 ${inkSoft}`}>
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
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${chip}`}
            >
              {interest}
            </span>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div className="px-4 py-2 flex items-center gap-2">
        <button
          onClick={() => setEditOpen(true)}
          className={`flex-1 font-semibold text-sm py-1.5 rounded-lg transition-colors ${buttonBg}`}
        >
          Edit profile
        </button>
        <button
          onClick={handleShareProfile}
          className={`flex-1 font-semibold text-sm py-1.5 rounded-lg transition-colors ${buttonBg}`}
        >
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
      <div className={`flex border-t mt-4 ${hairline}`}>
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex-1 flex items-center justify-center py-3 border-b-2 ${
            activeTab === 'posts' ? (isDarkMode ? 'border-[#F5B700] text-[#F5B700]' : 'border-black text-black') : 'border-transparent text-gray-400'
          }`}
        >
          <Grid className="w-[22px] h-[22px] stroke-[1.5]" />
        </button>
        <button
          onClick={() => setActiveTab('saved')}
          aria-label="Saved posts"
          className={`flex-1 flex items-center justify-center py-3 border-b-2 ${
            activeTab === 'saved' ? (isDarkMode ? 'border-[#F5B700] text-[#F5B700]' : 'border-black text-black') : 'border-transparent text-gray-400'
          }`}
        >
          <Bookmark className="w-[22px] h-[22px] stroke-[1.5]" />
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-3 gap-0.5">
        {visiblePosts.map((post) => (
          <div key={post.id} className={`aspect-square overflow-hidden ${isDarkMode ? 'bg-white/5' : 'bg-gray-100'}`}>
            {post.media_url ? (
              post.media_type === 'video' ? (
                <img
                  src={videoPosterUrl(post.media_url || '') || post.media_url}
                  alt={post.caption || 'User post'}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={post.media_url}
                  alt={post.caption || 'User post'}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              )
            ) : (
              <div className={`w-full h-full flex items-center justify-center text-[11px] ${isDarkMode ? 'text-[#6E6E6E]' : 'text-gray-400'}`}>
                {(post.caption || 'Post').slice(0, 40)}
              </div>
            )}
          </div>
        ))}
        {visiblePosts.length === 0 && (
          <div className="col-span-3 py-16 text-center">
            <p className="text-gray-400 text-sm">
              {activeTab === 'posts' ? 'No posts yet' : 'Saved posts you bookmark appear here'}
            </p>
          </div>
        )}
      </div>
      <EditProfileModal open={editOpen} onClose={() => setEditOpen(false)} />
      <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
    </div>
  );
};
