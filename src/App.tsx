import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/ui/Header';
import { NavigationTabBar } from './components/ui/NavigationTabBar';
import { DesktopSidebar } from './components/ui/DesktopSidebar';
import { StoryRow } from './components/stories/StoryRow';
import { PostCard } from './components/feed/PostCard';
import { SoftSectionBreakCard } from './components/feed/SoftSectionBreakCard';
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
import { useFeedPosts } from './hooks/useSupabase';

/**
 * Feed tab. Mounted only when the user is authenticated, so the feed query
 * never runs (and caches an empty result) before the session is restored.
 */
const FeedTab: React.FC<{ onOpenComments: (id: string) => void }> = ({ onOpenComments }) => {
  const { activeTagFilter, showSoftBreakCard } = useFeedStore();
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
        {filteredPosts.map((post, idx) => (
          <React.Fragment key={post.id}>
            <PostCard post={post} onOpenComments={onOpenComments} />

            {/* Inject Soft Section Break Card after 1st post if triggered */}
            {idx === 0 && showSoftBreakCard && <SoftSectionBreakCard />}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const { user, isAuthenticated, initialized, init } = useAuthStore();
  const { activeTab, isDarkMode, setOnboardingOpen, setActiveTab, setSharedPostId } = useUIStore();
  const { activeSubTab, setActiveSubTab } = useDiscoverStore();

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);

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

  // Shared links: `?post=<id>` opens the feed focused on that post. Reading it
  // here (not in the feed) means it survives the login screen for a new visitor.
  useEffect(() => {
    const postId = new URLSearchParams(window.location.search).get('post');
    if (!postId) return;
    setSharedPostId(postId);
    setActiveTab('feed');
  }, [setSharedPostId, setActiveTab]);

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

  return (
    <div className={`min-h-screen pb-24 lg:pb-0 lg:pl-[248px] font-body ${isDarkMode ? 'bg-[#0D0D0D] text-[#F5F5F5]' : 'bg-white text-black'}`}>
      {/* Wide screens get a persistent sidebar instead of the bottom bar */}
      <DesktopSidebar />

      {/* App Header */}
      {activeTab === 'feed' && <Header />}

      {/* Reels: full-bleed vertical stream */}
      {activeTab === 'reels' && (
        <ReelsView onOpenComments={openComments} />
      )}

      {/* Main Content View Container */}
      {activeTab !== 'reels' && (
      <main className="mx-auto max-w-md px-4 animate-fade-in lg:max-w-[640px] lg:px-6" key={activeTab}>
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
            <h2 className="text-2xl font-bold text-black font-display">Focus</h2>
            <TimerRing />
            <WeeklyHabitChart />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: PROFILE SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'profile' && <ProfileView />}
      </main>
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
      <Toast />
      <NotificationsModal />
      <MessagesModal />
      <ContentWarningModal />
      <UnderReviewModal />
      <HabitNudgeModal />
      <OnboardingModal />
    </div>
  );
};


