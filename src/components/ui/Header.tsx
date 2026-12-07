import React from 'react';
import { Heart, MessageCircle } from 'lucide-react';
import { useNotifications } from '../../hooks/useSupabase';
import { useUIStore } from '../../stores/useUIStore';

export const Header: React.FC = () => {
  const { setNotificationsOpen } = useUIStore();
  const { data: notifications = [] } = useNotifications();

  // Real unread count — no placeholder numbers
  const unread = notifications.filter((n) => !(n as { read?: boolean | null }).read).length;

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3">
      <div className="max-w-md mx-auto flex items-center justify-between">
        {/* Placeholder for left space to keep logo centered perfectly */}
        <div className="w-16"></div>

        {/* Brand Logo - Serif Text */}
        <div className="flex-1 flex justify-center items-center">
          <h1 className="text-2xl font-serif font-bold tracking-tight text-black">
            Sanairo
          </h1>
        </div>

        {/* Top Right Actions */}
        <div className="flex items-center gap-5 w-16 justify-end">
          {/* Notifications / Heart Icon */}
          <button
            onClick={() => setNotificationsOpen(true)}
            className="text-black hover:opacity-70 transition-opacity"
            aria-label="Notifications"
          >
            <Heart className="w-[26px] h-[26px] stroke-[1.5]" />
          </button>

          {/* Messages Icon */}
          <button
            className="relative text-black hover:opacity-70 transition-opacity"
            aria-label="Messages"
          >
            <MessageCircle className="w-[26px] h-[26px] stroke-[1.5]" />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1.5 bg-[#FF3040] text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full border-[1.5px] border-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
