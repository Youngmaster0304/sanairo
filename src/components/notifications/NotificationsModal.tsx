import React, { useState } from 'react';
import { Flame, Heart, Users } from 'lucide-react';
import { BottomSheetModal } from '../ui/BottomSheetModal';
import { useUIStore } from '../../stores/useUIStore';
import { useNotifications, useMarkNotificationRead } from '../../hooks/useSupabase';
import { timeAgo } from '../../lib/time';

type Group = 'focus' | 'social' | 'community';

// Grouping mirrors the three tabs; types come from the notifications.type check
const GROUP_TYPES: Record<Group, string[]> = {
  focus: ['habit_nudge'],
  social: ['like', 'comment', 'follow'],
  community: ['event_reminder', 'community_invite', 'course_update'],
};

interface NotificationRow {
  id: string;
  type: string | null;
  payload: Record<string, string> | null;
  read: boolean | null;
  created_at: string;
}

/** Human title/body derived from the trigger-built payload */
function describe(n: NotificationRow): { title: string; body: string } {
  const p = n.payload || {};
  switch (n.type) {
    case 'follow':
      return { title: `${p.follower_username || 'Someone'} started following you`, body: 'Say hi and welcome them to your circle.' };
    case 'like':
      return { title: `${p.liker_username || 'Someone'} liked your post`, body: p.post_id ? 'Tap to view the conversation.' : '' };
    case 'comment':
      return { title: `${p.commenter_username || 'Someone'} commented on your post`, body: p.comment_body || '' };
    case 'habit_nudge':
      return { title: p.title || 'Mindful Break Nudge 🌿', body: p.body || 'Time for a quick reset — try a Memory Match break.' };
    case 'event_reminder':
      return { title: p.title || 'Event reminder', body: p.body || 'Starting soon — see you there!' };
    case 'community_invite':
      return { title: p.title || 'Community invite', body: p.body || 'You have a new community waiting for you.' };
    case 'course_update':
      return { title: p.title || 'Course update', body: p.body || 'New lessons are available.' };
    default:
      return { title: p.title || 'Sanairo', body: p.body || '' };
  }
}

export const NotificationsModal: React.FC = () => {
  const { isNotificationsOpen, setNotificationsOpen } = useUIStore();
  const [activeGroup, setActiveGroup] = useState<Group>('focus');

  const { data: notifications = [], isLoading } = useNotifications();
  const markRead = useMarkNotificationRead();

  const visible = (notifications as NotificationRow[]).filter(
    (n) => n.type && GROUP_TYPES[activeGroup].includes(n.type)
  );

  const accent: Record<Group, { text: string; border: string; glow: string }> = {
    focus: { text: 'text-[#F5B700]', border: 'border-[#F5B700]/40', glow: 'gold-glow' },
    social: { text: 'text-[#FF2E88]', border: 'border-[#FF2E88]/40', glow: 'pink-glow' },
    community: { text: 'text-[#3DDC84]', border: 'border-[#3DDC84]/40', glow: '' },
  };
  const a = accent[activeGroup];

  return (
    <BottomSheetModal
      isOpen={isNotificationsOpen}
      onClose={() => setNotificationsOpen(false)}
      title="Notifications"
    >
      <div className="space-y-4">
        {/* Grouped Sub-tab Segmented Control */}
        <div className="flex items-center justify-around bg-[#1A1A1A] p-1 rounded-full border border-white/10 text-xs font-semibold">
          <button
            onClick={() => setActiveGroup('focus')}
            className={`flex-1 py-1.5 rounded-full flex items-center justify-center gap-1.5 transition-all ${
              activeGroup === 'focus'
                ? 'bg-[#F5B700] text-[#0D0D0D] font-bold shadow'
                : 'text-[#9A9A9A] hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5 fill-current" />
            <span>Focus & Habit</span>
          </button>

          <button
            onClick={() => setActiveGroup('social')}
            className={`flex-1 py-1.5 rounded-full flex items-center justify-center gap-1.5 transition-all ${
              activeGroup === 'social'
                ? 'bg-[#FF2E88] text-white font-bold shadow'
                : 'text-[#9A9A9A] hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>Social</span>
          </button>

          <button
            onClick={() => setActiveGroup('community')}
            className={`flex-1 py-1.5 rounded-full flex items-center justify-center gap-1.5 transition-all ${
              activeGroup === 'community'
                ? 'bg-[#3DDC84] text-[#0D0D0D] font-bold shadow'
                : 'text-[#9A9A9A] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Community</span>
          </button>
        </div>

        {/* List of Notifications */}
        <div className="space-y-2 max-h-[50vh] overflow-y-auto no-scrollbar">
          {isLoading && (
            <div className="py-8 text-center text-[#9A9A9A] text-sm animate-pulse">Loading…</div>
          )}

          {!isLoading && visible.length === 0 && (
            <div className="py-10 text-center text-[#9A9A9A] text-sm">
              Nothing here yet. We'll let you know when something lands. 🔔
            </div>
          )}

          {visible.map((n) => {
            const { title, body } = describe(n);
            const unread = !n.read;
            return (
              <button
                key={n.id}
                onClick={() => {
                  if (unread) markRead.mutate(n.id);
                }}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  unread
                    ? `bg-[#1A1A1A] ${a.border} ${a.glow}`
                    : 'bg-[#161616] border-white/5 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold ${a.text} font-display`}>{title}</span>
                  <span className="text-[10px] text-[#9A9A9A]">{timeAgo(n.created_at)}</span>
                </div>
                {body && (
                  <p className="text-xs text-[#F5F5F5]/90 leading-relaxed font-body">{body}</p>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </BottomSheetModal>
  );
};
