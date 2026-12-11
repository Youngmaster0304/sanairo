import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus, Search, Send, X } from 'lucide-react';
import { useUIStore } from '../../stores/useUIStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { Avatar } from '../ui/Avatar';
import { ListSkeleton } from '../ui/Skeletons';
import { timeAgo } from '../../lib/time';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../../lib/types';
import {
  useConversations,
  useMarkConversationRead,
  usePeopleDirectory,
  useSendMessage,
  useStartConversation,
  useThreadMessages,
} from '../../hooks/useMessages';

/** Full-screen direct-message surface: thread list, people picker, chat. */
export const MessagesModal: React.FC = () => {
  const { isMessagesOpen, setMessagesOpen, showToast } = useUIStore();
  const me = useAuthStore((s) => s.user);
  const [activeConversation, setActiveConversation] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState('');
  const startConversation = useStartConversation();

  // Anywhere in the app can ask to message a person (profile Message button):
  // dispatch window event 'sanairo:open-dm' with { userId } in detail.
  useEffect(() => {
    const handler = async (e: Event) => {
      const userId = (e as CustomEvent<{ userId?: string }>).detail?.userId;
      if (!userId) return;
      try {
        const conversationId = await startConversation.mutateAsync(userId);
        setMessagesOpen(true);
        setPicking(false);
        setSearch('');
        setActiveConversation(conversationId);
      } catch {
        showToast('Could not open the conversation');
      }
    };
    window.addEventListener('sanairo:open-dm', handler);
    return () => window.removeEventListener('sanairo:open-dm', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isMessagesOpen) return null;

  const close = () => {
    setMessagesOpen(false);
    setActiveConversation(null);
    setPicking(false);
    setSearch('');
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-white animate-fade-in lg:inset-y-6 lg:left-1/2 lg:right-auto lg:w-[720px] lg:-translate-x-1/2 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-gray-200 lg:shadow-2xl">
      {activeConversation ? (
        <ChatThread
          conversationId={activeConversation}
          onBack={() => setActiveConversation(null)}
          onClose={close}
        />
      ) : (
        <>
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <div className="flex items-center gap-3">
              {picking ? (
                <button onClick={() => setPicking(false)} aria-label="Back" className="p-1">
                  <ArrowLeft className="h-6 w-6 text-black" />
                </button>
              ) : null}
              <h2 className="text-base font-bold text-black">
                {picking ? 'New message' : 'Messages'}
              </h2>
            </div>
            <div className="flex items-center gap-3">
              {!picking && (
                <button
                  onClick={() => setPicking(true)}
                  aria-label="New message"
                  className="rounded-full bg-[#0095F6] p-1.5 text-white"
                >
                  <Plus className="h-5 w-5" />
                </button>
              )}
              <button onClick={close} aria-label="Close messages" className="p-1">
                <X className="h-6 w-6 text-black" />
              </button>
            </div>
          </div>

          <div className="border-b border-gray-100 px-4 py-2">
            <div className="flex items-center gap-2 rounded-xl bg-gray-100 px-3 py-2">
              <Search className="h-4 w-4 text-gray-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={picking ? 'Search people' : 'Search messages'}
                className="w-full bg-transparent text-sm text-black placeholder-gray-400 outline-none"
              />
            </div>
          </div>

          {picking ? (
            <PeoplePicker
              search={search}
              onOpen={(id) => {
                setPicking(false);
                setSearch('');
                setActiveConversation(id);
              }}
            />
          ) : (
            <ConversationList
              search={search}
              onOpen={(id) => setActiveConversation(id)}
              myId={me?.id}
            />
          )}
        </>
      )}
    </div>
  );
};

const ConversationList: React.FC<{ search: string; onOpen: (id: string) => void; myId?: string }> = ({
  search,
  onOpen,
  myId,
}) => {
  const { data = [], isLoading } = useConversations();
  const q = search.trim().toLowerCase();
  const visible = q
    ? data.filter((c) => (c.other?.username || '').toLowerCase().includes(q))
    : data;

  if (isLoading) return <div className="py-10 text-center text-sm text-gray-400 animate-pulse">Loading…</div>;

  if (visible.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <p className="text-sm font-semibold text-black">No messages yet</p>
        <p className="mt-1 text-xs text-gray-500">
          Tap + to start a private conversation with someone on Sanairo.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      {visible.map((c) => {
        const name = c.other?.username || 'Sanairo member';
        const mine = c.lastMessage?.sender_id === myId;
        return (
          <button
            key={c.id}
            onClick={() => onOpen(c.id)}
            className="flex w-full items-center gap-3 border-b border-gray-50 px-4 py-3 text-left hover:bg-gray-50"
          >
            <Avatar src={c.other?.avatar_url} alt={name} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-semibold text-black">{name}</span>
                <span className="shrink-0 text-[10px] text-gray-400">
                  {c.lastMessage ? timeAgo(c.lastMessage.created_at) : ''}
                </span>
              </div>
              <p className={`truncate text-xs ${c.unread > 0 ? 'font-semibold text-black' : 'text-gray-500'}`}>
                {c.lastMessage ? `${mine ? 'You: ' : ''}${c.lastMessage.body}` : 'Say hello 👋'}
              </p>
            </div>
            {c.unread > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0095F6] px-1.5 text-[10px] font-bold text-white">
                {c.unread > 9 ? '9+' : c.unread}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

const PeoplePicker: React.FC<{ search: string; onOpen: (conversationId: string) => void }> = ({
  search,
  onOpen,
}) => {
  const { data = [], isLoading } = usePeopleDirectory(search);
  const start = useStartConversation();
  const [error, setError] = useState<string | null>(null);

  const handlePick = async (userId: string) => {
    setError(null);
    try {
      const conversationId = await start.mutateAsync(userId);
      onOpen(conversationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the conversation.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto">
      {error && (
        <div className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {error}
        </div>
      )}
      {isLoading && <ListSkeleton rows={5} />}
      {!isLoading && data.length === 0 && (
        <div className="py-10 text-center text-sm text-gray-500">No people found.</div>
      )}
      {data.map((p) => (
        <button
          key={p.id}
          onClick={() => handlePick(p.id)}
          disabled={start.isPending}
          className="flex w-full items-center gap-3 border-b border-gray-50 px-4 py-3 text-left hover:bg-gray-50 disabled:opacity-60"
        >
          <Avatar src={p.avatar_url} alt={p.username} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-black">{p.username}</p>
            {p.display_name && <p className="truncate text-xs text-gray-500">{p.display_name}</p>}
          </div>
        </button>
      ))}
    </div>
  );
};

const ChatThread: React.FC<{
  conversationId: string;
  onBack: () => void;
  onClose: () => void;
}> = ({ conversationId, onBack, onClose }) => {
  const me = useAuthStore((s) => s.user);
  const { data: conversations = [] } = useConversations();
  const { data: messages = [], isLoading } = useThreadMessages(conversationId);
  const send = useSendMessage();
  const markRead = useMarkConversationRead();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const thread = conversations.find((c) => c.id === conversationId);

  // The conversation list hides restricted users, so the header falls back to
  // asking the participants table who the other person is.
  const { data: fallbackOther } = useQuery({
    queryKey: ['dm-other', conversationId],
    enabled: !!conversationId && !thread?.other,
    queryFn: async (): Promise<Profile | null> => {
      const { data: parts } = await supabase
        .from('conversation_participants')
        .select('user_id')
        .eq('conversation_id', conversationId);
      const otherId = (parts || []).map((pt) => pt.user_id as string).find((id) => id !== me?.id);
      if (!otherId) return null;
      const { data } = await supabase.from('profiles').select('*').eq('id', otherId).maybeSingle();
      return (data as Profile) || null;
    },
  });

  const otherName = thread?.other?.username || fallbackOther?.username || 'Conversation';

  useEffect(() => {
    markRead.mutate(conversationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, messages.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || send.isPending) return;
    setError(null);
    try {
      await send.mutateAsync({ conversationId, body });
      setDraft('');
      markRead.mutate(conversationId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Message could not be sent.');
    }
  };

  return (
    <>
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
        <button onClick={onBack} aria-label="Back" className="p-1">
          <ArrowLeft className="h-6 w-6 text-black" />
        </button>
        <Avatar src={thread?.other?.avatar_url || fallbackOther?.avatar_url} alt={otherName} size="sm" />
        <h2 className="flex-1 truncate text-base font-bold text-black">{otherName}</h2>
        <button onClick={onClose} aria-label="Close messages" className="p-1">
          <X className="h-6 w-6 text-black" />
        </button>
      </div>

      {error && (
        <div className="mx-4 mt-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="flex-1 space-y-2 overflow-y-auto bg-gray-50 px-4 py-4">
        {isLoading && <ListSkeleton rows={5} />}
        {!isLoading && messages.length === 0 && (
          <div className="py-16 text-center text-sm text-gray-400">
            No messages yet. Say hello to {otherName}.
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === me?.id;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                  mine
                    ? 'rounded-br-md bg-[#0095F6] text-white'
                    : 'rounded-bl-md bg-white text-black shadow-sm'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 text-right text-[10px] ${mine ? 'text-black/50' : 'text-gray-400'}`}>
                  {timeAgo(m.created_at)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <div className="flex items-end gap-2 border-t border-gray-100 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          placeholder="Message…"
          className="max-h-28 flex-1 resize-none rounded-2xl bg-gray-100 px-4 py-2.5 text-sm text-black placeholder-gray-400 outline-none"
        />
        <button
          onClick={handleSend}
          disabled={!draft.trim() || send.isPending}
          aria-label="Send message"
          className="rounded-full bg-[#0095F6] p-2.5 text-white disabled:opacity-40"
        >
          <Send className="h-5 w-5" />
        </button>
      </div>
    </>
  );
};
