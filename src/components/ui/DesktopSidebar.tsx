import React from 'react';
import {
  Home,
  Search,
  PlusSquare,
  Film,
  Timer,
  LogOut,
  Sun,
  Moon,
  Heart,
  MessageCircle,
  User,
} from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';
import logoUrl from '../../assets/logo.png';

/**
 * Wide-screen navigation, Instagram-style: a narrow icon rail that reveals its
 * labels on hover. The previous version was a permanently expanded 248px
 * sidebar, which pushed the feed off-centre and ate a fifth of the window.
 *
 * Hovering widens the rail over the content (it is fixed), so the feed column
 * never moves.
 */
export const DesktopSidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    setComposerOpen,
    setNotificationsOpen,
    setMessagesOpen,
    isDarkMode,
    toggleDarkMode,
  } = useUIStore();
  const { user, signOut } = useAuthStore();

  const go = (tab: TabType) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const idle = isDarkMode ? 'text-[#B9B9B9] hover:text-[#F5F5F5]' : 'text-[#3C3C3C] hover:text-black';

  const item = (
    label: string,
    Icon: typeof Home,
    onClick: () => void,
    options?: { active?: boolean; boldOnActive?: boolean }
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={options?.active ? 'page' : undefined}
      title={label}
      className={`group/item flex w-full items-center rounded-lg px-3 py-2.5 text-[15px] transition-colors ${
        options?.active ? ink : idle
      } ${isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'}`}
    >
      <Icon
        className={`h-[26px] w-[26px] shrink-0 ${
          options?.active && options?.boldOnActive ? 'stroke-[2.6px]' : 'stroke-[1.8px]'
        }`}
      />
      <span className="ml-4 hidden whitespace-nowrap group-hover:inline">
        {options?.active && options?.boldOnActive ? <span className="font-bold">{label}</span> : label}
      </span>
    </button>
  );

  return (
    <aside
      className={`group fixed left-0 top-0 z-40 hidden h-screen w-[76px] flex-col border-r px-2 py-5 transition-[width] duration-200 hover:w-[248px] lg:flex ${
        isDarkMode ? 'border-white/10 bg-[#0D0D0D]' : 'border-gray-200 bg-white'
      }`}
    >
      <button
        type="button"
        onClick={() => go('feed')}
        aria-label="Sanairo home"
        className="mb-5 flex items-center rounded-lg px-2 py-2"
      >
        <img src={logoUrl} alt="" className="h-9 w-9 rounded-lg" />
        <span className={`ml-3 hidden text-2xl font-serif font-bold group-hover:inline ${ink}`}>Sanairo</span>
      </button>

      <nav className="flex flex-col gap-1">
        {item('Home', Home, () => go('feed'), { active: activeTab === 'feed', boldOnActive: true })}
        {item('Reels', Film, () => go('reels'), { active: activeTab === 'reels', boldOnActive: true })}
        {item(
          'Messages',
          MessageCircle,
          () => setMessagesOpen(true)
        )}
        {item('Search', Search, () => go('discover'), { active: activeTab === 'discover' })}
        {item('Notifications', Heart, () => setNotificationsOpen(true))}
        {item('Create', PlusSquare, () => setComposerOpen(true))}
        {item('Focus', Timer, () => go('focus'), { active: activeTab === 'focus' })}
        {item('Profile', User, () => go('profile'), { active: activeTab === 'profile' })}
      </nav>

      <div className="mt-auto flex flex-col gap-1">
        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDarkMode ? 'Light mode' : 'Dark mode'}
          className={`flex w-full items-center rounded-lg px-3 py-2.5 text-[15px] transition-colors ${idle} ${
            isDarkMode ? 'hover:bg-white/10' : 'hover:bg-gray-100'
          }`}
        >
          {isDarkMode ? <Sun className="h-[24px] w-[24px] stroke-[1.8px]" /> : <Moon className="h-[24px] w-[24px] stroke-[1.8px]" />}
          <span className="ml-4 hidden whitespace-nowrap group-hover:inline">
            {isDarkMode ? 'Light mode' : 'Dark mode'}
          </span>
        </button>

        <div className="flex items-center gap-2 rounded-lg px-2 py-2">
          <div className={`h-8 w-8 shrink-0 overflow-hidden rounded-full ${isDarkMode ? 'bg-[#1A1A1A]' : 'bg-gray-200'}`}>
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className={`flex h-full w-full items-center justify-center text-xs font-bold ${ink}`}>
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-xs font-semibold group-hover:block hidden ${ink}`}>{user?.username || 'Sanairo'}</p>
            <p className="hidden truncate text-[10px] text-[#9A9A9A] group-hover:block">{user?.display_name || 'Member'}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Log out"
            title="Log out"
            className={`hidden shrink-0 rounded-lg p-1.5 group-hover:block ${
              isDarkMode ? 'text-[#9A9A9A] hover:bg-white/10' : 'text-gray-500 hover:bg-gray-200'
            }`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
