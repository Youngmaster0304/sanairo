import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Share2,
  Info,
  ShieldCheck,
  Ban,
  Bookmark,
  Lock,
  Heart,
  MessageCircle,
} from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  useCreatorStats,
  useFollowList,
  useSavedPosts,
  useToggleFollow,
} from '../../hooks/useSupabase';
import { shareProfile } from '../../lib/share';
import { videoPosterUrl } from '../../lib/feedMedia';
import { Avatar } from '../ui/Avatar';
import { Spinner } from '../ui/Spinner';

/**
 * Creator dashboard (Instagram-style): Home / Performance / Content / Audience.
 *
 * Sanairo does not track raw "views" yet, so every number here is real and
 * labelled honestly — likes, comments, followers and posts over the last
 * 30 days, computed from the user's own rows.
 */
interface CreatorDashboardProps {
  open: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
}

type Tab = 'home' | 'performance' | 'content' | 'audience';
type SortMode = 'latest' | 'likes' | 'comments';

function Sparkline({ data, dark }: { data: number[]; dark: boolean }) {
  const max = Math.max(...data, 1);
  const points = data
    .map((v, i) => `${(i / (data.length - 1)) * 100},${34 - (v / max) * 30}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 36" preserveAspectRatio="none" className="h-20 w-full" aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke="#0095F6"
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export const CreatorDashboard: React.FC<CreatorDashboardProps> = ({ open, onClose, onOpenAccount }) => {
  const { isDarkMode, showToast, setSharedPostId, setActiveTab } = useUIStore();
  const user = useAuthStore((s) => s.user);
  const { data: stats, isLoading } = useCreatorStats(open ? user?.id : null);
  const { data: savedPosts = [] } = useSavedPosts();
  const { data: recentFollowers = [] } = useFollowList(open ? user?.id : null, 'followers');
  const toggleFollow = useToggleFollow();
  const [tab, setTab] = useState<Tab>('home');
  const [sortMode, setSortMode] = useState<SortMode>('latest');

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const card = isDarkMode ? 'bg-[#262626]' : 'bg-[#F0F0F0]';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const pageBg = isDarkMode ? 'bg-[#0A0A0B]' : 'bg-[#FAFAFA]';

  const sortedPosts = useMemo(() => {
    const list = [...(stats?.topPosts || [])];
    // topPosts is already engagement-sorted; for "latest" we need date order.
    if (sortMode === 'likes') list.sort((a, b) => b.like_count - a.like_count);
    else if (sortMode === 'comments') list.sort((a, b) => b.comment_count - a.comment_count);
    else list.sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    return list;
  }, [stats, sortMode]);

  const overlayId = React.useId();
  const registerOverlay = useUIStore((s) => s.registerOverlay);
  const unregisterOverlay = useUIStore((s) => s.unregisterOverlay);
  React.useEffect(() => {
    if (!open) return;
    registerOverlay(overlayId, onClose);
    return () => unregisterOverlay(overlayId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, overlayId]);

  if (!open) return null;

  const accountHealthy = !!user && !user.is_banned && (user.warning_count || 0) === 0;
  const barMax = Math.max(stats?.postLikes || 0, stats?.reelLikes || 0, stats?.stories || 0, 1);

  const openPost = (id: string) => {
    setSharedPostId(id);
    setActiveTab('feed');
    onClose();
  };

  const goAccount = () => {
    onClose();
    window.setTimeout(onOpenAccount, 60);
  };

  const tabBtn = (id: Tab, label: string) => (
    <button
      type="button"
      onClick={() => setTab(id)}
      aria-pressed={tab === id}
      className={`ripple-host flex-1 py-3 text-sm font-semibold transition-colors ${
        tab === id ? `${ink} border-b-2 border-[#0095F6]` : `${soft} border-b-2 border-transparent`
      }`}
    >
      {label}
    </button>
  );

  return createPortal(
    <div className={`fixed inset-0 z-[85] flex flex-col animate-fade-in ${pageBg}`}>
      {/* Header */}
      <div className="mx-auto flex w-full max-w-[1100px] items-center gap-3 px-4 py-3">
        <button type="button" onClick={onClose} aria-label="Close dashboard" className={`ripple-host rounded-full p-1 ${ink}`}>
          <ArrowLeft className="h-6 w-6" />
        </button>
        <h2 className={`flex-1 text-lg font-bold ${ink}`}>Your dashboard</h2>
        {user && (
          <button
            type="button"
            aria-label="Share profile"
            className={`ripple-host rounded-full p-1.5 ${ink}`}
            onClick={async () => {
              const outcome = await shareProfile(user.username);
              if (outcome === 'copied') showToast('Profile link copied');
              else if (outcome === 'failed') showToast('Could not share your profile');
            }}
          >
            <Share2 className="h-5 w-5" />
          </button>
        )}
        <button
          type="button"
          aria-label="About these numbers"
          className={`ripple-host rounded-full p-1.5 ${ink}`}
          onClick={() => showToast('Sanairo tracks likes, comments and followers — there is no view counter yet.')}
        >
          <Info className="h-5 w-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className={`border-b ${hairline}`}><div className="mx-auto flex w-full max-w-[1100px] px-2">
        {tabBtn('home', 'Home')}
        {tabBtn('performance', 'Performance')}
        {tabBtn('content', 'Content')}
        {tabBtn('audience', 'Audience')}
      </div>

      </div>
      <div className="mx-auto w-full max-w-[1100px] flex-1 overflow-y-auto px-4 pb-10 pt-4">
        {isLoading || !stats ? (
          <div className="flex h-64 items-center justify-center">
            <Spinner size={28} className={ink} label="Loading dashboard" />
          </div>
        ) : tab === 'home' ? (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={`text-base font-bold ${ink}`}>Summary</h3>
              <span className={`text-sm font-medium ${soft}`}>30 days</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl p-4 ${card}`}>
                <p className={`text-sm ${soft}`}>Likes</p>
                <p className={`mt-1 text-2xl font-bold ${ink}`}>{stats.likes30}</p>
                <p className={`text-xs ${soft}`}>{stats.totalLikes} all time</p>
                <div className="mt-3">
                  <Sparkline data={stats.dailyLikes} dark={isDarkMode} />
                </div>
                <p className={`text-[11px] ${soft}`}>Last 30 days</p>
              </div>
              <div className="flex flex-col gap-3">
                <div className={`flex-1 rounded-2xl p-4 ${card}`}>
                  <p className={`text-sm ${soft}`}>Followers</p>
                  <p className={`mt-1 text-2xl font-bold ${ink}`}>{stats.followers}</p>
                  <p className="text-xs font-semibold text-[#2FBD6B]">
                    {stats.newFollowers30 > 0 ? `+${stats.newFollowers30} new` : 'No new followers'}
                  </p>
                </div>
                <div className={`flex-1 rounded-2xl p-4 ${card}`}>
                  <p className={`text-sm ${soft}`}>Comments</p>
                  <p className={`mt-1 text-2xl font-bold ${ink}`}>{stats.comments30}</p>
                  <p className={`text-xs ${soft}`}>last 30 days</p>
                </div>
              </div>
            </div>

            <h3 className={`mb-3 mt-6 text-base font-bold ${ink}`}>Tools</h3>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={goAccount} className={`ripple-host rounded-2xl p-4 text-left ${card}`}>
                <p className={`text-sm font-semibold ${ink}`}>Account status</p>
                <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${accountHealthy ? 'text-[#2FBD6B]' : 'text-[#FF3040]'}`}>
                  <ShieldCheck className="h-4 w-4" /> {user?.is_banned ? 'Suspended' : accountHealthy ? 'Good standing' : `${user?.warning_count || 0} warning(s)`}
                </p>
              </button>
              <button type="button" onClick={goAccount} className={`ripple-host rounded-2xl p-4 text-left ${card}`}>
                <p className={`text-sm font-semibold ${ink}`}>Blocked accounts</p>
                <p className={`mt-1 flex items-center gap-1.5 text-xs ${soft}`}><Ban className="h-4 w-4" /> {stats.blockedCount} blocked</p>
              </button>
              <button type="button" onClick={goAccount} className={`ripple-host rounded-2xl p-4 text-left ${card}`}>
                <p className={`text-sm font-semibold ${ink}`}>Saved posts</p>
                <p className={`mt-1 flex items-center gap-1.5 text-xs ${soft}`}><Bookmark className="h-4 w-4" /> {savedPosts.length} saved</p>
              </button>
              <button type="button" onClick={goAccount} className={`ripple-host rounded-2xl p-4 text-left ${card}`}>
                <p className={`text-sm font-semibold ${ink}`}>Privacy &amp; account</p>
                <p className={`mt-1 flex items-center gap-1.5 text-xs ${soft}`}><Lock className="h-4 w-4" /> Policy, deletion, log out</p>
              </button>
            </div>
          </>
        ) : tab === 'performance' ? (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h3 className={`text-base font-bold ${ink}`}>All content</h3>
              <span className={`text-sm font-medium ${soft}`}>30 days</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={`rounded-2xl p-4 ${card}`}>
                <p className={`text-sm ${soft}`}>Likes</p>
                <p className={`mt-1 text-2xl font-bold ${ink}`}>{stats.likes30}</p>
                <p className={`text-xs ${soft}`}>{stats.totalLikes} all time</p>
              </div>
              <div className={`rounded-2xl p-4 ${card}`}>
                <p className={`text-sm ${soft}`}>Comments</p>
                <p className={`mt-1 text-2xl font-bold ${ink}`}>{stats.comments30}</p>
                <p className={`text-xs ${soft}`}>{stats.totalComments} all time</p>
              </div>
            </div>
            <div className={`mt-3 rounded-2xl p-4 ${card}`}>
              <Sparkline data={stats.dailyLikes} dark={isDarkMode} />
              <div className={`mt-1 flex justify-between text-[11px] ${soft}`}>
                <span>30 days ago</span>
                <span>Today</span>
              </div>
            </div>

            <h3 className={`mb-3 mt-6 text-base font-bold ${ink}`}>Engagement by content type</h3>
            <div className="flex flex-col gap-4">
              {[
                { label: 'Posts', value: stats.postLikes },
                { label: 'Reels', value: stats.reelLikes },
                { label: 'Stories', value: stats.stories },
              ].map((row) => (
                <div key={row.label}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className={`text-sm font-medium ${ink}`}>{row.label}</span>
                    <span className={`text-sm font-semibold ${ink}`}>{row.value}</span>
                  </div>
                  <div className={`h-2.5 overflow-hidden rounded-full ${isDarkMode ? 'bg-white/10' : 'bg-gray-200'}`}>
                    <div
                      className="h-full rounded-full bg-[#0095F6]"
                      style={{ width: `${Math.max(row.value > 0 ? 3 : 0, (row.value / barMax) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className={`text-[11px] leading-relaxed ${soft}`}>
                Posts and Reels show likes received; Stories shows story count. Sanairo does not track views yet.
              </p>
            </div>
          </>
        ) : tab === 'content' ? (
          <>
            <div className="mb-3 flex gap-2">
              {(['latest', 'likes', 'comments'] as SortMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  aria-pressed={sortMode === mode}
                  className={`ripple-host rounded-full px-4 py-2 text-sm font-semibold ${
                    sortMode === mode
                      ? 'bg-[#0095F6] text-white'
                      : `${card} ${ink}`
                  }`}
                >
                  {mode === 'latest' ? 'Latest' : mode === 'likes' ? 'Likes' : 'Comments'}
                </button>
              ))}
            </div>
            {sortedPosts.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-20 text-center">
                <p className={`text-lg font-bold ${ink}`}>No content yet</p>
                <p className={`max-w-[260px] text-sm ${soft}`}>When you share posts here, their likes and comments show up in your dashboard.</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-0.5">
                {sortedPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => openPost(post.id)}
                    aria-label={post.caption || 'Open post'}
                    className="ripple-host relative aspect-square overflow-hidden"
                  >
                    {post.media_url ? (
                      <img
                        src={post.media_type === 'video' ? videoPosterUrl(post.media_url) || post.media_url : post.media_url}
                        alt={post.caption || 'Post'}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className={`flex h-full w-full items-center justify-center px-2 text-center text-[11px] ${card} ${soft}`}>
                        {(post.caption || 'Post').slice(0, 60)}
                      </span>
                    )}
                    <span className="absolute bottom-1.5 left-1.5 flex items-center gap-2 text-[11px] font-bold text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.8)]">
                      <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5 fill-white" />{post.like_count}</span>
                      <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 fill-white" />{post.comment_count}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center pt-6">
            <p className={`text-4xl font-bold ${ink}`}>{stats.followers}</p>
            <p className={`mt-1 text-base ${ink}`}>Followers</p>
            <p className={`mt-1 text-sm font-semibold text-[#2FBD6B]`}>+{stats.newFollowers30} in the last 30 days</p>
            {stats.followers < 100 && (
              <p className={`mt-6 w-full text-sm leading-relaxed ${soft}`}>
                Audience details grow as your follower count grows. Recent followers are listed below.
              </p>
            )}
            <ul className="mt-6 flex w-full flex-col gap-1">
              {recentFollowers.slice(0, 20).map(({ profile, isFollowing }) => {
                const isMe = user?.id === profile.id;
                return (
                  <li key={profile.id} className="flex items-center gap-3 rounded-xl px-2 py-2">
                    <Avatar src={profile.avatar_url} alt={profile.username} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${ink}`}>{profile.username}</p>
                      {profile.display_name && <p className={`truncate text-xs ${soft}`}>{profile.display_name}</p>}
                    </div>
                    {!isMe && (
                      <button
                        type="button"
                        disabled={toggleFollow.isPending}
                        onClick={() =>
                          toggleFollow.mutate(
                            { authorId: profile.id, isFollowing },
                            { onSuccess: () => showToast(isFollowing ? `Unfollowed @${profile.username}` : `Following @${profile.username}`) }
                          )
                        }
                        className={`ripple-host shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-bold disabled:opacity-50 ${
                          isFollowing
                            ? isDarkMode ? 'bg-white/10 text-white' : 'bg-gray-100 text-black'
                            : 'bg-[#0095F6] text-white'
                        }`}
                      >
                        {isFollowing ? 'Following' : 'Follow back'}
                      </button>
                    )}
                  </li>
                );
              })}
              {recentFollowers.length === 0 && (
                <p className={`py-8 text-center text-sm ${soft}`}>No followers yet. Share your profile to get your first followers.</p>
              )}
            </ul>
          </div>
        )}
      </div>
    </div>
  , document.body);
};
