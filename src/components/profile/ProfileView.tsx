import React, { useRef, useState } from 'react';
import { PlusSquare, Menu, Grid, Bookmark, Film, Repeat2, Plus, Lock } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCreatorStats, useFeedPosts, useFollowCounts, useFollowRequests, useSavedPosts } from '../../hooks/useSupabase';
import { uploadAvatar } from '../../lib/storage';
import { useUIStore } from '../../stores/useUIStore';
import { EditProfileModal } from './EditProfileModal';
import { AccountSheet } from './AccountSheet';
import { CreatorDashboard } from './CreatorDashboard';
import { FollowListModal } from './FollowListModal';
import { FollowRequestsModal } from './FollowRequestsModal';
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
  const { data: followCounts } = useFollowCounts(user?.id);
  const { data: followRequests = [] } = useFollowRequests();
  const { data: creatorStats } = useCreatorStats(user?.id);
  const [activeTab, setActiveTab] = useState<'posts' | 'reels' | 'reposts' | 'saved'>('posts');
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [followListKind, setFollowListKind] = useState<'followers' | 'following' | null>(null);
  const [requestsOpen, setRequestsOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const myPosts = posts.filter((p) => p.author_id === user?.id);
  const visiblePosts =
    activeTab === 'posts'
      ? myPosts
      : activeTab === 'reels'
        ? myPosts.filter((p) => p.media_type === 'video')
        : activeTab === 'reposts'
          ? posts.filter((p) => p.is_reposted_by_user)
          : savedPosts;
  const emptyText =
    activeTab === 'posts'
      ? 'No posts yet'
      : activeTab === 'reels'
        ? 'No reels yet — your videos appear here'
        : activeTab === 'reposts'
          ? 'Posts you repost appear here'
          : 'Saved posts you bookmark appear here';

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
          <h2 className={`flex items-center gap-1.5 text-xl font-bold tracking-tight ${ink}`}>
            {user.username}
            {user.is_private && <Lock className="h-4 w-4" aria-label="Private account" />}
          </h2>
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
          <span className="absolute bottom-0.5 right-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-black/10 bg-white text-black shadow">
            <Plus className="h-4 w-4" strokeWidth={2.5} />
          </span>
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

        <div className="flex-1 ml-5 min-w-0">
          <h3 className={`font-bold text-[15px] leading-tight truncate ${ink}`}>{user.display_name || user.username}</h3>
          <div className="mt-2 flex items-center gap-6">
            <div className="flex flex-col items-center">
              <span className={`text-[17px] font-bold leading-tight ${ink}`}>{myPosts.length}</span>
              <span className={`text-[13px] leading-tight ${inkSoft}`}>posts</span>
            </div>
            <button type="button" onClick={() => setFollowListKind('followers')} aria-label="See followers" className="ripple-host flex flex-col items-center rounded-lg px-1 py-0.5">
              <span className={`text-[17px] font-bold leading-tight ${ink}`}>{followCounts?.followers ?? 0}</span>
              <span className={`text-[13px] leading-tight ${inkSoft}`}>followers</span>
            </button>
            <button type="button" onClick={() => setFollowListKind('following')} aria-label="See following" className="ripple-host flex flex-col items-center rounded-lg px-1 py-0.5">
              <span className={`text-[17px] font-bold leading-tight ${ink}`}>{followCounts?.following ?? 0}</span>
              <span className={`text-[13px] leading-tight ${inkSoft}`}>following</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bio */}
      {user.bio && (
        <div className="px-4 pt-1">
          <p className={`text-sm leading-snug ${ink}`}>{user.bio}</p>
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

      {/* Pending follow requests (private accounts only) */}
      {followRequests.length > 0 && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setRequestsOpen(true)}
            aria-label={`${followRequests.length} pending follow requests`}
            className={`ripple-host flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition-opacity active:opacity-80 ${isDarkMode ? 'bg-[#0095F6]/15' : 'bg-[#0095F6]/10'}`}
          >
            <span className={`text-[15px] font-semibold ${ink}`}>Follow requests</span>
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#0095F6] px-1.5 text-xs font-bold text-white">
              {followRequests.length}
            </span>
          </button>
        </div>
      )}

      {/* Creator dashboard entry */}
      <div className="px-4 pt-3">
        <button
          type="button"
          onClick={() => setDashboardOpen(true)}
          aria-label="Open your dashboard"
          className={`ripple-host w-full rounded-xl p-3.5 text-left transition-opacity active:opacity-80 ${isDarkMode ? 'bg-[#262626]' : 'bg-[#F0F0F0]'}`}
        >
          <span className={`block text-[15px] font-semibold ${ink}`}>Your dashboard</span>
          <span className={`block text-sm ${inkSoft}`}>{creatorStats?.likes30 ?? 0} likes in the last 30 days</span>
        </button>
      </div>

      {/* Tabs */}
      <div className={`flex border-t mt-4 ${hairline}`}>
        {([
          { id: 'posts', label: 'Posts', icon: <Grid className="w-[24px] h-[24px] stroke-[1.5]" /> },
          { id: 'reels', label: 'Reels', icon: <Film className="w-[24px] h-[24px] stroke-[1.5]" /> },
          { id: 'reposts', label: 'Reposts', icon: <Repeat2 className="w-[24px] h-[24px] stroke-[1.8]" /> },
          { id: 'saved', label: 'Saved posts', icon: <Bookmark className="w-[24px] h-[24px] stroke-[1.5]" /> },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            aria-label={t.label}
            aria-pressed={activeTab === t.id}
            className={`ripple-host flex flex-1 items-center justify-center py-3 border-b-2 ${
              activeTab === t.id
                ? 'border-[#0095F6] text-[#0095F6]'
                : 'border-transparent text-gray-400'
            }`}
          >
            {t.icon}
          </button>
        ))}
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
            <p className="text-gray-400 text-sm">{emptyText}</p>
          </div>
        )}
      </div>
      <EditProfileModal open={editOpen} onClose={() => setEditOpen(false)} />
      <AccountSheet open={accountOpen} onClose={() => setAccountOpen(false)} />
      <CreatorDashboard open={dashboardOpen} onClose={() => setDashboardOpen(false)} onOpenAccount={() => setAccountOpen(true)} />
      <FollowRequestsModal open={requestsOpen} onClose={() => setRequestsOpen(false)} />
      <FollowListModal
        userId={user.id}
        kind={followListKind ?? 'followers'}
        open={followListKind !== null}
        onClose={() => setFollowListKind(null)}
      />
    </div>
  );
};
