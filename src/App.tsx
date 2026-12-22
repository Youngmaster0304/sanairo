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
import { isOnboardingDismissed } from './lib/interests';
import { TagChip } from './components/ui/TagChip';
import { contentTags } from './constants/theme';

import { useAuthStore } from './stores/useAuthStore';
import { AuthScreens, ResetPasswordScreen } from './components/auth/AuthScreens';
import { IntroSplash } from './components/intro/IntroSplash';

import { useUIStore } from './stores/useUIStore';
import { useTimerStore } from './stores/useTimerStore';
import { useFeedStore } from './stores/useFeedStore';
import { ArrowRight, Check, Compass, Plus, Sparkles, Timer, Users } from 'lucide-react';
import { useFeedPosts, useStories } from './hooks/useSupabase';
import { StoryViewer } from './components/stories/StoryViewer';
import { EmptyState } from './components/ui/EmptyState';

/**
 * Feed tab. Mounted only when the user is authenticated, so the feed query
 * never runs (and caches an empty result) before the session is restored.
 */
const FeedTab: React.FC<{ onOpenComments: (id: string) => void }> = ({ onOpenComments }) => {
  const { activeTagFilter, setTagFilter } = useFeedStore();
  const { data: posts = [], isLoading: isLoadingPosts } = useFeedPosts();
  const sharedPostId = useUIStore((s) => s.sharedPostId);
  const setSharedPostId = useUIStore((s) => s.setSharedPostId);
  const showToast = useUIStore((s) => s.showToast);
  const isDarkMode = useUIStore((s) => s.isDarkMode);
  const setActiveTab = useUIStore((s) => s.setActiveTab);
  const setComposerOpen = useUIStore((s) => s.setComposerOpen);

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
    <div className="space-y-4 lg:space-y-5">
      {/* Stories: 24h rings above the feed */}
      <StoryRow />

      {/* Feed Posts */}
      <div className="space-y-4 lg:space-y-5">
        {isLoadingPosts && posts.length === 0 && <FeedSkeleton count={2} />}

        {!isLoadingPosts && posts.length === 0 && (
          <div className="px-4">
            <EmptyState
              icon={<Sparkles className="h-7 w-7" />}
              eyebrow="Your feed"
              title="A calmer feed starts here"
              description="Follow a few people or share your first post. Sanairo only shows what you choose — no endless algorithmic noise."
              hints={[
                { icon: <Users className="h-3.5 w-3.5" />, label: 'People you follow' },
                { icon: <Sparkles className="h-3.5 w-3.5" />, label: 'Topics you pick' },
                { icon: <Timer className="h-3.5 w-3.5" />, label: 'Focus tools' },
              ]}
              primaryAction={{
                label: 'Explore communities',
                icon: <Compass className="h-4 w-4" />,
                onClick: () => setActiveTab('discover'),
              }}
              secondaryAction={{
                label: 'Share your first post',
                icon: <Plus className="h-4 w-4" />,
                onClick: () => setComposerOpen(true),
              }}
            />
          </div>
        )}

        {!isLoadingPosts && posts.length > 0 && filteredPosts.length === 0 && activeTagFilter && (
          <div className="px-4">
            <EmptyState
              compact
              icon={<Sparkles className="h-6 w-6" />}
              eyebrow="Filter"
              title={`No ${activeTagFilter} posts yet`}
              description="Nothing in your feed carries this topic right now. Clear the filter to see everything."
              primaryAction={{ label: 'Show all posts', onClick: () => setTagFilter(null) }}
            />
          </div>
        )}

        {filteredPosts.map((post) => (
          <PostCard key={post.id} post={post} onOpenComments={onOpenComments} />
        ))}

        {!isLoadingPosts && filteredPosts.length > 0 && (
          <div className="flex flex-col items-center gap-1.5 px-6 pb-4 pt-5 text-center">
            <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-full border border-[#0095F6]/30 bg-[#0095F6]/10 text-[#4DAFFF]">
              <Check className="h-5 w-5" strokeWidth={2.4} />
            </div>
            <p className={`font-display text-sm font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
              You're all caught up
            </p>
            <p className={`max-w-[260px] text-xs leading-relaxed ${isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500'}`}>
              That's the end of your feed for now. Take a breath, or turn the next few minutes into focus time.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('focus')}
              className={`ripple-host mt-2 inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                isDarkMode
                  ? 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.08]'
                  : 'border-black/[0.08] bg-white text-slate-800 hover:bg-slate-50'
              }`}
            >
              Start a focus session
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const { user, isAuthenticated, initialized, isPasswordRecovery, init } = useAuthStore();
  const { activeTab, isDarkMode, setOnboardingOpen, setActiveTab, sharedPostId, setSharedPostId, publicProfileUsername, setPublicProfileUsername, storyAuthorId, setStoryAuthorId } = useUIStore();
  const { data: allStories = [] } = useStories();
  const authorStories = storyAuthorId ? allStories.filter((s) => s.author_id === storyAuthorId) : [];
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
  // Skipping or closing the sheet records a per-user device flag so we never
  // nag; choices stay editable later in Edit profile.
  useEffect(() => {
    if (
      initialized &&
      isAuthenticated &&
      !isPasswordRecovery &&
      user &&
      (!user.interests || user.interests.length === 0) &&
      !isOnboardingDismissed(user.id)
    ) {
      setOnboardingOpen(true);
    }
  }, [initialized, isAuthenticated, isPasswordRecovery, user, setOnboardingOpen]);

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

  // Landing from a password-reset email: set the new password before any app UI.
  if (isPasswordRecovery) {
    return <ResetPasswordScreen />;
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
    <div className={`relative isolate min-h-screen overflow-x-clip pb-28 font-body lg:pb-0 lg:pl-[76px] xl:pl-[76px] ${isDarkMode ? 'bg-[#080A0F] text-[#F5F5F5]' : 'bg-[#F5F7FB] text-slate-900'}`}>
      {/* Ambient brand light behind every surface */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 -z-10 ${isDarkMode ? 'app-aurora' : 'app-aurora-light'}`}
      />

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
        className={`w-full max-w-md min-w-0 animate-fade-in lg:px-0 lg:pt-6 ${activeTab === 'feed' || activeTab === 'profile' ? 'lg:max-w-[470px]' : 'lg:max-w-[600px] xl:max-w-[630px]'}`}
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
          <div className="py-1">
             <ExploreView />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: FOCUS SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'focus' && (
          <div className="space-y-6 px-4 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#4DAFFF]">Deep work</p>
              <h2 className={`mt-1 font-display text-[30px] font-bold leading-none ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Focus</h2>
              <p className={`mt-2 text-[13px] ${isDarkMode ? 'text-[#8D97AA]' : 'text-slate-500'}`}>
                One timer. One task. Everything else can wait.
              </p>
            </div>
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


