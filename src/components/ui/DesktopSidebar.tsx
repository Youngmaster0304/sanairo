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
 * labels on hover. Hovering widens the rail over the content (it is fixed), so
 * the feed column never moves.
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

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-slate-900';
  const idle = isDarkMode ? 'text-[#A8B1C2] hover:text-white' : 'text-slate-600 hover:text-slate-900';
  const activePill = isDarkMode
    ? 'bg-[#0095F6]/12 text-white'
    : 'bg-[#0095F6]/10 text-[#0B5CAD]';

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
      className={`group/item flex w-full items-center rounded-[14px] px-3 py-2.5 text-[15px] transition-all ${
        options?.active ? activePill : idle
      } ${options?.active ? '' : isDarkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-100'}`}
    >
      <Icon
        className={`h-[24px] w-[24px] shrink-0 transition-colors ${
          options?.active ? 'text-[#4DAFFF]' : ''
        } ${options?.active && options?.boldOnActive ? 'stroke-[2.3px]' : 'stroke-[1.8px]'}`}
      />
      <span className="ml-4 hidden whitespace-nowrap group-hover:inline">
        {options?.active && options?.boldOnActive ? <span className="font-bold">{label}</span> : label}
      </span>
    </button>
  );

  return (
    <aside
      className={`group fixed left-0 top-0 z-40 hidden h-screen w-[76px] flex-col border-r px-2 py-5 backdrop-blur-xl transition-[width] duration-200 hover:w-[248px] lg:flex ${
        isDarkMode
          ? 'border-white/[0.06] bg-[#090B10]/90'
          : 'border-black/[0.06] bg-white/90'
      }`}
    >
      <button
        type="button"
        onClick={() => go('feed')}
        aria-label="Sanairo home"
        className="mb-6 flex items-center rounded-[14px] px-2 py-2 transition-colors hover:bg-white/[0.04]"
      >
        <div className="relative shrink-0">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-[11px] bg-[#0095F6]/40 blur-md"
          />
          <img src={logoUrl} alt="" className="relative h-9 w-9 rounded-[11px] object-cover ring-1 ring-white/15" />
        </div>
        <span className={`ml-3 hidden font-serif text-2xl font-bold italic group-hover:inline ${ink}`}>Sanairo</span>
      </button>

      <nav className="flex flex-col gap-1.5">
        {item('Home', Home, () => go('feed'), { active: activeTab === 'feed', boldOnActive: true })}
        {item('Reels', Film, () => go('reels'), { active: activeTab === 'reels', boldOnActive: true })}
        {item('Messages', MessageCircle, () => setMessagesOpen(true))}
        {item('Search', Search, () => go('discover'), { active: activeTab === 'discover' })}
        {item('Notifications', Heart, () => setNotificationsOpen(true))}
        {item('Create', PlusSquare, () => setComposerOpen(true))}
        {item('Focus', Timer, () => go('focus'), { active: activeTab === 'focus' })}
        {item('Profile', User, () => go('profile'), { active: activeTab === 'profile' })}
      </nav>

      <div className="mt-auto flex flex-col gap-1.5">
        <button
          type="button"
          onClick={toggleDarkMode}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDarkMode ? 'Light mode' : 'Dark mode'}
          className={`flex w-full items-center rounded-[14px] px-3 py-2.5 text-[15px] transition-colors ${idle} ${
            isDarkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-100'
          }`}
        >
          {isDarkMode ? <Sun className="h-[22px] w-[22px] stroke-[1.8px]" /> : <Moon className="h-[22px] w-[22px] stroke-[1.8px]" />}
          <span className="ml-4 hidden whitespace-nowrap group-hover:inline">
            {isDarkMode ? 'Light mode' : 'Dark mode'}
          </span>
        </button>

        <div className={`flex items-center gap-2 rounded-[14px] px-2 py-2 ${isDarkMode ? 'bg-white/[0.03]' : 'bg-slate-50'}`}>
          <div className={`h-8 w-8 shrink-0 overflow-hidden rounded-full ring-2 ring-[#0095F6]/40 ${isDarkMode ? 'bg-[#1A2130]' : 'bg-slate-200'}`}>
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className={`flex h-full w-full items-center justify-center text-xs font-bold ${ink}`}>
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`hidden truncate text-xs font-semibold group-hover:block ${ink}`}>{user?.username || 'Sanairo'}</p>
            <p className="hidden truncate text-[10px] text-[#8D97AA] group-hover:block">{user?.display_name || 'Member'}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Log out"
            title="Log out"
            className={`hidden shrink-0 rounded-lg p-1.5 group-hover:block ${
              isDarkMode ? 'text-[#8D97AA] hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-200'
            }`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
