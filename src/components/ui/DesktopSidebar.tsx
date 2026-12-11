import React from 'react';
import { Home, Search, PlusSquare, Film, Timer, LogOut, Sun, Moon, User } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { TabType } from '../../types';
import logoUrl from '../../assets/logo.png';

/**
 * Wide-screen navigation.
 *
 * The app was built phone-first: a single max-w-md column with a bottom tab
 * bar. On a desktop that reads as a stretched phone — the bar sits far from the
 * content and every screen is one narrow strip with empty space either side.
 *
 * At >=1024px this fixed sidebar replaces the bottom bar, and the content column
 * keeps its comfortable reading width but is anchored next to the navigation.
 */
export const DesktopSidebar: React.FC = () => {
  const { activeTab, setActiveTab, setComposerOpen, isDarkMode, toggleDarkMode } = useUIStore();
  const { user, signOut } = useAuthStore();

  const go = (tab: TabType) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  const item = (tab: TabType, label: string, Icon: typeof Home) => {
    const active = activeTab === tab;
    return (
      <button
        key={tab}
        type="button"
        onClick={() => go(tab)}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
          active
            ? isDarkMode
              ? 'bg-white/10 text-[#F5B700]'
              : 'bg-gray-100 text-black'
            : isDarkMode
              ? 'text-[#9A9A9A] hover:bg-white/5 hover:text-[#F5F5F5]'
              : 'text-gray-600 hover:bg-gray-50 hover:text-black'
        }`}
      >
        <Icon className={`h-[22px] w-[22px] ${active ? 'stroke-[2.2px]' : 'stroke-[1.7px]'}`} />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <aside
      className={`fixed left-0 top-0 z-40 hidden h-screen w-[248px] flex-col border-r px-3 py-5 lg:flex ${
        isDarkMode ? 'border-white/10 bg-[#0D0D0D]' : 'border-gray-200 bg-white'
      }`}
    >
      <div className="flex items-center gap-2 px-3 pb-6">
        <img src={logoUrl} alt="" className="h-8 w-8 rounded-lg" />
        <span className={`text-xl font-serif font-bold ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
          Sanairo
        </span>
      </div>

      <nav className="flex flex-col gap-1">
        {item('feed', 'Feed', Home)}
        {item('discover', 'Explore', Search)}

        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className={`mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition-colors ${
            isDarkMode
              ? 'bg-[#F5B700] text-[#0D0D0D] hover:brightness-110'
              : 'bg-black text-white hover:opacity-90'
          }`}
        >
          <PlusSquare className="h-[22px] w-[22px] stroke-[1.9px]" />
          Create
        </button>

        {item('reels', 'Reels', Film)}
        {item('focus', 'Focus', Timer)}
        {item('profile', 'Profile', User)}
      </nav>

      <div className="mt-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={toggleDarkMode}
          className={`flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
            isDarkMode ? 'text-[#9A9A9A] hover:bg-white/5' : 'text-gray-500 hover:bg-gray-50'
          }`}
        >
          {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {isDarkMode ? 'Light mode' : 'Dark mode'}
        </button>

        <div
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${
            isDarkMode ? 'bg-white/5' : 'bg-gray-50'
          }`}
        >
          <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full">
            {user?.avatar_url ? (
              <img src={user.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <div
                className={`flex h-full w-full items-center justify-center text-xs font-bold ${
                  isDarkMode ? 'bg-[#1A1A1A] text-[#F5F5F5]' : 'bg-gray-200 text-black'
                }`}
              >
                {(user?.username || 'S').slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className={`truncate text-xs font-semibold ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
              {user?.username || 'Sanairo'}
            </p>
            <p className="truncate text-[10px] text-[#9A9A9A]">{user?.display_name || 'Member'}</p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            aria-label="Log out"
            className={`shrink-0 rounded-lg p-1.5 ${isDarkMode ? 'text-[#9A9A9A] hover:bg-white/10' : 'text-gray-500 hover:bg-gray-200'}`}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
