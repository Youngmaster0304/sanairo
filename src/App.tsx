import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { X } from 'lucide-react';
import logoUrl from './assets/logo.png';
import { Header } from './components/ui/Header';
import { NavigationTabBar } from './components/ui/NavigationTabBar';
import { DesktopSidebar } from './components/ui/DesktopSidebar';
import { DesktopRightRail } from './components/ui/DesktopRightRail';
import { PublicProfileModal } from './components/profile/PublicProfileModal';
import { StoryRow } from './components/stories/StoryRow';
import { PostCard } from './components/feed/PostCard';
import { CommentModal } from './components/feed/CommentModal';
import { Toast } from './components/ui/Toast';
import { FeedSkeleton } from './components/ui/Skeletons';
import { useTabScrollMemory } from './hooks/useTabScrollMemory';
import { TimerRing } from './components/focus/TimerRing';
import { WeeklyHabitChart } from './components/focus/WeeklyHabitChart';
import { HabitNudgeModal } from './components/focus/HabitNudgeModal';
import { ExploreView } from './components/explore/ExploreView';
import { ReelsView } from './components/reels/ReelsView';
import { PostComposerModal } from './components/create/PostComposerModal';
import { ProfileView } from './components/profile/ProfileView';
import { NotificationsModal } from './components/notifications/NotificationsModal';
import { MessagesModal } from './components/messages/MessagesModal';
import { ContentWarningModal } from './components/moderation/ContentWarningModal';
import { SuspendedScreen } from './components/moderation/SuspendedScreen';
import { UnderReviewModal } from './components/moderation/UnderReviewModal';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { TagChip } from './components/ui/TagChip';
import { contentTags } from './constants/theme';

import { useAuthStore } from './stores/useAuthStore';
import { AuthScreens } from './components/auth/AuthScreens';
import { IntroSplash } from './components/intro/IntroSplash';

import { useUIStore } from './stores/useUIStore';
import { useTimerStore } from './stores/useTimerStore';
import { useFeedStore } from './stores/useFeedStore';
import { useDiscoverStore } from './stores/useDiscoverStore';
import { Sparkles, Compass, Flame, Users, Calendar, BookOpen } from 'lucide-react';
import { useFeedPosts, useStories } from './hooks/useSupabase';
import { StoryViewer } from './components/stories/StoryViewer';

/**
 * Feed tab. Mounted only when the user is authenticated, so the feed query
 * never runs (and caches an empty result) before the session is restored.
 */
const FeedTab: React.FC<{ onOpenComments: (id: string) => void }> = ({ onOpenComments }) => {
  const { activeTagFilter } = useFeedStore();
  const { data: posts = [], isLoading: isLoadingPosts } = useFeedPosts();
  const sharedPostId = useUIStore((s) => s.sharedPostId);
  const setSharedPostId = useUIStore((s) => s.setSharedPostId);
  const showToast = useUIStore((s) => s.showToast);

  const filteredPosts = activeTagFilter
    ? posts.filter((p) => p.content_tags?.includes(activeTagFilter))
    : posts;

  // A link like .../?post=<id> must land on the post itself, not the top of the
  // feed. Scroll it into view, outline it briefly, then drop the highlight.
  useEffect(() => {
    if (!sharedPostId || posts.length === 0) return;
    let clearTimer: number | undefined;
    const scrollTimer = window.setTimeout(() => {
      const el = document.querySelector(`[data-post-id="${sharedPostId}"]`);
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      } else {
        showToast('That post is no longer available');
      }
      clearTimer = window.setTimeout(() => setSharedPostId(null), 5000);
    }, 350);
    return () => {
      window.clearTimeout(scrollTimer);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [sharedPostId, posts.length, setSharedPostId, showToast]);

  return (
    <div className="space-y-4">
      {/* Stories: 24h rings above the feed */}
      <StoryRow />

      {/* Feed Posts */}
      <div className="space-y-4">
        {isLoadingPosts && posts.length === 0 && <FeedSkeleton count={2} />}
        {!isLoadingPosts && posts.length === 0 && (
          <div className="py-16 text-center text-gray-400 text-sm">
            Your feed is quiet. Follow people or share your first post to get started.
          </div>
        )}
        {filteredPosts.map((post) => (
          <PostCard key={post.id} post={post} onOpenComments={onOpenComments} />
        ))}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const { user, isAuthenticated, initialized, init } = useAuthStore();
  const { activeTab, isDarkMode, setOnboardingOpen, setActiveTab, sharedPostId, setSharedPostId, publicProfileUsername, setPublicProfileUsername, storyAuthorId, setStoryAuthorId } = useUIStore();
  const { data: allStories = [] } = useStories();
  const authorStories = storyAuthorId ? allStories.filter((s) => s.author_id === storyAuthorId) : [];
  const { activeSubTab, setActiveSubTab } = useDiscoverStore();

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [sharedUsername, setSharedUsername] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Stable identity keeps PostCard's React.memo effective while scrolling.
  const openComments = useCallback((id: string) => setActiveCommentPostId(id), []);

  // Each tab remembers where the user stopped scrolling.
  useTabScrollMemory(activeTab);

  // Minimum intro beat so the dolphin animation is always seen in full.
  const [introElapsed, setIntroElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setIntroElapsed(true), 2100);
    return () => clearTimeout(t);
  }, []);

  // Restore Supabase session on first load (before deciding auth vs app view)
  useEffect(() => {
    init();
  }, [init]);

  // Material-style ripple on every pressable element (Android touch feedback).
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('button, a, [role="button"]') as HTMLElement | null;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8) return;
      const size = Math.max(rect.width, rect.height) * 1.1;
      const ink = document.createElement('span');
      ink.className = 'ripple-ink';
      ink.style.width = size + 'px';
      ink.style.height = size + 'px';
      ink.style.left = e.clientX - rect.left + 'px';
      ink.style.top = e.clientY - rect.top + 'px';
      el.classList.add('ripple-host');
      el.appendChild(ink);
      window.setTimeout(() => ink.remove(), 650);
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Shared links: `?post=<id>` opens the feed focused on that post. Reading it
  // here (not in the feed) means it survives the login screen for a new visitor.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postId = params.get('post');
    if (postId) {
      setSharedPostId(postId);
      setActiveTab('feed');
    }
    // `?u=<username>` opens that person's profile (from "Share profile").
    const username = params.get('u') || (window.location.pathname.match(/^\/u\/([A-Za-z0-9_.]+)/)?.[1] ?? null);
    if (username) setSharedUsername(username.replace(/^@+/, ''));
  }, [setSharedPostId, setActiveTab]);

  // Native deep links (com.sanairo.app://post/<id>, /u/<name>) from the web
  // "Open app" banner, other apps, or the OS. Warm starts arrive via the
  // event; cold starts via getLaunchUrl.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => unknown } | undefined;
    let cancelled = false;
    const apply = (raw: string) => {
      try {
        const u = new URL(raw);
        const postId =
          u.searchParams.get('post') ||
          (u.host === 'post' ? u.pathname.split('/').filter(Boolean)[0] : null);
        if (postId) {
          setSharedPostId(postId);
          setActiveTab('feed');
          return;
        }
        const name =
          u.searchParams.get('u') ||
          (u.host === 'u' ? u.pathname.split('/').filter(Boolean)[0] : null);
        if (name) setSharedUsername(decodeURIComponent(name).replace(/^@+/, ''));
      } catch {
        /* not a deep link we understand */
      }
    };
    (async () => {
      const { App: CapApp } = await import('@capacitor/app');
      const launch = await CapApp.getLaunchUrl();
      if (!cancelled && launch?.url) apply(launch.url);
      if (!cancelled) handle = await CapApp.addListener('appUrlOpen', ({ url }) => apply(url));
    })();
    return () => {
      cancelled = true;
      handle?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSharedPostId, setActiveTab]);

  // Hardware back (Android): close the topmost overlay instead of leaving
  // the app — story viewer, sheets, dashboard, then app-level modals, then
  // fall back to the Feed tab before exiting.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => unknown } | undefined;
    let cancelled = false;
    (async () => {
      const { App: CapApp } = await import('@capacitor/app');
      if (cancelled) return;
      handle = await CapApp.addListener('backButton', () => {
        const st = useUIStore.getState();
        const top = st.overlayStack[st.overlayStack.length - 1];
        if (top) { top.close(); return; }
        if (st.publicProfileUsername) { st.setPublicProfileUsername(null); return; }
        if (st.isMessagesOpen) { st.setMessagesOpen(false); return; }
        if (st.isComposerOpen) { st.setComposerOpen(false); return; }
        if (st.isNotificationsOpen) { st.setNotificationsOpen(false); return; }
        if (st.isOnboardingOpen) { st.setOnboardingOpen(false); return; }
        if (st.activeTab !== 'feed') { st.setActiveTab('feed'); return; }
        void CapApp.exitApp();
      });
    })();
    return () => {
      cancelled = true;
      handle?.remove();
    };
  }, []);

  // First-run personalization: open onboarding for any signed-in user who
  // hasn't saved interests yet (fresh signups + seeded accounts alike).
  // Completing it persists interests, which flips this condition off.
  useEffect(() => {
    if (initialized && isAuthenticated && user && (!user.interests || user.interests.length === 0)) {
      setOnboardingOpen(true);
    }
  }, [initialized, isAuthenticated, user, setOnboardingOpen]);

  // Passive-browse nudge: after 10 minutes of browsing without a running focus
  // session, surface the habit nudge. The counter resets each time it fires, so
  // a dismissed nudge can come back after another 10 minutes of browsing.
  const browseSecondsRef = useRef(0);
  const { triggerHabitNudge } = useTimerStore();
  useEffect(() => {
    if (!isAuthenticated) return;
    browseSecondsRef.current = 0;
    const interval = setInterval(() => {
      const timer = useTimerStore.getState();
      // Don't accumulate while a focus session runs or a nudge is on screen
      if (timer.status === 'running' || timer.showNudgeModal) return;
      browseSecondsRef.current += 5;
      if (browseSecondsRef.current >= 600) {
        browseSecondsRef.current = 0;
        triggerHabitNudge(
          "You've reached your passive scroll target for this session. Take 3 deep breaths before returning."
        );
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated, triggerHabitNudge]);

  // 30-minute attention guard: continuous time in reels or chats triggers the
  // same mindful-pause nudge used by the feed, once per 30-minute block.
  const attentionSecondsRef = useRef(0);
  useEffect(() => {
    if (!isAuthenticated) return;
    attentionSecondsRef.current = 0;
    const interval = setInterval(() => {
      const ui = useUIStore.getState();
      const timer = useTimerStore.getState();
      const inAttentionSurface = ui.activeTab === 'reels' || ui.isMessagesOpen;
      if (!inAttentionSurface || timer.showNudgeModal) return;
      attentionSecondsRef.current += 5;
      if (attentionSecondsRef.current >= 1800) {
        attentionSecondsRef.current = 0;
        triggerHabitNudge(
          "You've spent 30 minutes in reels and chats. Step away from the screen, stretch, and take three slow breaths."
        );
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated, triggerHabitNudge]);

  if (!initialized || !introElapsed) {
    // Session restore + brand intro (dolphin animation)
    return <IntroSplash />;
  }

  if (!isAuthenticated) {
    return <AuthScreens />;
  }

  // Banned after three content violations: block the whole app.
  if (user?.is_banned) {
    return <SuspendedScreen />;
  }

  const sharedTarget = sharedPostId
    ? `post/${sharedPostId}`
    : sharedUsername || publicProfileUsername
      ? `u/${sharedUsername || publicProfileUsername}`
      : '';
  const isMobileWeb =
    !Capacitor.isNativePlatform() &&
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad/i.test(navigator.userAgent);
  const showOpenBanner = !bannerDismissed && !!sharedTarget && isMobileWeb;
  const openInAppHref = /Android/i.test(navigator.userAgent)
    ? `intent://${sharedTarget}#Intent;scheme=com.sanairo.app;package=com.sanairo.app;S.browser_fallback_url=${encodeURIComponent(typeof window !== 'undefined' ? window.location.href : '')};end`
    : `com.sanairo.app://${sharedTarget}`;

  return (
    <div className={`min-h-screen pb-24 lg:pb-0 lg:pl-[76px] xl:pl-[76px] font-body ${isDarkMode ? 'bg-[#0D0D0D] text-[#F5F5F5]' : 'bg-white text-black'}`}>
      {/* Wide screens get a persistent rail instead of the bottom bar */}
      <DesktopSidebar />

      {/* App Header — always on desktop, feed-only on phones */}
      <Header />

      {/* Reels: full-bleed vertical stream */}
      {activeTab === 'reels' && (
        <ReelsView onOpenComments={openComments} />
      )}

      {/* Main Content View Container. On wide screens the feed sits in the
          middle of the window with a right rail, the way desktop social apps do. */}
      {activeTab !== 'reels' && (
      <div className="mx-auto flex w-full justify-center gap-16 lg:px-6">
      <main
        className={`w-full max-w-md px-4 animate-fade-in lg:pt-6 lg:px-0 ${activeTab === 'feed' || activeTab === 'profile' ? 'lg:max-w-[470px]' : 'lg:max-w-[600px] xl:max-w-[630px]'}`}
        key={activeTab}
      >
        {/* ========================================================================= */}
        {/* TAB 1: FEED SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'feed' && (
          <FeedTab onOpenComments={openComments} />
        )}

        {/* ========================================================================= */}
        {/* TAB 2: DISCOVER (EXPLORE) SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'discover' && (
          <div className="py-2">
             <ExploreView />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: FOCUS SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'focus' && (
          <div className="space-y-6 py-4">
            <h2 className={`text-2xl font-bold font-display ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>Focus</h2>
            <TimerRing />
            <WeeklyHabitChart />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: PROFILE SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'profile' && <ProfileView />}
      </main>
        {/* Who you are, who to follow, Messages — the other half of a desktop feed */}
        <DesktopRightRail />
      </div>
      )}

      {/* Floating Bottom Tab Bar */}
      <NavigationTabBar />

      {/* Application Modals */}
      <PostComposerModal />
      <CommentModal
        isOpen={activeCommentPostId !== null}
        onClose={() => setActiveCommentPostId(null)}
        postId={activeCommentPostId}
      />
      {showOpenBanner && (
        <div className="fixed inset-x-0 top-0 z-[65] flex items-center gap-3 bg-[#111111] px-4 py-2.5 text-white shadow-lg">
          <img src={logoUrl} alt="" className="h-9 w-9 rounded-[10px]" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold leading-tight">Sanairo</p>
            <p className="truncate text-[11px] text-white/60">You're viewing this in your browser</p>
          </div>
          <a href={openInAppHref} className="ripple-host shrink-0 rounded-full bg-[#0095F6] px-4 py-2 text-sm font-bold text-white">
            Open app
          </a>
          <button type="button" onClick={() => setBannerDismissed(true)} aria-label="Dismiss" className="shrink-0 rounded-full p-1 text-white/70">
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
      <Toast />
      <NotificationsModal />
      <MessagesModal />
      <ContentWarningModal />
      <UnderReviewModal />
      <HabitNudgeModal />
      <OnboardingModal />
      {sharedUsername && (
        <PublicProfileModal username={sharedUsername} onClose={() => setSharedUsername(null)} />
      )}
      {publicProfileUsername && (
        <PublicProfileModal username={publicProfileUsername} onClose={() => setPublicProfileUsername(null)} />
      )}
      {storyAuthorId && authorStories.length > 0 && (
        <StoryViewer stories={authorStories} onClose={() => setStoryAuthorId(null)} />
      )}
    </div>
  );
};


