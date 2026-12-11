import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../stores/useAuthStore';
import { Message, Profile } from '../../lib/types';

export interface ConversationSummary {
  id: string;
  other: Profile | null;
  lastMessage: Message | null;
  lastAt: string;
  unread: number;
}

/** All DM threads for the signed-in user, newest activity first. */
export function useConversations() {
  const userId = useAuthStore((s) => s.user?.id);

  return useQuery({
    queryKey: ['dm-conversations', userId],
    enabled: !!userId,
    queryFn: async (): Promise<ConversationSummary[]> => {
      if (!userId) return [];

      const { data: mine, error } = await supabase
        .from('conversation_participants')
        .select('conversation_id, last_read_at, conversations(id, updated_at)')
        .eq('user_id', userId);
      if (error || !mine || mine.length === 0) return [];

      const ids = mine.map((m) => m.conversation_id as string);
      const myRead = new Map(
        mine.map((m) => [m.conversation_id as string, m.last_read_at as string])
      );

      const [{ data: participants }, { data: messages }] = await Promise.all([
        supabase
          .from('conversation_participants')
          .select('conversation_id, user_id')
          .in('conversation_id', ids),
        supabase
          .from('messages')
          .select('*')
          .in('conversation_id', ids)
          .order('created_at', { ascending: false })
          .limit(500),
      ]);

      const otherIds = [...new Set((participants || [])
        .filter((p) => p.user_id !== userId)
        .map((p) => p.user_id as string))];

      const { data: profiles } = otherIds.length
        ? await supabase.from('profiles').select('*').in('id', otherIds)
        : { data: [] as Profile[] } as { data: Profile[] };

      const profileMap = new Map((profiles || []).map((p) => [p.id, p as Profile]));
      const otherByConv = new Map<string, string>();
      (participants || []).forEach((p) => {
        if (p.user_id !== userId) otherByConv.set(p.conversation_id as string, p.user_id as string);
      });

      const lastByConv = new Map<string, Message>();
      const unreadByConv = new Map<string, number>();
      (messages || []).forEach((m) => {
        const msg = m as Message;
        const conv = msg.conversation_id;
        if (!lastByConv.has(conv)) lastByConv.set(conv, msg);
        const readAt = myRead.get(conv);
        if (msg.sender_id !== userId && readAt && new Date(msg.created_at) > new Date(readAt)) {
          unreadByConv.set(conv, (unreadByConv.get(conv) || 0) + 1);
        }
      });

      const { data: restricts } = await supabase
        .from('user_restricts')
        .select('restricted_id')
        .eq('restricter_id', userId);
      const restrictedSet = new Set((restricts || []).map((r) => r.restricted_id));

      return ids
        .filter((id) => !restrictedSet.has(otherByConv.get(id) || ''))
        .map((id) => {
          const last = lastByConv.get(id) || null;
          return {
            id,
            other: profileMap.get(otherByConv.get(id) || '') || null,
            lastMessage: last,
            lastAt: last?.created_at || new Date(0).toISOString(),
            unread: unreadByConv.get(id) || 0,
          };
        })
        .sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
    },
  });
}

/** Unread DM count for the header badge. */
export function useUnreadMessageCount() {
  const { data = [] } = useConversations();
  return data.reduce((sum, c) => sum + c.unread, 0);
}

/** Messages in one thread (oldest first) + realtime inserts. */
export function useThreadMessages(conversationId: string | null) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;
    const channel = supabase
      .channel(`dm-${conversationId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ['dm-messages', conversationId] });
          queryClient.invalidateQueries({ queryKey: ['dm-conversations'] });
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);

  return useQuery({
    queryKey: ['dm-messages', conversationId],
    enabled: !!conversationId,
    queryFn: async (): Promise<Message[]> => {
      if (!conversationId) return [];
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(300);
      if (error) throw error;
      const { data: { user: me } } = await supabase.auth.getUser();
      let visible = (data || []) as Message[];
      if (me) {
        const { data: restricts } = await supabase
          .from('user_restricts')
          .select('restricted_id')
          .eq('restricter_id', me.id);
        if (restricts && restricts.length > 0) {
          const restrictedSet = new Set(restricts.map((r) => r.restricted_id));
          visible = visible.filter((m) => m.sender_id === me.id || !restrictedSet.has(m.sender_id));
        }
      }
      return visible;
    },
    // Realtime handles live inserts; a light poll covers projects without it.
    refetchInterval: 8000,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async ({ conversationId, body }: { conversationId: string; body: string }) => {
      if (!userId) throw new Error('Not signed in');
      const { data, error } = await supabase
        .from('messages')
        .insert({ conversation_id: conversationId, sender_id: userId, body: body.trim() })
        .select()
        .single();
      if (error) throw error;
      return data as Message;
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ['dm-messages', vars.conversationId] });
      queryClient.invalidateQueries({ queryKey: ['dm-conversations'] });
    },
  });
}

export function useMarkConversationRead() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);

  return useMutation({
    mutationFn: async (conversationId: string) => {
      if (!userId) return;
      await supabase
        .from('conversation_participants')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', conversationId)
        .eq('user_id', userId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dm-conversations'] }),
  });
}

export function useStartConversation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (otherUserId: string): Promise<string> => {
      const { data, error } = await supabase.rpc('start_direct_conversation', {
        other_user: otherUserId,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['dm-conversations'] }),
  });
}

/** People picker for starting a new DM. */
export function usePeopleDirectory(search: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const q = search.trim();

  return useQuery({
    queryKey: ['dm-directory', userId, q],
    enabled: !!userId,
    queryFn: async (): Promise<Profile[]> => {
      let query = supabase
        .from('profiles')
        .select('*')
        .neq('id', userId!)
        .eq('is_internal', false)
        .order('username', { ascending: true })
        .limit(50);
      if (q) query = query.or(`username.ilike.%${q}%,display_name.ilike.%${q}%`);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as Profile[];
    },
  });
}
