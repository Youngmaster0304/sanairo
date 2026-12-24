import React, { useRef, useState } from 'react';
import {
  PlusSquare,
  Menu,
  Grid,
  Bookmark,
  Film,
  Repeat2,
  Plus,
  Lock,
  Share2,
  BarChart3,
  UserPlus,
  ChevronRight,
  Play,
  Sparkles,
  Compass,
} from 'lucide-react';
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
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeletons';

type ProfileTab = 'posts' | 'reels' | 'reposts' | 'saved';

export const ProfileView: React.FC = () => {
  const { user, updateProfile } = useAuthStore();
  const { setComposerOpen, setActiveTab: setAppTab, isDarkMode, showToast, setViewerPost } = useUIStore();
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const inkSoft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const inkFaint = isDarkMode ? 'text-[#6E6E6E]' : 'text-slate-400';
  const hairline = isDarkMode ? 'border-white/[0.1]' : 'border-black/[0.1]';
  const neutralBtn = isDarkMode
    ? 'bg-[#262626] text-[#F5F5F5] hover:bg-[#333333]'
    : 'bg-[#EFEFEF] text-[#111111] hover:bg-[#E4E4E4]';

  const { data: posts = [], isLoading: postsLoading } = useFeedPosts();
  const { data: savedPosts = [], isLoading: savedLoading } = useSavedPosts();
  const { data: followCounts } = useFollowCounts(user?.id);
  const { data: followRequests = [] } = useFollowRequests();
  const { data: creatorStats } = useCreatorStats(user?.id);
  const [activeTab, setActiveTab] = useState<ProfileTab>('posts');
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
      const failure = await updateProfile({ avatar_url: url });
      if (failure) throw new Error(failure);
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not update photo.');
    } finally {
      setAvatarUploading(false);
    }
  };

  if (!user) return null;

  const tabItems: { id: ProfileTab; label: string; icon: React.ReactNode }[] = [
    { id: 'posts', label: 'Posts', icon: <Grid className="h-[22px] w-[22px] stroke-[1.7]" /> },
    { id: 'reels', label: 'Reels', icon: <Film className="h-[22px] w-[22px] stroke-[1.7]" /> },
    { id: 'reposts', label: 'Reposts', icon: <Repeat2 className="h-[22px] w-[22px] stroke-[1.8]" /> },
    { id: 'saved', label: 'Saved posts', icon: <Bookmark className="h-[22px] w-[22px] stroke-[1.7]" /> },
  ];

  const emptyState = (() => {
    switch (activeTab) {
      case 'reels':
        return {
          icon: <Film className="h-6 w-6" />,
          eyebrow: 'Reels',
          title: 'No reels yet',
          description: 'Share a short video and it will appear here — a quick idea, a process, or something you learned.',
          action: { label: 'Create a reel', icon: <Plus className="h-4 w-4" />, onClick: () => setComposerOpen(true) },
        };
      case 'reposts':
        return {
          icon: <Repeat2 className="h-6 w-6" />,
          eyebrow: 'Reposts',
          title: 'Nothing reposted yet',
          description: 'When you repost something worth sharing, it lands here for people who check out your profile.',
          action: { label: 'Explore the feed', icon: <Compass className="h-4 w-4" />, onClick: () => setAppTab('feed') },
        };
      case 'saved':
        return {
          icon: <Bookmark className="h-6 w-6" />,
          eyebrow: 'Saved',
          title: 'Your saved posts live here',
          description: 'Tap the bookmark on any post to keep it for later. Only you can see what you save.',
          action: { label: 'Explore the feed', icon: <Compass className="h-4 w-4" />, onClick: () => setAppTab('feed') },
        };
      default:
        return {
          icon: <Sparkles className="h-6 w-6" />,
          eyebrow: 'Posts',
          title: 'Share your first post',
          description: 'A photo, a short video, or a thought you want to remember. Your profile starts with one post.',
          action: { label: 'Create a post', icon: <Plus className="h-4 w-4" />, onClick: () => setComposerOpen(true) },
        };
    }
  })();

  const stats: { key: string; value: number; label: string; onClick?: () => void; aria?: string }[] = [
    { key: 'posts', value: myPosts.length, label: 'posts' },
    { key: 'followers', value: followCounts?.followers ?? 0, label: 'followers', onClick: () => setFollowListKind('followers'), aria: 'See followers' },
    { key: 'following', value: followCounts?.following ?? 0, label: 'following', onClick: () => setFollowListKind('following'), aria: 'See following' },
  ];

  return (
    <div className="min-h-screen pb-6">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2 px-4 pb-1 pt-3 lg:pt-0">
        <h2 className={`flex min-w-0 items-center gap-1.5 truncate text-[20px] font-bold ${ink}`}>
          <span className="truncate">{user.username}</span>
          {user.is_private && (
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
              isDarkMode ? 'bg-white/[0.08] text-[#D4D4D4]' : 'bg-slate-100 text-slate-600'
            }`}>
              <Lock className="h-3 w-3" aria-label="Private account" />
              Private
            </span>
          )}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            title="Create post"
            aria-label="Create post"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${ink}`}
          >
            <PlusSquare className="h-[23px] w-[23px] stroke-[1.8]" />
          </button>
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            title="Account"
            aria-label="Account menu"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${ink}`}
          >
            <Menu className="h-[23px] w-[23px] stroke-[1.8]" />
          </button>
        </div>
      </div>

      {avatarError && (
        <div className="px-4 pb-2">
          <div
            role="alert"
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              isDarkMode
                ? 'border-[#FF3040]/30 bg-[#FF3040]/10 text-[#FF9AA1]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {avatarError}
          </div>
        </div>
      )}

      {/* Header: avatar + stats */}
      <div className="px-4 pt-3">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            title={avatarUploading ? 'Uploading…' : 'Change profile photo'}
            aria-label="Change profile photo"
            disabled={avatarUploading}
            className="ripple-host group relative h-[84px] w-[84px] shrink-0 rounded-full transition-transform active:scale-95 disabled:opacity-60"
          >
            <span className={`block h-full w-full overflow-hidden rounded-full border ${isDarkMode ? 'border-white/15 bg-[#262626]' : 'border-black/10 bg-slate-100'}`}>
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="Profile" className="h-full w-full object-cover" />
              ) : (
                <span className={`flex h-full w-full items-center justify-center text-3xl font-semibold ${ink}`}>
                  {(user.username || 'S').slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {avatarUploading ? '…' : 'Edit'}
              </span>
            </span>
            <span className={`absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-[#0095F6] text-white ${
              isDarkMode ? 'border-[#0A0A0B]' : 'border-[#FAFAFA]'
            }`}>
              <Plus className="h-3.5 w-3.5" strokeWidth={2.8} />
            </span>
          </button>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            aria-label="Upload profile photo"
            onChange={handleAvatarChange}
          />

          <div className="grid flex-1 grid-cols-3 gap-1 text-center">
            {stats.map((stat) =>
              stat.onClick ? (
                <button
                  key={stat.key}
                  type="button"
                  onClick={stat.onClick}
                  aria-label={stat.aria}
                  className="ripple-host rounded-lg py-1 transition-colors hover:bg-black/[0.03] active:scale-[0.97]"
                >
                  <span className={`block text-[18px] font-bold leading-tight tabular-nums ${ink}`}>{stat.value}</span>
                  <span className={`block text-[12px] ${inkSoft}`}>{stat.label}</span>
                </button>
              ) : (
                <div key={stat.key} className="py-1">
                  <span className={`block text-[18px] font-bold leading-tight tabular-nums ${ink}`}>{stat.value}</span>
                  <span className={`block text-[12px] ${inkSoft}`}>{stat.label}</span>
                </div>
              )
            )}
          </div>
        </div>

        {/* Identity */}
        <div className="mt-3">
          <h3 className={`text-[15px] font-semibold leading-tight ${ink}`}>
            {user.display_name || user.username}
          </h3>
          <p className={`mt-0.5 text-[13px] ${inkSoft}`}>@{user.username}</p>
          {user.bio && (
            <p className={`mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed ${isDarkMode ? 'text-[#E4E4E4]' : 'text-[#262626]'}`}>
              {user.bio}
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className={`ripple-host flex-1 rounded-lg py-2.5 text-[13px] font-semibold transition-colors active:scale-[0.98] ${neutralBtn}`}
          >
            Edit profile
          </button>
          <button
            type="button"
            onClick={handleShareProfile}
            className={`ripple-host flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-[13px] font-semibold transition-colors active:scale-[0.98] ${neutralBtn}`}
          >
            <Share2 className="h-3.5 w-3.5" />
            Share profile
          </button>
          <button
            type="button"
            onClick={() => setDashboardOpen(true)}
            aria-label="Open your dashboard"
            title="Your dashboard"
            className={`ripple-host flex h-[38px] w-[42px] shrink-0 items-center justify-center rounded-lg transition-colors active:scale-[0.98] ${neutralBtn}`}
          >
            <BarChart3 className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      {/* Pending follow requests (private accounts only) */}
      {followRequests.length > 0 && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setRequestsOpen(true)}
            aria-label={`${followRequests.length} pending follow requests`}
            className={`ripple-host flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors active:scale-[0.99] ${
              isDarkMode
                ? 'border-[#0095F6]/30 bg-[#0095F6]/10 hover:bg-[#0095F6]/15'
                : 'border-[#0095F6]/25 bg-[#0095F6]/[0.06] hover:bg-[#0095F6]/10'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0095F6]/15 text-[#0095F6]">
                <UserPlus className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span className={`block text-[14px] font-semibold ${ink}`}>Follow requests</span>
                <span className={`block text-[12px] ${inkSoft}`}>People waiting for your approval</span>
              </span>
            </span>
            <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[#0095F6] px-1.5 text-xs font-semibold text-white">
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
          className={`ripple-host flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors active:scale-[0.99] ${
            isDarkMode ? 'border-white/[0.08] bg-[#121214] hover:bg-white/[0.05]' : 'border-black/[0.08] bg-white hover:bg-slate-50'
          }`}
        >
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isDarkMode ? 'bg-white/[0.08] text-[#F5F5F5]' : 'bg-[#F5F5F5] text-[#111111]'}`}>
            <BarChart3 className="h-[18px] w-[18px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-[13.5px] font-semibold ${ink}`}>Your dashboard</span>
            <span className={`mt-0.5 block truncate text-[12px] ${inkSoft}`}>
              {creatorStats?.likes30 ?? 0} likes in the last 30 days
            </span>
          </span>
          <ChevronRight className={`h-4 w-4 shrink-0 ${inkFaint}`} />
        </button>
      </div>

      {/* Tabs */}
      <div className={`mt-5 flex border-t ${hairline}`}>
        {tabItems.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              aria-label={t.label}
              aria-pressed={active}
              className={`ripple-host relative flex flex-1 flex-col items-center justify-center gap-1 py-3 transition-colors ${
                active
                  ? ink
                  : isDarkMode
                    ? 'text-[#6E6E6E] hover:text-[#B3B3B3]'
                    : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              {t.icon}
              <span className="text-[10px] font-medium leading-none">{t.label === 'Saved posts' ? 'Saved' : t.label}</span>
              {active && <span className="absolute bottom-0 h-[2px] w-full bg-[#0095F6]" />}
            </button>
          );
        })}
      </div>

      {/* Grid / Empty state */}
      {(activeTab === 'saved' ? savedLoading : postsLoading) && visiblePosts.length === 0 ? (
        <div className="grid grid-cols-3 gap-[2px] pt-[2px]" aria-busy="true" aria-label="Loading posts">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square w-full rounded-none" />
          ))}
        </div>
      ) : visiblePosts.length > 0 ? (
        <div className="grid grid-cols-3 gap-[2px] pt-[2px]">
          {visiblePosts.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => setViewerPost(post)}
              aria-label={`Open post${post.caption ? `: ${post.caption.slice(0, 40)}` : ''}`}
              className={`ripple-host group relative aspect-square overflow-hidden text-left ${
                isDarkMode ? 'bg-[#1C1C1F]' : 'bg-slate-100'
              }`}
            >
              {post.media_url ? (
                <>
                  <img
                    src={post.media_type === 'video' ? videoPosterUrl(post.media_url) || post.media_url : post.media_url}
                    alt={post.caption || 'User post'}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-200 group-active:scale-[0.98]"
                  />
                  {post.media_type === 'video' && (
                    <span className="pointer-events-none absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      <Play className="h-3 w-3 fill-white" />
                      Reel
                    </span>
                  )}
                  {post.media_items && post.media_items.length > 1 && (
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {post.media_items.length}
                    </span>
                  )}
                </>
              ) : (
                <span className={`flex h-full w-full items-center justify-center p-3 text-center text-[11px] font-medium ${
                  isDarkMode ? 'text-[#B3B3B3]' : 'text-slate-600'
                }`}>
                  <span className="line-clamp-4">{(post.caption || 'Post').slice(0, 80)}</span>
                </span>
              )}
            </button>
          ))}
        </div>
      ) : (
        <div className="px-4 pt-5">
          <EmptyState
            compact
            icon={emptyState.icon}
            eyebrow={emptyState.eyebrow}
            title={emptyState.title}
            description={emptyState.description}
            primaryAction={emptyState.action}
          />
        </div>
      )}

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
