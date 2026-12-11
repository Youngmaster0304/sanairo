import React, { useState } from 'react';
import { X, Users, Send, CalendarPlus, Check } from 'lucide-react';
import { CommunityWithMemberCount, EventWithRSVP } from '../../types';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useCommunityPosts, useEvents, usePostCommunityMessage, useToggleJoinCommunity } from '../../hooks/useSupabase';
import { CreateEventModal } from '../events/CreateEventModal';
import { EventCard } from '../events/EventCard';
import { Avatar } from '../ui/Avatar';
import { Spinner } from '../ui/Spinner';
import { timeAgo } from '../../lib/time';

interface Props {
  community: CommunityWithMemberCount;
  onClose: () => void;
  onOpenEvent?: (event: EventWithRSVP) => void;
}

export const CommunityDetailModal: React.FC<Props> = ({ community, onClose, onOpenEvent }) => {
  const { isDarkMode, showToast } = useUIStore();
  const me = useAuthStore((s) => s.user);
  const toggleJoin = useToggleJoinCommunity();
  const postMessage = usePostCommunityMessage();
  const { data: posts = [], isLoading } = useCommunityPosts(community.id);
  const { data: allEvents = [] } = useEvents();
  const [draft, setDraft] = useState('');
  const [createEventOpen, setCreateEventOpen] = useState(false);

  const ink = isDarkMode ? 'text-[#F5F5F5]' : 'text-black';
  const soft = isDarkMode ? 'text-[#9A9A9A]' : 'text-gray-500';
  const hairline = isDarkMode ? 'border-white/10' : 'border-gray-200';
  const panel = isDarkMode ? 'bg-[#0D0D0D]' : 'bg-white';
  const field = isDarkMode ? 'bg-white/5 text-[#F5F5F5] placeholder-[#6E6E6E]' : 'bg-[#F5F5F5] text-black placeholder-[#999999]';
  const groupEvents = allEvents.filter((e) => e.community_id === community.id);
  const isOwner = !!me && community.created_by === me.id;
  const canPost = !!community.is_joined || isOwner;

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    try { await postMessage.mutateAsync({ communityId: community.id, body }); setDraft(''); }
    catch (err) { showToast(err instanceof Error ? err.message : 'Could not post that'); }
  };

  return (
    <>
      <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/70 md:items-center md:p-6">
        <div className={`flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-t-3xl md:rounded-3xl ${panel}`}>
          <div className="relative shrink-0">
            {community.cover_url ? <img src={community.cover_url} alt="" className="h-36 w-full object-cover" /> : <div className="h-24 w-full bg-gradient-to-br from-[#F5B700]/70 via-[#FF2E88]/50 to-[#7A5CFF]/60" />}
            <button type="button" onClick={onClose} aria-label="Close community" className="absolute right-3 top-3 rounded-full bg-black/55 p-2 text-white backdrop-blur"><X className="h-4 w-4" /></button>
            {community.category && <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F5B700] backdrop-blur">{community.category}</span>}
          </div>

          <div className="flex-1 overflow-y-auto px-4 pb-4">
            <div className="mt-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className={`text-lg font-bold leading-snug ${ink}`}>{community.name}</h2>
                <p className={`mt-0.5 flex items-center gap-1 text-xs ${soft}`}><Users className="h-3.5 w-3.5" />{community.member_count} members{isOwner ? ' · You own this group' : ''}</p>
              </div>
              <button type="button" disabled={toggleJoin.isPending} onClick={() => toggleJoin.mutate({ communityId: community.id, isJoined: !!community.is_joined })} className={`flex shrink-0 items-center gap-1 rounded-full px-4 py-2 text-xs font-bold disabled:opacity-50 ${community.is_joined ? isDarkMode ? 'bg-white/10 text-[#F5F5F5]' : 'bg-gray-100 text-black' : 'bg-[#F5B700] text-[#0D0D0D]'}`}>
                {community.is_joined ? <><Check className="h-3.5 w-3.5" /> Joined</> : 'Join'}
              </button>
            </div>
            {community.description && <p className={`mt-2 text-sm leading-relaxed ${ink}`}>{community.description}</p>}

            <div className="mt-4 flex items-center justify-between">
              <p className={`text-sm font-bold ${ink}`}>Group events</p>
              {canPost && (
                <button type="button" onClick={() => setCreateEventOpen(true)} className="flex items-center gap-1.5 rounded-full bg-[#F5B700] px-3 py-1.5 text-xs font-bold text-[#0D0D0D]">
                  <CalendarPlus className="h-3.5 w-3.5" /> Host event
                </button>
              )}
            </div>
            {groupEvents.length === 0 ? (
              <p className={`mt-2 text-xs ${soft}`}>No events in this group yet.</p>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                {groupEvents.map((e) => <EventCard key={e.id} event={e} onOpen={() => onOpenEvent?.(e)} />)}
              </div>
            )}

            <p className={`mt-5 text-sm font-bold ${ink}`}>Discussion</p>
            {isLoading ? (
              <div className="flex justify-center py-8"><Spinner size={22} className={ink} label="Loading discussion" /></div>
            ) : posts.length === 0 ? (
              <p className={`py-6 text-center text-xs ${soft}`}>No messages yet. Say hello to the group.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-3">
                {posts.map((p) => (
                  <li key={p.id} className="flex gap-2">
                    <Avatar src={p.author?.avatar_url || null} alt={p.author?.username || 'Member'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs ${soft}`}><span className={`font-semibold ${ink}`}>{p.author?.display_name || p.author?.username || 'Member'}</span> · {timeAgo(p.created_at)}</p>
                      <p className={`mt-0.5 whitespace-pre-line text-sm leading-relaxed ${ink}`}>{p.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={`shrink-0 border-t px-3 py-3 ${hairline}`}>
            {canPost ? (
              <div className="flex items-center gap-2">
                <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void send(); }} placeholder="Message this group…" maxLength={2000} className={`min-w-0 flex-1 rounded-full border-none px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#F5B700] ${field}`} />
                <button type="button" onClick={() => void send()} disabled={!draft.trim() || postMessage.isPending} aria-label="Post to group" className="shrink-0 rounded-full bg-[#F5B700] p-2.5 text-[#0D0D0D] disabled:opacity-40"><Send className="h-4 w-4" /></button>
              </div>
            ) : (
              <p className={`text-center text-xs ${soft}`}>Join this group to post in the discussion and host events.</p>
            )}
          </div>
        </div>
      </div>
      {createEventOpen && <CreateEventModal onClose={() => setCreateEventOpen(false)} defaultCommunityId={community.id} lockCommunity />}
    </>
  );
};
