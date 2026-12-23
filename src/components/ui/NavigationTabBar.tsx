import React from 'react';
import { Home, Search, Plus, Film } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';

/**
 * Bottom navigation on phones: a flat, full-width bar with five destinations
 * (Home, Explore, Create, Reels, Profile) and a solid #0095F6 accent.
 */
export const NavigationTabBar: React.FC = () => {
  const { activeTab, setActiveTab, setComposerOpen, isDarkMode } = useUIStore();
  const { user } = useAuthStore();

  const inactiveClass = isDarkMode ? 'text-[#8E8E8E]' : 'text-[#737373]';
  const activeClass = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';

  const handleTabClick = (tab: TabType) => {
    // Story viewers and sheets cover the bar visually; a tap that reaches a
    // tab button while one is open should dismiss the topmost overlay.
    const stack = useUIStore.getState().overlayStack;
    if (tab === activeTab && stack.length > 0) {
      stack[stack.length - 1].close();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (tab === 'create') {
      setComposerOpen(true);
      return;
    }

    // Tapping the tab you are already on jumps back to the top — the expected
    // "go home" gesture on feed-style apps.
    if (tab === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setActiveTab(tab);
  };

  const tabButton = (
    tab: TabType,
    label: string,
    icon: React.ReactNode,
  ) => {
    const isActive = activeTab === tab;
    return (
      <button
        type="button"
        onClick={() => handleTabClick(tab)}
        aria-label={label}
        aria-current={isActive ? 'page' : undefined}
        className={`tab-press ripple-host relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5 ${isActive ? activeClass : inactiveClass}`}
      >
        {icon}
        <span className="text-[10px] font-medium leading-none">{label}</span>
      </button>
    );
  };

  const iconStroke = (active: boolean) => (active ? 'stroke-[2.2px]' : 'stroke-[1.7px]');

  return (
    <nav
      aria-label="Primary"
      className={`fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] safe-bottom lg:hidden ${
        isDarkMode ? 'border-white/[0.1] bg-[#0A0A0B]' : 'border-black/[0.1] bg-white'
      }`}
    >
      <div className="mx-auto flex max-w-[640px] items-center justify-around px-1 pt-1.5">
        {tabButton(
          'feed',
          'Home',
          <Home className={`h-[24px] w-[24px] ${iconStroke(activeTab === 'feed')}`} />,
        )}

        {tabButton(
          'discover',
          'Explore',
          <Search className={`h-[24px] w-[24px] ${iconStroke(activeTab === 'discover')}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('create')}
          aria-label="Create Post"
          className="tab-press ripple-host flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5"
        >
          <span className="flex h-[24px] w-[24px] items-center justify-center rounded-lg bg-[#0095F6] text-white">
            <Plus className="h-[18px] w-[18px] stroke-[2.6px]" />
          </span>
          <span className={`text-[10px] font-medium leading-none ${inactiveClass}`}>Create</span>
        </button>

        {tabButton(
          'reels',
          'Reels',
          <Film className={`h-[24px] w-[24px] ${iconStroke(activeTab === 'reels')}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('profile')}
          aria-label="Profile"
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`tab-press ripple-host relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-1.5 ${
            activeTab === 'profile' ? activeClass : inactiveClass
          }`}
        >
          <span
            className={`h-[25px] w-[25px] overflow-hidden rounded-full ${
              activeTab === 'profile'
                ? 'ring-2 ring-[#0095F6]'
                : isDarkMode
                  ? 'ring-1 ring-white/25'
                  : 'ring-1 ring-black/15'
            }`}
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              // Initial instead of a stock photo: a stranger's face in your own
              // tab bar reads as a bug.
              <span
                className={`flex h-full w-full items-center justify-center text-[11px] font-bold ${
                  isDarkMode ? 'bg-[#262626] text-[#F5F5F5]' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
          </span>
          <span className="text-[10px] font-medium leading-none">Profile</span>
        </button>
      </div>
    </nav>
  );
};
