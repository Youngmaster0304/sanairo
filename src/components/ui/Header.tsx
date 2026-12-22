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

  const badgeRing = isDarkMode ? 'ring-[#0B0D13]' : 'ring-white';

  return (
    <header
      className={`sticky top-0 z-30 border-b px-4 pb-3 pt-3 backdrop-blur-2xl lg:hidden ${
        activeTab === 'feed' ? '' : 'hidden'
      } ${
        isDarkMode
          ? 'border-white/[0.06] bg-[#090B10]/80'
          : 'border-black/[0.05] bg-white/80'
      }`}
    >
      <div className="mx-auto flex max-w-md items-center justify-between lg:max-w-[640px]">
        {/* Wide screens have the brand in the sidebar; the header carries the
            current section name instead, so nothing is said twice. */}
        <h2 className={`hidden text-xl font-bold lg:block ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
          {title}
        </h2>

        {/* Spacer balances the two action buttons so the wordmark stays centred */}
        <div className="w-[88px] lg:hidden" />

        {/* Brand Logo — mark + wordmark */}
        <div className="flex flex-1 items-center justify-center gap-2.5 lg:hidden">
          <div className="relative">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-[11px] bg-[#0095F6]/45 blur-md animate-glow-pulse"
            />
            <img
              src={logoUrl}
              alt=""
              className={`relative h-8 w-8 rounded-[10px] object-cover shadow-lg ring-1 ${
                isDarkMode ? 'ring-white/20' : 'ring-black/10'
              }`}
            />
          </div>
          <h1
            className={`font-serif text-[27px] font-bold italic leading-none tracking-tight ${
              isDarkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            Sanairo
          </h1>
        </div>

        {/* Top Right Actions */}
        <div className="flex w-[88px] items-center justify-end gap-2">
          <button
            onClick={() => setNotificationsOpen(true)}
            className={`ripple-host relative flex h-10 w-10 items-center justify-center rounded-full border transition-all active:scale-95 ${
              isDarkMode
                ? 'border-white/[0.08] bg-white/[0.04] text-white hover:bg-white/[0.09]'
                : 'border-black/[0.06] bg-slate-50 text-slate-900 hover:bg-slate-100'
            }`}
            aria-label="Notifications"
          >
            <Heart className="h-[22px] w-[22px] stroke-[1.7]" />
            {unreadNotifications > 0 && (
              <span
                className={`absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3040] px-1 text-[10px] font-bold text-white ring-2 ${badgeRing}`}
              >
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          <button
            onClick={() => setMessagesOpen(true)}
            className={`ripple-host relative flex h-10 w-10 items-center justify-center rounded-full border transition-all active:scale-95 ${
              isDarkMode
                ? 'border-white/[0.08] bg-white/[0.04] text-white hover:bg-white/[0.09]'
                : 'border-black/[0.06] bg-slate-50 text-slate-900 hover:bg-slate-100'
            }`}
            aria-label="Messages"
          >
            <MessageCircle className="h-[22px] w-[22px] stroke-[1.7]" />
            {unreadMessages > 0 && (
              <span
                className={`absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#0095F6] px-1 text-[10px] font-bold text-white ring-2 ${badgeRing}`}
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
