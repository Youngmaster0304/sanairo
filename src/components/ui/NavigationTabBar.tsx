import React from 'react';
import { Home, Search, PlusSquare, Film } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';

export const NavigationTabBar: React.FC = () => {
  const { activeTab, setActiveTab, setComposerOpen, isDarkMode } = useUIStore();
  const { user } = useAuthStore();

  const inactiveClass = isDarkMode
    ? 'text-[#9A9A9A]'
    : 'text-gray-500';
  const activeClass = 'text-[#0095F6]';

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
        className={`tab-press flex flex-col items-center justify-center p-2 ${
          isActive ? activeClass : inactiveClass
        }`}
      >
        {icon}
        <span
          className={`mt-[3px] h-1 w-1 rounded-full transition-opacity duration-200 ${
            isActive ? 'bg-current opacity-100' : 'opacity-0'
          }`}
        />
      </button>
    );
  };

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-40 px-4 pt-2 safe-bottom lg:hidden ${
        isDarkMode ? 'bg-[#0D0D0D] border-t border-white/10' : 'bg-white border-t border-gray-200'
      }`}
    >
      <div className="max-w-md mx-auto flex items-center justify-between">
        {tabButton(
          'feed',
          'Feed',
          <Home className={`w-[26px] h-[26px] ${activeTab === 'feed' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />,
        )}

        {tabButton(
          'discover',
          'Explore',
          <Search className={`w-[26px] h-[26px] ${activeTab === 'discover' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('create')}
          aria-label="Create Post"
          className={`tab-press flex flex-col items-center justify-center p-2 ${inactiveClass}`}
        >
          <PlusSquare className="w-[26px] h-[26px] stroke-[1.5px]" />
          <span className="mt-[3px] h-1 w-1" />
        </button>

        {tabButton(
          'reels',
          'Reels',
          <Film className={`w-[26px] h-[26px] ${activeTab === 'reels' ? 'stroke-[2.5px]' : 'stroke-[1.5px]'}`} />,
        )}

        <button
          type="button"
          onClick={() => handleTabClick('profile')}
          aria-label="Profile"
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className="tab-press flex flex-col items-center justify-center p-2"
        >
          <div
            className={`w-[28px] h-[28px] rounded-full overflow-hidden border-2 ${
              activeTab === 'profile'
                ? isDarkMode
                  ? 'border-[#0095F6]'
                  : 'border-[#0095F6]'
                : 'border-transparent'
            }`}
          >
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="w-full h-full object-cover" />
            ) : (
              // Initial instead of a stock photo: a stranger's face in your own
              // tab bar reads as a bug.
              <div
                className={`w-full h-full flex items-center justify-center text-[13px] font-bold ${
                  isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5]' : 'bg-gray-200 text-black'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <span
            className={`mt-[3px] h-1 w-1 rounded-full transition-opacity duration-200 ${
              activeTab === 'profile' ? `bg-current opacity-100 ${activeClass}` : 'opacity-0'
            }`}
          />
        </button>
      </div>
    </nav>
  );
};
