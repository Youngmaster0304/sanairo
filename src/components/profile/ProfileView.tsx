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
  Pencil,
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

type ProfileTab = 'posts' | 'reels' | 'reposts' | 'saved';

export const ProfileView: React.FC = () => {
  const { user, updateProfile } = useAuthStore();
  const { setComposerOpen, setActiveTab: setAppTab, isDarkMode, showToast } = useUIStore();
  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-slate-900';
  const inkSoft = isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500';
  const inkFaint = isDarkMode ? 'text-[#667085]' : 'text-slate-400';
  const hairline = isDarkMode ? 'border-white/[0.07]' : 'border-black/[0.06]';
  const panel = isDarkMode
    ? 'border-white/[0.07] bg-[#0B0E15]/85'
    : 'border-black/[0.06] bg-white';
  const softButton = isDarkMode
    ? 'border border-white/[0.08] bg-white/[0.04] text-[#EAF2FF] hover:bg-white/[0.08]'
    : 'border border-black/[0.07] bg-white text-slate-800 hover:bg-slate-50';

  const { data: posts = [] } = useFeedPosts();
  const { data: savedPosts = [] } = useSavedPosts();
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
      await updateProfile({ avatar_url: url });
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
      <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-3 lg:pt-0">
        <div className="min-w-0">
          <h2 className={`flex items-center gap-1.5 truncate font-display text-[20px] font-bold tracking-[-0.02em] ${ink}`}>
            {user.username}
            {user.is_private && (
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${isDarkMode ? 'border-white/10 bg-white/[0.05] text-[#B7C1D0]' : 'border-black/[0.07] bg-slate-50 text-slate-600'}`}>
                <Lock className="h-3 w-3" aria-label="Private account" />
                Private
              </span>
            )}
          </h2>
          <p className={`mt-0.5 text-[11.5px] ${inkFaint}`}>Your space on Sanairo</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            title="Create post"
            aria-label="Create post"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95 ${softButton}`}
          >
            <PlusSquare className="h-[20px] w-[20px]" />
          </button>
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            title="Account"
            aria-label="Account menu"
            className={`ripple-host flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95 ${softButton}`}
          >
            <Menu className="h-[20px] w-[20px]" />
          </button>
        </div>
      </div>

      {avatarError && (
        <div className="px-4 pb-2">
          <div
            role="alert"
            className={`rounded-2xl border px-3.5 py-2.5 text-xs ${
              isDarkMode
                ? 'border-[#FF3040]/30 bg-[#FF3040]/10 text-[#FF9AA1]'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {avatarError}
          </div>
        </div>
      )}

      {/* Hero card */}
      <div className="px-4">
        <div className={`relative overflow-hidden rounded-[28px] border shadow-[0_34px_90px_-56px_rgba(0,0,0,0.95)] ${panel}`}>
          {/* Cover */}
          <div className="relative h-[92px] overflow-hidden bg-[linear-gradient(120deg,#0E2A52_0%,#123B78_38%,#3B2F86_78%,#131A2E_100%)]">
            <div
              aria-hidden="true"
              className="absolute -left-10 -top-16 h-44 w-44 rounded-full bg-[#22D3EE]/30 blur-[55px]"
            />
            <div
              aria-hidden="true"
              className="absolute -right-8 top-0 h-40 w-40 rounded-full bg-[#7C5CFF]/40 blur-[50px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-[0.18]"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.9) 1px, transparent 0)',
                backgroundSize: '18px 18px',
              }}
            />
            <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white/90 backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-[#8FD0FF]" />
              Member
            </span>
          </div>

          <div className="px-4 pb-4">
            {/* Avatar overlapping cover */}
            <div className="relative -mt-11 flex items-end justify-between gap-3">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                title={avatarUploading ? 'Uploading…' : 'Change profile photo'}
                aria-label="Change profile photo"
                disabled={avatarUploading}
                className="ripple-host group relative h-[92px] w-[92px] shrink-0 rounded-full p-[3px] brand-gradient shadow-[0_16px_36px_-14px_rgba(0,149,246,0.9)] transition-transform active:scale-95 disabled:opacity-60"
              >
                <span className={`relative block h-full w-full overflow-hidden rounded-full border-[3px] ${isDarkMode ? 'border-[#0B0E15] bg-[#171C27]' : 'border-white bg-slate-100'}`}>
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    <span className={`flex h-full w-full items-center justify-center text-3xl font-bold ${ink}`}>
                      {(user.username || 'S').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/45 text-[10px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {avatarUploading ? '…' : 'Edit'}
                  </span>
                </span>
                <span className="absolute bottom-0.5 right-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0B0E15] brand-gradient text-white shadow-lg">
                  <Plus className="h-4 w-4" strokeWidth={2.8} />
                </span>
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>

            {/* Identity */}
            <div className="mt-3">
              <h3 className={`font-display text-[19px] font-bold leading-tight tracking-[-0.02em] ${ink}`}>
                {user.display_name || user.username}
              </h3>
              <p className={`mt-0.5 text-[12px] ${inkSoft}`}>@{user.username}</p>
              {user.bio && (
                <p className={`mt-2.5 whitespace-pre-wrap text-[13px] leading-relaxed ${isDarkMode ? 'text-[#DCE3EE]' : 'text-slate-700'}`}>
                  {user.bio}
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="ripple-host inline-flex flex-1 items-center justify-center gap-1.5 rounded-full brand-gradient px-4 py-2.5 text-[13px] font-bold text-white shadow-[0_12px_28px_-12px_rgba(0,149,246,0.95)] ring-1 ring-white/15 transition-transform active:scale-[0.97]"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit profile
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className={`ripple-host inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-bold transition-all active:scale-[0.97] ${softButton}`}
              >
                <Share2 className="h-3.5 w-3.5" />
                Share profile
              </button>
            </div>

            {/* Stats */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              {stats.map((stat) => {
                const content = (
                  <>
                    <span className={`block font-display text-[18px] font-bold leading-none tracking-[-0.02em] ${ink}`}>
                      {stat.value}
                    </span>
                    <span className={`mt-1 block text-[10.5px] font-semibold uppercase tracking-[0.1em] ${inkSoft}`}>
                      {stat.label}
                    </span>
                  </>
                );
                const cls = `rounded-2xl border px-2 py-2.5 text-center ${panel}`;
                return stat.onClick ? (
                  <button
                    key={stat.key}
                    type="button"
                    onClick={stat.onClick}
                    aria-label={stat.aria}
                    className={`ripple-host transition-colors active:scale-[0.97] ${cls} ${isDarkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-slate-50'}`}
                  >
                    {content}
                  </button>
                ) : (
                  <div key={stat.key} className={cls}>
                    {content}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Pending follow requests (private accounts only) */}
      {followRequests.length > 0 && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setRequestsOpen(true)}
            aria-label={`${followRequests.length} pending follow requests`}
            className={`ripple-host flex w-full items-center justify-between gap-3 rounded-[20px] border px-4 py-3 text-left transition-all active:scale-[0.99] ${
              isDarkMode
                ? 'border-[#0095F6]/30 bg-[#0095F6]/10 hover:bg-[#0095F6]/15'
                : 'border-[#0095F6]/20 bg-[#0095F6]/[0.06] hover:bg-[#0095F6]/10'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0095F6]/15 text-[#4DAFFF]">
                <UserPlus className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0">
                <span className={`block text-[14px] font-bold ${ink}`}>Follow requests</span>
                <span className={`block text-[11.5px] ${inkSoft}`}>People waiting for your approval</span>
              </span>
            </span>
            <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[#0095F6] px-1.5 text-xs font-bold text-white shadow-[0_6px_16px_-6px_rgba(0,149,246,0.9)]">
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
          className={`ripple-host relative flex w-full items-center gap-3 overflow-hidden rounded-[22px] border p-3.5 text-left transition-all active:scale-[0.99] ${
            isDarkMode
              ? 'border-white/[0.08] bg-[linear-gradient(120deg,rgba(0,149,246,0.16),rgba(124,92,255,0.10)_55%,rgba(255,255,255,0.02))] hover:border-[#0095F6]/35'
              : 'border-[#0095F6]/15 bg-[linear-gradient(120deg,rgba(0,149,246,0.08),rgba(124,92,255,0.05)_55%,rgba(255,255,255,0.6))] hover:border-[#0095F6]/30'
          }`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] brand-gradient text-white shadow-[0_12px_26px_-12px_rgba(0,149,246,0.95)]">
            <BarChart3 className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-[14px] font-bold ${ink}`}>Your dashboard</span>
            <span className={`mt-0.5 block text-[12px] ${inkSoft}`}>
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
                  ? isDarkMode ? 'text-[#6FBEFF]' : 'text-[#0077D4]'
                  : isDarkMode ? 'text-[#748094] hover:text-white' : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              {t.icon}
              <span className="text-[10px] font-semibold leading-none">{t.label === 'Saved posts' ? 'Saved' : t.label}</span>
              {active && <span className="absolute bottom-0 h-[2.5px] w-8 rounded-full brand-gradient" />}
            </button>
          );
        })}
      </div>

      {/* Grid / Empty state */}
      {visiblePosts.length > 0 ? (
        <div className="grid grid-cols-3 gap-1 px-1 pt-1 lg:gap-1.5 lg:px-0 lg:pt-1.5">
          {visiblePosts.map((post) => (
            <div
              key={post.id}
              className={`group relative aspect-square overflow-hidden ${
                isDarkMode ? 'bg-[#111621] lg:rounded-[14px]' : 'bg-slate-100 lg:rounded-[14px]'
              }`}
            >
              {post.media_url ? (
                <>
                  <img
                    src={post.media_type === 'video' ? videoPosterUrl(post.media_url) || post.media_url : post.media_url}
                    alt={post.caption || 'User post'}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  />
                  {post.media_type === 'video' && (
                    <span className="pointer-events-none absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-1 text-[9.5px] font-bold text-white backdrop-blur-md">
                      <Play className="h-3 w-3 fill-white" />
                      Reel
                    </span>
                  )}
                  {post.media_items && post.media_items.length > 1 && (
                    <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/55 px-1.5 py-1 text-[9.5px] font-bold text-white backdrop-blur-md">
                      {post.media_items.length}
                    </span>
                  )}
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,rgba(0,149,246,0.22),rgba(124,92,255,0.18))] p-2 text-center text-[10.5px] font-medium text-white/85">
                  <span className="line-clamp-3">{(post.caption || 'Post').slice(0, 60)}</span>
                </div>
              )}
            </div>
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
