import React, { useEffect, useRef, useState } from 'react';
import { Header } from './components/ui/Header';
import { NavigationTabBar } from './components/ui/NavigationTabBar';
import { GrowthCirclesRow } from './components/feed/GrowthCirclesRow';
import { PostCard } from './components/feed/PostCard';
import { SoftSectionBreakCard } from './components/feed/SoftSectionBreakCard';
import { CommentModal } from './components/feed/CommentModal';
import { TimerRing } from './components/focus/TimerRing';
import { BrainGamesCarousel } from './components/focus/BrainGamesCarousel';
import { WeeklyHabitChart } from './components/focus/WeeklyHabitChart';
import { HabitNudgeModal } from './components/focus/HabitNudgeModal';
import { ExploreView } from './components/explore/ExploreView';
import { PostComposerModal } from './components/create/PostComposerModal';
import { ProfileView } from './components/profile/ProfileView';
import { NotificationsModal } from './components/notifications/NotificationsModal';
import logoUrl from './assets/logo.svg';
import { OnboardingModal } from './components/onboarding/OnboardingModal';
import { TagChip } from './components/ui/TagChip';
import { contentTags } from './constants/theme';

import { useAuthStore } from './stores/useAuthStore';
import { AuthScreens } from './components/auth/AuthScreens';

import { useUIStore } from './stores/useUIStore';
import { useTimerStore } from './stores/useTimerStore';
import { useFeedStore } from './stores/useFeedStore';
import { useDiscoverStore } from './stores/useDiscoverStore';
import { Sparkles, Compass, Flame, Users, Calendar, BookOpen } from 'lucide-react';
import { useFeedPosts } from './hooks/useSupabase';

export const App: React.FC = () => {
  const { user, isAuthenticated, initialized, init } = useAuthStore();
  const { activeTab, isDarkMode, setOnboardingOpen } = useUIStore();
  const { activeTagFilter, setTagFilter, showSoftBreakCard } = useFeedStore();
  const { activeSubTab, setActiveSubTab } = useDiscoverStore();
  const { data: posts = [], isLoading: isLoadingPosts } = useFeedPosts();

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);

  // Restore Supabase session on first load (before deciding auth vs app view)
  useEffect(() => {
    init();
  }, [init]);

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

  if (!initialized) {
    // Session restore in progress — keep the shell background, avoid auth flash
    return (
      <div className={`min-h-screen flex items-center justify-center ${isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white'}`}>
        <img src={logoUrl} alt="Sanairo" className="w-16 h-16 animate-pulse" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthScreens />;
  }

  // Filter posts by content tag if selected
  const filteredPosts = activeTagFilter
    ? posts.filter((p) => p.content_tags?.includes(activeTagFilter))
    : posts;

  return (
    <div className={`min-h-screen pb-24 font-body ${isDarkMode ? 'bg-[#0D0D0D] text-[#F5F5F5]' : 'bg-white text-black'}`}>
      {/* App Header */}
      {activeTab === 'feed' && <Header />}

      {/* Main Content View Container */}
      <main className="max-w-md mx-auto px-4">
        {/* ========================================================================= */}
        {/* TAB 1: FEED SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'feed' && (
          <div className="space-y-4">
            {/* Story-style Avatars Row: Growth Circles */}
            <GrowthCirclesRow />



            {/* Feed Posts */}
            <div className="space-y-4">
              {isLoadingPosts && posts.length === 0 && (
                <div className="space-y-4">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-80 rounded-lg bg-gray-100 dark:bg-white/5 animate-pulse" />
                  ))}
                </div>
              )}
              {!isLoadingPosts && posts.length === 0 && (
                <div className="py-16 text-center text-gray-400 text-sm">
                  Your feed is quiet. Follow people or share your first post to get started.
                </div>
              )}
              {filteredPosts.map((post, idx) => (
                <React.Fragment key={post.id}>
                  <PostCard post={post} onOpenComments={(id) => setActiveCommentPostId(id)} />

                  {/* Inject Soft Section Break Card after 1st post if triggered */}
                  {idx === 0 && showSoftBreakCard && <SoftSectionBreakCard />}
                </React.Fragment>
              ))}
            </div>
          </div>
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
            <BrainGamesCarousel />
            <WeeklyHabitChart />
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: PROFILE SURFACE */}
        {/* ========================================================================= */}
        {activeTab === 'profile' && <ProfileView />}
      </main>

      {/* Floating Bottom Tab Bar */}
      <NavigationTabBar />

      {/* Application Modals */}
      <PostComposerModal />
      <CommentModal
        isOpen={activeCommentPostId !== null}
        onClose={() => setActiveCommentPostId(null)}
        postId={activeCommentPostId}
      />
      <NotificationsModal />
      <HabitNudgeModal />
      <OnboardingModal />
    </div>
  );
};
