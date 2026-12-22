import React from 'react';
import { Home, Search, Plus, Film } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';

export const NavigationTabBar: React.FC = () => {
  const { activeTab, setActiveTab, setComposerOpen, isDarkMode } = useUIStore();
  const { user } = useAuthStore();

  const inactiveClass = isDarkMode ? 'text-[#7C869A]' : 'text-slate-500';
  const activeClass = isDarkMode ? 'text-[#4DAFFF]' : 'text-[#0077D4]';
  const activeBg = isDarkMode ? 'bg-[#0095F6]/12' : 'bg-[#0095F6]/10';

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
        className={`tab-press ripple-host relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] px-1 py-2 ${
          isActive ? `${activeClass} ${activeBg}` : inactiveClass
        }`}
      >
        {icon}
        <span className={`text-[10px] font-semibold leading-none ${isActive ? activeClass : inactiveClass}`}>
          {label}
        </span>
        <span
          className={`absolute bottom-1 h-1 w-1 rounded-full bg-current transition-opacity duration-200 ${
            isActive ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.7rem,env(safe-area-inset-bottom))] pt-1 safe-bottom lg:hidden"
    >
      <div
        className={`mx-auto flex max-w-[420px] items-center justify-between gap-0.5 rounded-[26px] border p-1.5 shadow-[0_20px_55px_-14px_rgba(0,0,0,0.85)] backdrop-blur-2xl ${
          isDarkMode
            ? 'border-white/[0.09] bg-[#0D1017]/90'
            : 'border-black/[0.07] bg-white/90'
        }`}
      >
        {tabButton(
          'feed',
          'Feed',
          <Home className={`h-[23px] w-[23px] ${activeTab === 'feed' ? 'stroke-[2.4px]' : 'stroke-[1.7px]'}`} />,
        )}

        {tabButton(
          'discover',
          'Explore',
          <Search className={`h-[23px] w-[23px] ${activeTab === 'discover' ? 'stroke-[2.4px]' : 'stroke-[1.7px]'}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('create')}
          aria-label="Create Post"
          className="tab-press ripple-host flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 py-1.5"
        >
          <span className="brand-gradient flex h-9 w-9 items-center justify-center rounded-[14px] text-white shadow-[0_10px_24px_-8px_rgba(0,149,246,0.95)] ring-1 ring-white/20 transition-transform active:scale-90">
            <Plus className="h-[21px] w-[21px] stroke-[2.6px]" />
          </span>
          <span className={`text-[10px] font-semibold leading-none ${inactiveClass}`}>Create</span>
        </button>

        {tabButton(
          'reels',
          'Reels',
          <Film className={`h-[23px] w-[23px] ${activeTab === 'reels' ? 'stroke-[2.4px]' : 'stroke-[1.7px]'}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('profile')}
          aria-label="Profile"
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`tab-press ripple-host relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] px-1 py-2 ${
            activeTab === 'profile' ? `${activeClass} ${activeBg}` : inactiveClass
          }`}
        >
          <div
            className={`h-[26px] w-[26px] overflow-hidden rounded-full border-2 ${
              activeTab === 'profile' ? 'border-[#0095F6] shadow-[0_0_14px_rgba(0,149,246,0.5)]' : 'border-white/20'
            }`}
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              // Initial instead of a stock photo: a stranger's face in your own
              // tab bar reads as a bug.
              <div
                className={`flex h-full w-full items-center justify-center text-[12px] font-bold ${
                  isDarkMode ? 'bg-[#1A2130] text-[#EAF2FF]' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <span className={`text-[10px] font-semibold leading-none ${activeTab === 'profile' ? activeClass : inactiveClass}`}>
            Profile
          </span>
          <span
            className={`absolute bottom-1 h-1 w-1 rounded-full bg-current transition-opacity duration-200 ${
              activeTab === 'profile' ? 'opacity-100' : 'opacity-0'
            }`}
          />
        </button>
      </div>
    </nav>
  );
};
