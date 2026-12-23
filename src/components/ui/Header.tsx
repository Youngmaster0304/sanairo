import React from 'react';
import { Heart, MessageCircle } from 'lucide-react';
import { useNotifications } from '../../hooks/useSupabase';
import { useUnreadMessageCount } from '../../hooks/useMessages';
import { useUIStore } from '../../stores/useUIStore';
import logoUrl from '../../assets/logo.png';

export const Header: React.FC = () => {
  const { setNotificationsOpen, setMessagesOpen, isDarkMode, activeTab } = useUIStore();

  const titles: Record<string, string> = {
    feed: 'Home',
    discover: 'Explore',
    reels: 'Reels',
    profile: 'Profile',
  };
  const title = titles[activeTab] || 'Sanairo';
  const { data: notifications = [] } = useNotifications();
  const unreadMessages = useUnreadMessageCount();

  // Real unread count — no placeholder numbers
  const unreadNotifications = notifications.filter((n) => !(n as { read?: boolean | null }).read).length;

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-[#111111]';
  const soft = isDarkMode ? 'text-[#A8A8A8]' : 'text-slate-500';
  const badgeRing = isDarkMode ? 'ring-[#0A0A0B]' : 'ring-white';

  return (
    <header
      className={`sticky top-0 z-30 border-b px-4 pb-2.5 pt-2.5 lg:hidden ${
        activeTab === 'feed' ? '' : 'hidden'
      } ${
        isDarkMode
          ? 'border-white/[0.08] bg-[#0A0A0B]'
          : 'border-black/[0.08] bg-white'
      }`}
    >
      <div className="mx-auto flex max-w-md items-center justify-between lg:max-w-[640px]">
        {/* Wide screens have the brand in the sidebar; the header carries the
            current section name instead, so nothing is said twice. */}
        <h2 className={`hidden text-xl font-bold lg:block ${ink}`}>
          {title}
        </h2>

        {/* Spacer balances the two action buttons so the wordmark stays centred */}
        <div className="w-[88px] lg:hidden" />

        {/* Brand wordmark */}
        <div className="flex flex-1 items-center justify-center gap-2 lg:hidden">
          <img
            src={logoUrl}
            alt=""
            className={`h-8 w-8 rounded-lg object-cover ring-1 ${
              isDarkMode ? 'ring-white/10' : 'ring-black/10'
            }`}
          />
          <h1 className={`font-serif text-[27px] font-bold italic leading-none tracking-tight ${ink}`}>
            Sanairo
          </h1>
        </div>

        {/* Top Right Actions */}
        <div className="flex w-[88px] items-center justify-end gap-1">
          <button
            onClick={() => setNotificationsOpen(true)}
            className={`ripple-host relative flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${
              isDarkMode ? 'text-[#F5F5F5] hover:bg-white/[0.08]' : 'text-[#111111] hover:bg-black/[0.05]'
            }`}
            aria-label="Notifications"
          >
            <Heart className="h-[23px] w-[23px] stroke-[1.8]" />
            {unreadNotifications > 0 && (
              <span
                className={`absolute right-1 top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#FF3040] px-1 text-[9.5px] font-bold text-white ring-2 ${badgeRing}`}
              >
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          <button
            onClick={() => setMessagesOpen(true)}
            className={`ripple-host relative flex h-10 w-10 items-center justify-center rounded-full transition-colors active:scale-95 ${
              isDarkMode ? 'text-[#F5F5F5] hover:bg-white/[0.08]' : 'text-[#111111] hover:bg-black/[0.05]'
            }`}
            aria-label="Messages"
          >
            <MessageCircle className="h-[23px] w-[23px] stroke-[1.8]" />
            {unreadMessages > 0 && (
              <span
                className={`absolute right-1 top-1 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-[#0095F6] px-1 text-[9.5px] font-bold text-white ring-2 ${badgeRing}`}
              >
                {unreadMessages > 9 ? '9+' : unreadMessages}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
