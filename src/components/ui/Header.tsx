import React from 'react';
import { Heart, MessageCircle } from 'lucide-react';
import { useNotifications } from '../../hooks/useSupabase';
import { useUnreadMessageCount } from '../../hooks/useMessages';
import { useUIStore } from '../../stores/useUIStore';
import logoUrl from '../../assets/logo.png';

export const Header: React.FC = () => {
  const { setNotificationsOpen, setMessagesOpen, isDarkMode, activeTab } = useUIStore();

  const titles: Record<string, string> = {
    feed: 'Feed',
    discover: 'Explore',
    reels: 'Reels',
    focus: 'Focus',
    profile: 'Profile',
  };
  const title = titles[activeTab] || 'Sanairo';
  const { data: notifications = [] } = useNotifications();
  const unreadMessages = useUnreadMessageCount();

  // Real unread count — no placeholder numbers
  const unreadNotifications = notifications.filter((n) => !(n as { read?: boolean | null }).read).length;

  return (
    <header
      className={`sticky top-0 z-30 px-4 py-3 border-b lg:hidden ${activeTab === 'feed' ? '' : 'hidden'} ${
        isDarkMode ? 'bg-[#0D0D0D] border-white/10' : 'bg-white border-gray-200'
      }`}
    >
      <div className="max-w-md lg:max-w-[640px] mx-auto flex items-center justify-between">
        {/* Wide screens have the brand in the sidebar; the header carries the
            current section name instead, so nothing is said twice. */}
        <h2 className={`hidden lg:block text-xl font-semibold ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
          {title}
        </h2>

        {/* Placeholder for left space to keep logo centered perfectly */}
        <div className="w-16 lg:hidden"></div>

        {/* Brand Logo — mark + wordmark */}
        <div className="flex-1 flex justify-center items-center gap-2 lg:hidden">
          <img src={logoUrl} alt="" className="h-7 w-7 rounded-lg" />
          <h1 className={`text-2xl font-serif font-bold tracking-tight ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}>
            Sanairo
          </h1>
        </div>

        {/* Top Right Actions */}
        <div className="flex items-center gap-5 w-16 justify-end">
          {/* Notifications */}
          <button
            onClick={() => setNotificationsOpen(true)}
            className={`relative transition-opacity hover:opacity-70 ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}
            aria-label="Notifications"
          >
            <Heart className="w-[26px] h-[26px] stroke-[1.5]" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1.5 bg-[#FF3040] text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full border-[1.5px] border-[#0D0D0D]">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          {/* Direct messages */}
          <button
            onClick={() => setMessagesOpen(true)}
            className={`relative transition-opacity hover:opacity-70 ${isDarkMode ? 'text-[#F5F5F5]' : 'text-black'}`}
            aria-label="Messages"
          >
            <MessageCircle className="w-[26px] h-[26px] stroke-[1.5]" />
            {unreadMessages > 0 && (
              <span className={`absolute -top-1 -right-1.5 bg-[#F5B700] text-black text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full border-[1.5px] ${isDarkMode ? 'border-[#0D0D0D]' : 'border-white'}`}>
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
