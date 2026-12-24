import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabase';
import { Profile, Comment, Story, Event, EventTicket, Community, CommunityPost } from '../../lib/types';
import {
  PostWithAuthor,
  EventWithRSVP,
  EventAttendee,
  CommunityPostWithAuthor,
} from '../types';
import { moderatePost } from '../lib/moderation';
import { useUIStore } from '../stores/useUIStore';
import { useAuthStore } from '../stores/useAuthStore';

// ============================================================================
// Posts Query
// ============================================================================

async function fetchMediaItems(postIds: string[]): Promise<Map<string, { url: string; media_type: string | null }[]>> {
  const map = new Map<string, { url: string; media_type: string | null }[]>();
  if (postIds.length === 0) return map;
  const { data } = await supabase
    .from('post_media')
    .select('post_id, url, media_type, sort_order')
    .in('post_id', postIds)
    .order('sort_order', { ascending: true });
  for (const r of data || []) {
    const arr = map.get(r.post_id) || [];
    arr.push({ url: r.url, media_type: r.media_type });
    map.set(r.post_id, arr);
  }
  return map;
}

export function useFeedPosts() {
  return useQuery({
    queryKey: ['posts', 'feed'],
    queryFn: async (): Promise<PostWithAuthor[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      // Get followed users
      const { data: follows } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);

      const followingIds = (follows || []).map(f => f.following_id);
      followingIds.push(user.id);

      // Cold start: users with no follows yet get the global recent feed
      // instead of an empty screen (standard onboarding behavior).
      const hasFollows = followingIds.length > 1;
      let query = supabase
        .from('posts')
        .select('*')
        .eq('visibility', 'visible');
      if (hasFollows) {
        query = query.in('author_id', followingIds);
      }
      const { data: posts, error } = await query
        .order('created_at', { ascending: false })
        .limit(50);

      if (error || !posts) return [];

      // Per-user lists that shape the feed: posts I hid, posts I saved, and
      // reposts made by people I follow.
      const [hiddenRes, savesRes, repostsRes, blocksRes, mutesRes] = await Promise.all([
        supabase.from('post_hidden').select('post_id').eq('user_id', user.id),
        supabase.from('post_saves').select('post_id').eq('user_id', user.id),
        supabase
          .from('post_reposts')
          .select('post_id, user_id, created_at')
          .in('user_id', followingIds)
          .order('created_at', { ascending: false })
          .limit(40),
        supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id),
        supabase.from('user_mutes').select('muted_id').eq('muter_id', user.id),
      ]);

      const hiddenIds = new Set((hiddenRes.data || []).map((r) => r.post_id));
      const blockedIds = new Set((blocksRes.data || []).map((r) => r.blocked_id));
      const mutedIds = new Set((mutesRes.data || []).map((r) => r.muted_id));
      const savedIds = new Set((savesRes.data || []).map((r) => r.post_id));
      const reposts = repostsRes.data || [];

      // First (most recent) reposter per post wins the credit line.
      const repostByPost = new Map<string, { id: string; created_at: string }>();
      for (const r of reposts) {
        if (!repostByPost.has(r.post_id)) repostByPost.set(r.post_id, { id: r.user_id, created_at: r.created_at });
      }
      const myRepostIds = new Set(reposts.filter((r) => r.user_id === user.id).map((r) => r.post_id));

      let visiblePosts = posts.filter((p) => !hiddenIds.has(p.id) && !blockedIds.has(p.author_id) && !mutedIds.has(p.author_id));

      // A repost can bring in a post from an author I do not follow.
      const missingRepostIds = [...repostByPost.keys()].filter(
        (id) => !visiblePosts.some((p) => p.id === id) && !hiddenIds.has(id)
      );
      if (missingRepostIds.length > 0) {
        const { data: repostedPosts } = await supabase
          .from('posts')
          .select('*')
          .eq('visibility', 'visible')
          .in('id', missingRepostIds);
        visiblePosts = visiblePosts.concat(repostedPosts || []);
      }

      // Fetch author profiles (plus reposters, so the credit line resolves)
      const authorIds = [
        ...new Set([
          ...visiblePosts.map((p) => p.author_id),
          ...reposts.map((r) => r.user_id),
        ]),
      ];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', authorIds);

      const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);

      // Check user's likes
      const { data: likes } = await supabase
        .from('likes')
        .select('post_id')
        .eq('user_id', user.id)
        .in('post_id', visiblePosts.map(p => p.id));

      const likedPostIds = new Set(likes?.map(l => l.post_id) || []);

      const mediaItemsMap = await fetchMediaItems(visiblePosts.map((p) => p.id));

      return visiblePosts
        .map(post => ({
        ...post,
        // Profile row always exists (handle_new_user trigger); this is a
        // transient fallback while the profiles query is catching up.
        author: profileMap.get(post.author_id) || ({
          id: post.author_id,
          username: 'member',
          display_name: 'Sanairo Member',
          avatar_url: null,
        } as Profile),
        is_liked_by_user: likedPostIds.has(post.id),
        media_items: mediaItemsMap.get(post.id),
        is_saved_by_user: savedIds.has(post.id),
        is_reposted_by_user: myRepostIds.has(post.id),
        reposted_by: (() => {
          const r = repostByPost.get(post.id);
          if (!r || r.id === post.author_id) return null;
          const profile = profileMap.get(r.id);
          return profile ? { id: profile.id, username: profile.username } : null;
        })(),
      }))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    },
    staleTime: 30_000,
  });
}

/**
 * Reels stream: every visible video post the viewer is allowed to see (RLS
 * limits this to public accounts and private accounts they follow), with
 * videos from people they follow (plus their own) placed first, then everyone
 * else's recent reels. This keeps the Reels tab useful from day one instead of
 * showing only a handful of followed people's videos or an empty screen.
 */
export function useReelsPosts() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: ['posts', 'reels'],
    // Show the feed's videos immediately while the full reels list loads.
    placeholderData: () => {
      const feed = queryClient.getQueryData<PostWithAuthor[]>(['posts', 'feed']);
      const videos = feed?.filter((p) => p.media_type === 'video' && !!p.media_url);
      return videos && videos.length > 0 ? videos : undefined;
    },
    queryFn: async (): Promise<PostWithAuthor[]> => {
      const { data: { user } } = await supabase.auth.getUser();

      // One parallel round trip: reels candidates + everything that filters them.
      const empty = Promise.resolve({ data: null as any[] | null });
      const [followsRes, postsRes, hiddenRes, savesRes, blocksRes, mutesRes] = await Promise.all([
        user
          ? supabase.from('follows').select('following_id').eq('follower_id', user.id)
          : empty,
        supabase
          .from('posts')
          .select('*')
          .eq('visibility', 'visible')
          .eq('media_type', 'video')
          .order('created_at', { ascending: false })
          .limit(60),
        user ? supabase.from('post_hidden').select('post_id').eq('user_id', user.id) : empty,
        user ? supabase.from('post_saves').select('post_id').eq('user_id', user.id) : empty,
        user ? supabase.from('user_blocks').select('blocked_id').eq('blocker_id', user.id) : empty,
        user ? supabase.from('user_mutes').select('muted_id').eq('muter_id', user.id) : empty,
      ]);

      const followedIds = new Set(
        ((followsRes.data || []) as { following_id: string }[]).map((f) => f.following_id)
      );
      const posts = (postsRes.data || []) as PostWithAuthor[];
      if (posts.length === 0) return [];

      const hiddenIds = new Set(((hiddenRes.data || []) as { post_id: string }[]).map((r) => r.post_id));
      const savedIds = new Set(((savesRes.data || []) as { post_id: string }[]).map((r) => r.post_id));
      const blockedIds = new Set(((blocksRes.data || []) as { blocked_id: string }[]).map((r) => r.blocked_id));
      const mutedIds = new Set(((mutesRes.data || []) as { muted_id: string }[]).map((r) => r.muted_id));

      const videos = posts.filter(
        (p) =>
          !!p.media_url &&
          !hiddenIds.has(p.id) &&
          !blockedIds.has(p.author_id) &&
          !mutedIds.has(p.author_id)
      );
      if (videos.length === 0) return [];

      const authorIds = [...new Set(videos.map((p) => p.author_id))];
      const [profilesRes, likesRes, mediaItemsMap] = await Promise.all([
        supabase.from('profiles').select('*').in('id', authorIds),
        user
          ? supabase.from('likes').select('post_id').eq('user_id', user.id).in('post_id', videos.map((p) => p.id))
          : empty,
        fetchMediaItems(videos.map((p) => p.id)),
      ]);
      const profiles = (profilesRes.data || []) as Profile[];
      const likes = (likesRes.data || []) as { post_id: string }[];

      const profileMap = new Map(profiles.map((p) => [p.id, p]));
      const likedIds = new Set(likes.map((l) => l.post_id));

      const enriched = videos.map((post) => ({
        ...post,
        author: profileMap.get(post.author_id) || ({
          id: post.author_id,
          username: 'member',
          display_name: 'Sanairo Member',
          avatar_url: null,
        } as Profile),
        is_liked_by_user: likedIds.has(post.id),
        is_saved_by_user: savedIds.has(post.id),
        media_items: mediaItemsMap.get(post.id),
      }));

      const myId = user?.id;
      const tier = (p: PostWithAuthor) =>
        p.author_id === myId ? 0 : followedIds.has(p.author_id) ? 1 : 2;
      // Stable sort keeps created_at order (already newest first) inside a tier.
      return enriched.sort((a, b) => tier(a) - tier(b));
    },
    staleTime: 30_000,
  });
}

// ============================================================================
// Saves, reposts, "not interested", reports
// ============================================================================

/** Update every cached copy of a post without a network round trip. */
function patchPostInCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: string,
  patch: (post: PostWithAuthor) => PostWithAuthor
) {
  for (const key of [['posts', 'feed'], ['posts', 'reels'], ['posts', 'saved'], ['saved-posts']]) {
    queryClient.setQueryData(key, (old: PostWithAuthor[] | undefined) =>
      old?.map((p) => (p.id === postId ? patch(p) : p))
    );
  }
}

export function useToggleSave() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, isSaved }: { postId: string; isSaved: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isSaved) {
        const { error } = await supabase
          .from('post_saves')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('post_saves')
          .insert({ post_id: postId, user_id: user.id });
        if (error) throw error;
      }
    },
    onMutate: async ({ postId, isSaved }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      patchPostInCaches(queryClient, postId, (p) => ({ ...p, is_saved_by_user: !isSaved }));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['saved-posts'] });
    },
  });
}

export function useToggleRepost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, isReposted }: { postId: string; isReposted: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isReposted) {
        const { error } = await supabase
          .from('post_reposts')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('post_reposts')
          .insert({ post_id: postId, user_id: user.id });
        if (error) throw error;
      }
    },
    onMutate: async ({ postId, isReposted }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      patchPostInCaches(queryClient, postId, (p) => ({ ...p, is_reposted_by_user: !isReposted }));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useHidePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: string) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('post_hidden')
        .upsert({ post_id: postId, user_id: user.id }, { onConflict: 'user_id,post_id' });
      if (error) throw error;
    },
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      queryClient.setQueryData(['posts', 'feed'], (old: PostWithAuthor[] | undefined) =>
        old?.filter((p) => p.id !== postId)
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useBlockUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ authorId }: { authorId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('user_blocks')
        .insert({ blocker_id: user.id, blocked_id: authorId });
      if (error && !/duplicate key/i.test(error.message)) throw error;
    },
    onMutate: async ({ authorId }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      queryClient.setQueryData(['posts', 'feed'], (old: PostWithAuthor[] | undefined) =>
        old?.filter((p) => p.author_id !== authorId)
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['stories'] });
    },
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, caption, contentTags }: { postId: string; caption: string; contentTags: string[] }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      // author_id in the filter: nobody can edit someone else's post, and a
      // missing row surfaces as an error instead of a silent no-op.
      const { error } = await supabase
        .from('posts')
        .update({ caption, content_tags: contentTags })
        .eq('id', postId)
        .eq('author_id', user.id)
        .select('id')
        .single();
      if (error) throw error;
    },
    onMutate: async ({ postId, caption, contentTags }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      patchPostInCaches(queryClient, postId, (p) => ({ ...p, caption, content_tags: contentTags }));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['saved-posts'] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId }: { postId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('posts')
        .delete()
        .eq('id', postId)
        .eq('author_id', user.id);
      if (error) throw error;
    },
    onMutate: async ({ postId }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      queryClient.setQueryData(['posts', 'feed'], (old: PostWithAuthor[] | undefined) =>
        old?.filter((p) => p.id !== postId)
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['saved-posts'] });
    },
  });
}

export function useUpdateStoryCaption() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ storyId, caption }: { storyId: string; caption: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('stories')
        .update({ caption: caption || null })
        .eq('id', storyId)
        .eq('author_id', user.id)
        .select('id')
        .single();
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] });
    },
  });
}

export function useDeleteStory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ storyId }: { storyId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('stories')
        .delete()
        .eq('id', storyId)
        .eq('author_id', user.id);
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] });
    },
  });
}

export function useReportPost() {
  return useMutation({
    mutationFn: async ({ postId, reason }: { postId: string; reason: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('post_reports')
        .insert({ post_id: postId, reporter_id: user.id, reason });
      // A duplicate report is not an error for the person reporting it.
      if (error && !/duplicate key/i.test(error.message)) throw error;
    },
  });
}

export function useSavedPosts() {
  return useQuery({
    queryKey: ['saved-posts'],
    queryFn: async (): Promise<PostWithAuthor[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: saves } = await supabase
        .from('post_saves')
        .select('post_id, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      const ids = (saves || []).map((s) => s.post_id);
      if (ids.length === 0) return [];

      const { data: posts } = await supabase
        .from('posts')
        .select('*')
        .eq('visibility', 'visible')
        .in('id', ids);
      if (!posts || posts.length === 0) return [];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .in('id', [...new Set(posts.map((p) => p.author_id))]);
      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

      const { data: likes } = await supabase
        .from('likes')
        .select('post_id')
        .eq('user_id', user.id)
        .in('post_id', posts.map((p) => p.id));
      const likedIds = new Set((likes || []).map((l) => l.post_id));

      // Keep the order the user saved them in.
      const order = new Map(ids.map((id, index) => [id, index]));
      const mediaItemsMap = await fetchMediaItems(posts.map((p) => p.id));

      return posts
        .map((post) => ({
          ...post,
          author: (profileMap.get(post.author_id) || {
            id: post.author_id,
            username: 'member',
            display_name: 'Sanairo Member',
            avatar_url: null,
          }) as Profile,
          is_liked_by_user: likedIds.has(post.id),
          is_saved_by_user: true,
          media_items: mediaItemsMap.get(post.id),
        }))
        .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    },
    staleTime: 30_000,
  });
}

// ============================================================================
// Post Mutations
// ============================================================================

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ caption, contentTags, mediaUrl, mediaType, frameUrls }: {
      caption: string;
      contentTags: string[];
      mediaUrl?: string;
      mediaType?: 'image' | 'video' | 'text';
      frameUrls?: string[];
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('posts')
        .insert({
          author_id: user.id,
          caption,
          content_tags: contentTags,
          media_url: mediaUrl,
          media_type: mediaType || (mediaUrl ? 'image' : 'text'),
          visibility: 'visible',
        })
        .select()
        .single();

      if (error) throw error;

      // Automatic content review runs in the background so publishing stays
      // instant even when a classifier is slow. When content is removed the
      // feed refreshes, the warning modal opens, and the session profile is
      // re-read so a third strike flips the app to the suspended screen.
      void moderatePost(data.id, frameUrls).then((moderation) => {
        if (moderation.pending) {
          // Media could not be judged automatically: the post is hidden until
          // a human reviews it, so tell the author instead of failing silently.
          queryClient.invalidateQueries({ queryKey: ['posts'] });
          useUIStore.getState().setReviewNotice(moderation.reason);
          return;
        }
        if (!moderation.flagged) return;
        queryClient.invalidateQueries({ queryKey: ['posts'] });
        useUIStore.getState().setContentWarning({
          count: moderation.warning_count,
          reason: moderation.reason,
          categories: moderation.categories,
          banned: moderation.banned,
        });
        void useAuthStore.getState().refreshProfile();
      });

      return { post: data };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, isLiked }: { postId: string; isLiked: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isLiked) {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('likes')
          .insert({ post_id: postId, user_id: user.id });
        if (error) throw error;
      }
    },
    onMutate: async ({ postId, isLiked }) => {
      await queryClient.cancelQueries({ queryKey: ['posts'] });
      const previous = queryClient.getQueryData(['posts', 'feed']);

      queryClient.setQueryData(['posts', 'feed'], (old: PostWithAuthor[] | undefined) =>
        old?.map(p =>
          p.id === postId
            ? { ...p, is_liked_by_user: !isLiked, like_count: p.like_count + (isLiked ? -1 : 1) }
            : p
        )
      );

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['posts', 'feed'], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

// ============================================================================
// Comments Query
// ============================================================================

export function usePostComments(postId: string | null) {
  return useQuery({
    queryKey: ['comments', postId],
    queryFn: async (): Promise<Comment[]> => {
      if (!postId) return [];

      const { data: { user } } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from('comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });

      if (error || !data || data.length === 0) return [];

      // Author profiles (name + avatar), so comments no longer render as
      // "Community Member" with a stock placeholder picture.
      const authorIds = [...new Set(data.map((c) => c.author_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .in('id', authorIds);

      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));

      // On my own posts, comments from people I restricted stay hidden from
      // everyone except their author (Instagram-style restrict).
      let visibleData = data;
      if (user) {
        const [{ data: postRow }, { data: restricts }] = await Promise.all([
          supabase.from('posts').select('author_id').eq('id', postId).maybeSingle(),
          supabase.from('user_restricts').select('restricted_id').eq('restricter_id', user.id),
        ]);
        if (postRow?.author_id === user.id && restricts && restricts.length > 0) {
          const restricted = new Set(restricts.map((r) => r.restricted_id));
          visibleData = data.filter((c) => c.author_id === user.id || !restricted.has(c.author_id));
        }
      }

      // Likes per comment.
      const commentIds = data.map((c) => c.id);
      const { data: likes } = await supabase
        .from('comment_likes')
        .select('comment_id, user_id')
        .in('comment_id', commentIds);

      const likeCounts = new Map<string, number>();
      const likedByMe = new Set<string>();
      for (const like of likes || []) {
        likeCounts.set(like.comment_id, (likeCounts.get(like.comment_id) || 0) + 1);
        if (user && like.user_id === user.id) likedByMe.add(like.comment_id);
      }

      return visibleData.map((c) => ({
        ...c,
        parent_id: c.parent_id ?? null,
        author: profileMap.get(c.author_id) ?? null,
        like_count: likeCounts.get(c.id) || 0,
        is_liked_by_user: likedByMe.has(c.id),
      }));
    },
    enabled: !!postId,
    staleTime: 10_000,
  });
}

export function useAddComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ postId, body, parentId }: { postId: string; body: string; parentId?: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('comments')
        .insert({
          post_id: postId,
          author_id: user.id,
          body,
          parent_id: parentId ?? null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['comments', variables.postId] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useToggleCommentLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ commentId, isLiked }: { commentId: string; postId: string; isLiked: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isLiked) {
        const { error } = await supabase
          .from('comment_likes')
          .delete()
          .eq('comment_id', commentId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('comment_likes')
          .insert({ comment_id: commentId, user_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['comments', variables.postId] });
    },
  });
}

// ============================================================================
// Stories (24h, Instagram-style)
// ============================================================================

export function useStories() {
  return useQuery({
    queryKey: ['stories'],
    queryFn: async (): Promise<Story[]> => {
      const { data, error } = await supabase
        .from('stories')
        .select('*')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: true });

      if (error || !data || data.length === 0) return [];

      const authorIds = [...new Set(data.map((s) => s.author_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .in('id', authorIds);

      const profileMap = new Map((profiles || []).map((p) => [p.id, p]));
      return data.map((s) => ({ ...s, author: profileMap.get(s.author_id) ?? null }));
    },
    staleTime: 30_000,
  });
}

export function useCreateStory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ mediaUrl, mediaType, caption }: { mediaUrl: string; mediaType: 'image' | 'video'; caption?: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('stories')
        .insert({
          author_id: user.id,
          media_url: mediaUrl,
          media_type: mediaType,
          caption: caption || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stories'] });
    },
  });
}

// ============================================================================
// Profile Query
// ============================================================================

export function useProfile(userId?: string) {
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: async (): Promise<Profile | null> => {
      if (!userId) {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return null;
        userId = user.id;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !data) return null;
      return data;
    },
    staleTime: 60_000,
  });
}

// ============================================================================
// Public profile (opened from a shared link)
// ============================================================================

export function useProfileByUsername(username: string | null) {
  return useQuery({
    queryKey: ['profile-username', username],
    enabled: !!username,
    queryFn: async (): Promise<Profile | null> => {
      if (!username) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', username)
        .maybeSingle();
      if (error || !data) return null;
      return data as Profile;
    },
    staleTime: 60_000,
  });
}

export function usePublicPosts(authorId: string | null | undefined) {
  return useQuery({
    queryKey: ['posts', 'author', authorId],
    enabled: !!authorId,
    queryFn: async (): Promise<PostWithAuthor[]> => {
      if (!authorId) return [];
      const { data: { user } } = await supabase.auth.getUser();

      const { data: posts } = await supabase
        .from('posts')
        .select('*')
        .eq('author_id', authorId)
        .eq('visibility', 'visible')
        .order('created_at', { ascending: false })
        .limit(30);

      if (!posts || posts.length === 0) return [];

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authorId)
        .single();

      let likedIds = new Set<string>();
      let savedIds = new Set<string>();
      if (user) {
        const [{ data: likes }, { data: saves }] = await Promise.all([
          supabase.from('likes').select('post_id').eq('user_id', user.id).in('post_id', posts.map((p) => p.id)),
          supabase.from('post_saves').select('post_id').eq('user_id', user.id).in('post_id', posts.map((p) => p.id)),
        ]);
        likedIds = new Set((likes || []).map((l) => l.post_id));
        savedIds = new Set((saves || []).map((s2) => s2.post_id));
      }

      const mediaItemsMap = await fetchMediaItems(posts.map((p) => p.id));

      return posts.map((post) => ({
        ...post,
        author: (profile || {
          id: post.author_id,
          username: 'member',
          display_name: 'Sanairo Member',
          avatar_url: null,
        }) as Profile,
        is_liked_by_user: likedIds.has(post.id),
        is_saved_by_user: savedIds.has(post.id),
        media_items: mediaItemsMap.get(post.id),
      }));
    },
    staleTime: 30_000,
  });
}

export function useFollowState(authorId: string | null | undefined) {
  return useQuery({
    queryKey: ['follow-state', authorId],
    enabled: !!authorId,
    queryFn: async (): Promise<{ isFollowing: boolean; followers: number; requested: boolean }> => {
      if (!authorId) return { isFollowing: false, followers: 0, requested: false };
      const { data: { user } } = await supabase.auth.getUser();

      const [{ count }, { data: mine }, { data: pending }] = await Promise.all([
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', authorId),
        user
          ? supabase
              .from('follows')
              .select('follower_id')
              .eq('follower_id', user.id)
              .eq('following_id', authorId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
        user && user.id !== authorId
          ? supabase
              .from('follow_requests')
              .select('requester_id')
              .eq('requester_id', user.id)
              .eq('target_id', authorId)
              .maybeSingle()
          : Promise.resolve({ data: null }),
      ]);

      return { isFollowing: !!mine, followers: count || 0, requested: !!pending };
    },
    staleTime: 30_000,
  });
}

export interface FollowRequestEntry {
  requester: Profile;
  created_at: string;
}

/** Pending follow requests addressed to the signed-in user (private accounts). */
export function useFollowRequests() {
  return useQuery({
    queryKey: ['follow-requests'],
    queryFn: async (): Promise<FollowRequestEntry[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: rows, error } = await supabase
        .from('follow_requests')
        .select('requester_id, created_at')
        .eq('target_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error || !rows || rows.length === 0) return [];
      const ids = rows.map((r: any) => r.requester_id);
      const { data: profiles } = await supabase.from('profiles').select('*').in('id', ids);
      const byId = new Map((profiles || []).map((p: any) => [p.id, p as Profile]));
      return rows
        .map((r: any) => {
          const requester = byId.get(r.requester_id);
          return requester ? { requester, created_at: r.created_at } : null;
        })
        .filter(Boolean) as FollowRequestEntry[];
    },
    staleTime: 15_000,
  });
}

export function useRespondFollowRequest() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requesterId, action }: { requesterId: string; action: 'accept' | 'decline' }) => {
      const { data, error } = await supabase.rpc(
        action === 'accept' ? 'accept_follow_request' : 'decline_follow_request',
        { p_requester: requesterId }
      );
      if (error) throw error;
      return { accepted: action === 'accept' && data === true };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['follow-requests'] });
      queryClient.invalidateQueries({ queryKey: ['follow-state'] });
      queryClient.invalidateQueries({ queryKey: ['follow-counts'] });
      queryClient.invalidateQueries({ queryKey: ['follow-list'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export interface FollowListEntry {
  profile: Profile;
  /** True when the signed-in user follows this person. */
  isFollowing: boolean;
  followedAt: string | null;
}

export function useFollowCounts(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['follow-counts', userId],
    enabled: !!userId,
    queryFn: async (): Promise<{ followers: number; following: number }> => {
      if (!userId) return { followers: 0, following: 0 };
      const [{ count: followers }, { count: following }] = await Promise.all([
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId),
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId),
      ]);
      return { followers: followers || 0, following: following || 0 };
    },
    staleTime: 30_000,
  });
}

export function useFollowList(userId: string | null | undefined, kind: 'followers' | 'following') {
  return useQuery({
    queryKey: ['follow-list', userId, kind],
    enabled: !!userId,
    queryFn: async (): Promise<FollowListEntry[]> => {
      if (!userId) return [];
      const { data: { user: me } } = await supabase.auth.getUser();

      const column = kind === 'followers' ? 'following_id' : 'follower_id';
      const otherColumn = kind === 'followers' ? 'follower_id' : 'following_id';
      const { data: rows } = await supabase
        .from('follows')
        .select(otherColumn + ', created_at')
        .eq(column, userId)
        .order('created_at', { ascending: false })
        .limit(200);
      if (!rows || rows.length === 0) return [];

      const ids = rows.map((r: any) => r[otherColumn]);
      const [{ data: profiles }, { data: myFollows }] = await Promise.all([
        supabase.from('profiles').select('*').in('id', ids),
        me
          ? supabase.from('follows').select('following_id').eq('follower_id', me.id).in('following_id', ids)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const profileMap = new Map((profiles || []).map((pr: any) => [pr.id, pr]));
      const followingSet = new Set((myFollows || []).map((f: any) => f.following_id));

      return rows
        .map((r: any) => {
          const profile = profileMap.get(r[otherColumn]);
          if (!profile) return null;
          return {
            profile: profile as Profile,
            isFollowing: followingSet.has(profile.id),
            followedAt: r.created_at,
          } as FollowListEntry;
        })
        .filter(Boolean) as FollowListEntry[];
    },
    staleTime: 30_000,
  });
}

export interface CreatorStats {
  followers: number;
  following: number;
  newFollowers30: number;
  posts: number;
  reels: number;
  stories: number;
  totalLikes: number;
  totalComments: number;
  likes30: number;
  comments30: number;
  /** Likes per day, oldest first, 30 entries. */
  dailyLikes: number[];
  postLikes: number;
  reelLikes: number;
  blockedCount: number;
  topPosts: { id: string; caption: string | null; media_url: string | null; media_type: string | null; like_count: number; comment_count: number; created_at: string }[];
}

export function useCreatorStats(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['creator-stats', userId],
    enabled: !!userId,
    queryFn: async (): Promise<CreatorStats> => {
      const empty: CreatorStats = {
        followers: 0, following: 0, newFollowers30: 0, posts: 0, reels: 0, stories: 0,
        totalLikes: 0, totalComments: 0, likes30: 0, comments30: 0,
        dailyLikes: Array(30).fill(0), postLikes: 0, reelLikes: 0, blockedCount: 0, topPosts: [],
      };
      if (!userId) return empty;

      const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const [{ data: myPosts }, { count: followers }, { count: following }, { count: newFollowers30 }, { count: stories }, { count: blockedCount }] =
        await Promise.all([
          supabase
            .from('posts')
            .select('id, caption, media_url, media_type, like_count, comment_count, created_at')
            .eq('author_id', userId)
            .order('created_at', { ascending: false })
            .limit(500),
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId),
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId),
          supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId).gte('created_at', since30),
          supabase.from('stories').select('*', { count: 'exact', head: true }).eq('author_id', userId),
          supabase.from('user_blocks').select('*', { count: 'exact', head: true }).eq('blocker_id', userId),
        ]);

      const posts = myPosts || [];
      const postIds = posts.map((pt) => pt.id);
      let likeRows: any[] = [];
      let commentRows: any[] = [];
      if (postIds.length > 0) {
        const [{ data: likes }, { data: comments }] = await Promise.all([
          supabase.from('likes').select('post_id, created_at').in('post_id', postIds).limit(5000),
          supabase.from('comments').select('created_at').in('post_id', postIds).gte('created_at', since30).limit(5000),
        ]);
        likeRows = likes || [];
        commentRows = comments || [];
      }

      const typeByPost = new Map(posts.map((pt) => [pt.id, pt.media_type]));
      let postLikes = 0;
      let reelLikes = 0;
      const dailyLikes = Array(30).fill(0);
      const now = Date.now();
      for (const l of likeRows) {
        if (typeByPost.get(l.post_id) === 'video') reelLikes++;
        else postLikes++;
        const dayIndex = Math.floor((now - new Date(l.created_at).getTime()) / (24 * 60 * 60 * 1000));
        if (dayIndex >= 0 && dayIndex < 30) dailyLikes[29 - dayIndex]++;
      }

      return {
        followers: followers || 0,
        following: following || 0,
        newFollowers30: newFollowers30 || 0,
        posts: posts.length,
        reels: posts.filter((pt) => pt.media_type === 'video').length,
        stories: stories || 0,
        totalLikes: posts.reduce((sum, pt) => sum + (pt.like_count || 0), 0),
        totalComments: posts.reduce((sum, pt) => sum + (pt.comment_count || 0), 0),
        likes30: likeRows.filter((l) => new Date(l.created_at).getTime() >= new Date(since30).getTime()).length,
        comments30: commentRows.length,
        dailyLikes,
        postLikes,
        reelLikes,
        blockedCount: blockedCount || 0,
        topPosts: [...posts]
          .sort((a, b) => (b.like_count || 0) + (b.comment_count || 0) - ((a.like_count || 0) + (a.comment_count || 0)))
          .slice(0, 12),
      };
    },
    staleTime: 30_000,
  });
}

export function useToggleFollow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      authorId,
      isFollowing,
      isRequested,
    }: {
      authorId: string;
      isFollowing: boolean;
      isRequested?: boolean;
    }): Promise<'following' | 'requested' | 'unfollowed' | 'cancelled'> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      if (user.id === authorId) throw new Error('You cannot follow yourself');

      if (isFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', authorId);
        if (error) throw error;
        return 'unfollowed';
      }
      if (isRequested) {
        // Cancel a pending request to a private account.
        const { error } = await supabase
          .from('follow_requests')
          .delete()
          .eq('requester_id', user.id)
          .eq('target_id', authorId);
        if (error) throw error;
        return 'cancelled';
      }
      // request_follow follows public accounts immediately and files a
      // pending request for private accounts.
      const { data, error } = await supabase.rpc('request_follow', { p_target: authorId });
      if (error) throw error;
      return data === 'requested' ? 'requested' : 'following';
    },
    onSettled: (_r, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['follow-state', vars.authorId] });
      queryClient.invalidateQueries({ queryKey: ['profile-search'] });
      queryClient.invalidateQueries({ queryKey: ['follow-requests'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['follow-counts'] });
      queryClient.invalidateQueries({ queryKey: ['follow-list'] });
      queryClient.invalidateQueries({ queryKey: ['creator-stats'] });
    },
  });
}

/** People to follow on the desktop right rail: newest members I do not follow. */
export interface FollowFlags {
  closeFriend: boolean;
  favorite: boolean;
  muted: boolean;
  restricted: boolean;
}

/** Close-friends / favorite / mute / restrict state for one author. */
export function useFollowFlags(authorId: string | null | undefined) {
  return useQuery({
    queryKey: ['follow-flags', authorId],
    enabled: !!authorId,
    queryFn: async (): Promise<FollowFlags> => {
      const empty: FollowFlags = { closeFriend: false, favorite: false, muted: false, restricted: false };
      if (!authorId) return empty;
      const { data: { user: me } } = await supabase.auth.getUser();
      if (!me || me.id === authorId) return empty;
      const [{ data: followRow }, { data: muteRow }, { data: restrictRow }] = await Promise.all([
        supabase.from('follows').select('is_close_friend, is_favorite').eq('follower_id', me.id).eq('following_id', authorId).maybeSingle(),
        supabase.from('user_mutes').select('muted_id').eq('muter_id', me.id).eq('muted_id', authorId).maybeSingle(),
        supabase.from('user_restricts').select('restricted_id').eq('restricter_id', me.id).eq('restricted_id', authorId).maybeSingle(),
      ]);
      return {
        closeFriend: !!followRow?.is_close_friend,
        favorite: !!followRow?.is_favorite,
        muted: !!muteRow,
        restricted: !!restrictRow,
      };
    },
    staleTime: 15_000,
  });
}

export function useSetFollowFlag() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ authorId, field, value }: { authorId: string; field: 'is_close_friend' | 'is_favorite'; value: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('follows')
        .update({ [field]: value })
        .eq('follower_id', user.id)
        .eq('following_id', authorId);
      if (error) throw error;
    },
    onSettled: (_r, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['follow-flags', vars.authorId] });
    },
  });
}

export function useToggleMute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ authorId, muted }: { authorId: string; muted: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      if (muted) {
        const { error } = await supabase.from('user_mutes').delete().eq('muter_id', user.id).eq('muted_id', authorId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('user_mutes').insert({ muter_id: user.id, muted_id: authorId });
        if (error && !/duplicate key/i.test(error.message)) throw error;
      }
    },
    onSettled: (_r, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['follow-flags', vars.authorId] });
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
  });
}

export function useToggleRestrict() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ authorId, restricted }: { authorId: string; restricted: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      if (restricted) {
        const { error } = await supabase.from('user_restricts').delete().eq('restricter_id', user.id).eq('restricted_id', authorId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('user_restricts').insert({ restricter_id: user.id, restricted_id: authorId });
        if (error && !/duplicate key/i.test(error.message)) throw error;
      }
    },
    onSettled: (_r, _e, vars) => {
      queryClient.invalidateQueries({ queryKey: ['follow-flags', vars.authorId] });
      queryClient.invalidateQueries({ queryKey: ['comments'] });
      queryClient.invalidateQueries({ queryKey: ['dm-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['dm-messages'] });
    },
  });
}

export function useSuggestedProfiles(limit = 5) {
  return useQuery({
    queryKey: ['suggested-profiles', limit],
    queryFn: async (): Promise<{ profile: Profile; isFollowing: boolean }[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const [{ data: profiles }, { data: follows }] = await Promise.all([
        supabase
          .from('profiles')
          .select('*')
          .neq('id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase.from('follows').select('following_id').eq('follower_id', user.id),
      ]);

      const following = new Set((follows || []).map((f) => f.following_id));
      return (profiles || [])
        .filter((p) => !following.has(p.id) && !p.is_internal)
        .slice(0, limit)
        .map((profile) => ({ profile: profile as Profile, isFollowing: false }));
    },
    staleTime: 60_000,
  });
}

// ============================================================================
// Communities Query
// ============================================================================

export function useCommunities() {
  return useQuery({
    queryKey: ['communities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('communities')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) return [];

      // Get member counts
      const communityIds = data.map(c => c.id);
      const { data: members } = await supabase
        .from('community_members')
        .select('community_id')
        .in('community_id', communityIds);

      const memberCounts = new Map<string, number>();
      members?.forEach(m => {
        memberCounts.set(m.community_id, (memberCounts.get(m.community_id) || 0) + 1);
      });

      // Check user membership
      const { data: { user } } = await supabase.auth.getUser();
      let userMemberships: Set<string> = new Set();
      if (user) {
        const { data: um } = await supabase
          .from('community_members')
          .select('community_id')
          .eq('user_id', user.id);
        userMemberships = new Set(um?.map(m => m.community_id) || []);
      }

      return data.map(c => ({
        ...c,
        member_count: memberCounts.get(c.id) || 0,
        is_joined: userMemberships.has(c.id),
      }));
    },
    staleTime: 30_000,
  });
}

export function useToggleJoinCommunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ communityId, isJoined }: { communityId: string; isJoined: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isJoined) {
        const { error } = await supabase
          .from('community_members')
          .delete()
          .eq('community_id', communityId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('community_members')
          .insert({ community_id: communityId, user_id: user.id });
        if (error) throw error;
      }
    },
    onMutate: async ({ communityId, isJoined }) => {
      await queryClient.cancelQueries({ queryKey: ['communities'] });
      const previous = queryClient.getQueryData(['communities']);

      queryClient.setQueryData(['communities'], (old: any[] | undefined) =>
        old?.map(c =>
          c.id === communityId
            ? { ...c, is_joined: !isJoined, member_count: c.member_count + (isJoined ? -1 : 1) }
            : c
        )
      );

      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['communities'], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
    },
  });
}

// ============================================================================
// Events Query
// ============================================================================

export function useEvents() {
  return useQuery({
    queryKey: ['events'],
    queryFn: async (): Promise<EventWithRSVP[]> => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('starts_at', { ascending: true });

      if (error || !data) return [];

      const eventIds = data.map((e) => e.id);
      const { data: tickets } = await supabase
        .from('event_tickets')
        .select('*')
        .in('event_id', eventIds);

      const counts = new Map<string, number>();
      const mine = new Map<string, EventTicket>();
      const { data: { user } } = await supabase.auth.getUser();
      for (const t of tickets || []) {
        counts.set(t.event_id, (counts.get(t.event_id) || 0) + 1);
        if (user && t.user_id === user.id) mine.set(t.event_id, t as EventTicket);
      }

      const hostIds = [...new Set(data.map((e) => e.created_by).filter(Boolean))] as string[];
      const communityIds = [...new Set(data.map((e) => e.community_id).filter(Boolean))] as string[];

      const [{ data: hosts }, { data: communities }] = await Promise.all([
        hostIds.length
          ? supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', hostIds)
          : Promise.resolve({ data: [] as any[] }),
        communityIds.length
          ? supabase.from('communities').select('id, name').in('id', communityIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const hostMap = new Map((hosts || []).map((h: any) => [h.id, h]));
      const communityMap = new Map((communities || []).map((c: any) => [c.id, c]));

      return data.map((e) => ({
        ...e,
        rsvp_count: counts.get(e.id) || 0,
        my_ticket: mine.get(e.id) || null,
        host: e.created_by ? hostMap.get(e.created_by) || null : null,
        community: e.community_id ? communityMap.get(e.community_id) || null : null,
        user_rsvp: mine.has(e.id) ? 'going' : undefined,
      }));
    },
    staleTime: 30_000,
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      title: string;
      description: string;
      startsAt: string;
      endsAt: string | null;
      location: string;
      address: string;
      isOnline: boolean;
      coverUrl: string | null;
      capacity: number | null;
      communityId: string | null;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('events')
        .insert({
          title: input.title,
          description: input.description,
          starts_at: input.startsAt,
          ends_at: input.endsAt,
          location: input.isOnline ? 'Online' : input.location,
          address: input.address || null,
          is_online: input.isOnline,
          cover_url: input.coverUrl,
          capacity: input.capacity,
          community_id: input.communityId,
          created_by: user.id,
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as Event;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

/** RSVP: creates the ticket that is also the QR entry pass. */
export function useRsvpEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventId, capacity, sold }: { eventId: string; capacity?: number | null; sold?: number }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      if (capacity && sold !== undefined && sold >= capacity) {
        throw new Error('This event is full');
      }

      const { data, error } = await supabase
        .from('event_tickets')
        .insert({ event_id: eventId, user_id: user.id })
        .select('*')
        .single();
      if (error) throw error;

      // Keep the older RSVP table in step so existing counts stay truthful.
      await supabase
        .from('event_rsvps')
        .upsert({ event_id: eventId, user_id: user.id, status: 'going' }, { onConflict: 'event_id,user_id' });

      return data as EventTicket;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event-tickets'] });
    },
  });
}

export function useCancelTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventId }: { eventId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('event_tickets')
        .delete()
        .eq('event_id', eventId)
        .eq('user_id', user.id);
      if (error) throw error;
      await supabase.from('event_rsvps').delete().eq('event_id', eventId).eq('user_id', user.id);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['event-tickets'] });
    },
  });
}

export function useEventTickets(eventId: string | null) {
  return useQuery({
    queryKey: ['event-tickets', eventId],
    enabled: !!eventId,
    queryFn: async (): Promise<EventAttendee[]> => {
      if (!eventId) return [];
      const { data, error } = await supabase
        .from('event_tickets')
        .select('*')
        .eq('event_id', eventId)
        .order('created_at', { ascending: true });
      if (error || !data) return [];

      const ids = [...new Set(data.map((t) => t.user_id))];
      const { data: profiles } = ids.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', ids)
        : { data: [] as any[] };
      const map = new Map((profiles || []).map((p: any) => [p.id, p]));

      return data.map((t) => ({ ...(t as EventTicket), profile: map.get(t.user_id) || null }));
    },
    staleTime: 15_000,
  });
}

/** Host check-in: accepts the short code (typed or from a scanned QR). */
export function useCheckInTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventId, code }: { eventId: string; code: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const clean = code.trim().toUpperCase();
      const { data: ticket, error } = await supabase
        .from('event_tickets')
        .select('*')
        .eq('event_id', eventId)
        .eq('code', clean)
        .maybeSingle();

      if (error) throw error;
      if (!ticket) throw new Error('No ticket matches that code');
      if (ticket.status === 'checked_in') throw new Error('That ticket was already checked in');

      const { error: updErr } = await supabase
        .from('event_tickets')
        .update({ status: 'checked_in', checked_in_at: new Date().toISOString(), checked_in_by: user.id })
        .eq('id', ticket.id);
      if (updErr) throw updErr;
      return ticket.id as string;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['event-tickets'] });
    },
  });
}

export function useRemoveAttendee() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ ticketId }: { ticketId: string }) => {
      const { error } = await supabase.from('event_tickets').delete().eq('id', ticketId);
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['event-tickets'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

// ============================================================================
// Community groups
// ============================================================================

export function useCreateCommunity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { name: string; description: string; category: string; coverUrl: string | null }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data, error } = await supabase
        .from('communities')
        .insert({
          name: input.name,
          description: input.description,
          category: input.category || null,
          cover_url: input.coverUrl,
          created_by: user.id,
        })
        .select('*')
        .single();
      if (error) throw error;

      // The creator is the first member, otherwise they cannot post in their own group.
      await supabase
        .from('community_members')
        .insert({ community_id: data.id, user_id: user.id, role: 'owner' })
        .select('community_id');

      return data as Community;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['communities'] });
    },
  });
}

export function useCommunityPosts(communityId: string | null) {
  return useQuery({
    queryKey: ['community-posts', communityId],
    enabled: !!communityId,
    queryFn: async (): Promise<CommunityPostWithAuthor[]> => {
      if (!communityId) return [];
      const { data, error } = await supabase
        .from('community_posts')
        .select('*')
        .eq('community_id', communityId)
        .order('created_at', { ascending: true })
        .limit(100);
      if (error || !data) return [];

      const ids = [...new Set(data.map((p) => p.author_id))];
      const { data: profiles } = ids.length
        ? await supabase.from('profiles').select('id, username, display_name, avatar_url').in('id', ids)
        : { data: [] as any[] };
      const map = new Map((profiles || []).map((p: any) => [p.id, p]));

      return data.map((p) => ({ ...(p as CommunityPost), author: map.get(p.author_id) || null }));
    },
    staleTime: 15_000,
  });
}

export function usePostCommunityMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ communityId, body }: { communityId: string; body: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');
      const { error } = await supabase
        .from('community_posts')
        .insert({ community_id: communityId, author_id: user.id, body: body.trim() });
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });
}

// ============================================================================
// Courses Query
// ============================================================================

export function useCourses() {
  return useQuery({
    queryKey: ['courses'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data) return [];

      // Get lesson counts and progress
      const courseIds = data.map(c => c.id);
      const { data: lessons } = await supabase
        .from('lessons')
        .select('id, course_id')
        .in('course_id', courseIds);

      const lessonCounts = new Map<string, number>();
      lessons?.forEach(l => {
        lessonCounts.set(l.course_id, (lessonCounts.get(l.course_id) || 0) + 1);
      });

      // Get user progress
      const { data: { user } } = await supabase.auth.getUser();
      let completedCounts = new Map<string, number>();
      if (user) {
        const lessonIds = lessons?.map(l => l.id) || [];
        if (lessonIds.length > 0) {
          const { data: progress } = await supabase
            .from('course_progress')
            .select('lesson_id')
            .eq('user_id', user.id)
            .eq('completed', true)
            .in('lesson_id', lessonIds);

          progress?.forEach(p => {
            const lesson = lessons?.find(l => l.id === p.lesson_id);
            if (lesson) {
              completedCounts.set(lesson.course_id, (completedCounts.get(lesson.course_id) || 0) + 1);
            }
          });
        }
      }

      return data.map(c => ({
        ...c,
        total_lessons: lessonCounts.get(c.id) || 0,
        completed_lessons: completedCounts.get(c.id) || 0,
      }));
    },
    staleTime: 30_000,
  });
}

// ============================================================================
// Notifications Query
// ============================================================================

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error || !data) return [];
      return data;
    },
    staleTime: 10_000,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);
      if (error) throw error;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

// ============================================================================
// Events RSVP
// ============================================================================

export function useToggleRSVP() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ eventId, isGoing }: { eventId: string; isGoing: boolean }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (isGoing) {
        const { error } = await supabase
          .from('event_rsvps')
          .delete()
          .eq('event_id', eventId)
          .eq('user_id', user.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('event_rsvps')
          .upsert({ event_id: eventId, user_id: user.id, status: 'going' });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

// ============================================================================
// Course Progress
// ============================================================================

export function useCompleteLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ lessonId }: { lessonId: string }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase
        .from('course_progress')
        .upsert({ user_id: user.id, lesson_id: lessonId, completed: true, completed_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

/** Lessons for a course with the current user's completion flags */
export function useLessons(courseId: string | null) {
  return useQuery({
    queryKey: ['lessons', courseId],
    queryFn: async () => {
      if (!courseId) return [];
      const { data: { user } } = await supabase.auth.getUser();

      const { data: lessons } = await supabase
        .from('lessons')
        .select('id, course_id, title, content_url, order_index')
        .eq('course_id', courseId)
        .order('order_index', { ascending: true });
      if (!lessons || lessons.length === 0) return [];

      let completedIds = new Set<string>();
      if (user) {
        const { data: progress } = await supabase
          .from('course_progress')
          .select('lesson_id')
          .eq('user_id', user.id)
          .eq('completed', true);
        completedIds = new Set(progress?.map(p => p.lesson_id) || []);
      }
      return lessons.map(l => ({ ...l, completed: completedIds.has(l.id) }));
    },
    enabled: !!courseId,
  });
}

/** Next incomplete lesson for a course — used by CoursesView "complete lesson" */
export function useNextLesson(courseId: string | null) {
  return useQuery({
    queryKey: ['lessons', 'next', courseId],
    queryFn: async () => {
      if (!courseId) return null;
      const { data: { user } } = await supabase.auth.getUser();

      const { data: lessons } = await supabase
        .from('lessons')
        .select('id, course_id, title, order_index')
        .eq('course_id', courseId)
        .order('order_index', { ascending: true });
      if (!lessons || lessons.length === 0) return null;

      let completedIds = new Set<string>();
      if (user) {
        const { data: progress } = await supabase
          .from('course_progress')
          .select('lesson_id')
          .eq('user_id', user.id)
          .eq('completed', true);
        completedIds = new Set(progress?.map(p => p.lesson_id) || []);
      }
      return lessons.find(l => !completedIds.has(l.id)) || null;
    },
    enabled: !!courseId,
  });
}

// ============================================================================
// Growth Circles (people you follow) — backs the stories row on the feed
// ============================================================================

export interface GrowthCircle {
  id: string;
  username: string;
  avatar_url: string | null;
}

export function useGrowthCircles() {
  return useQuery({
    queryKey: ['growth_circles'],
    queryFn: async (): Promise<GrowthCircle[]> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data: follows } = await supabase
        .from('follows')
        .select('following_id')
        .eq('follower_id', user.id);
      const ids = (follows || []).map(f => f.following_id);
      if (ids.length === 0) return [];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', ids)
        .eq('is_internal', false);

      return (profiles || []) as GrowthCircle[];
    },
    staleTime: 60_000,
  });
}


// ============================================================================
// Usernames + People search (Explore)
// ============================================================================

/** True when no other profile owns this handle (case-insensitive). */
export async function isUsernameAvailable(username: string, exceptUserId?: string): Promise<boolean> {
  let query = supabase
    .from('profiles')
    .select('id')
    .ilike('username', username.trim().toLowerCase())
    .limit(2);
  if (exceptUserId) query = query.neq('id', exceptUserId);
  const { data, error } = await query;
  if (error) throw error;
  return (data || []).length === 0;
}

export interface PeopleSearchResult {
  profile: Profile;
  isFollowing: boolean;
  isRequested: boolean;
}

/**
 * Find people on Sanairo by @username, display name or bio. Internal system
 * accounts are never listed; the viewer is excluded so every row can be
 * followed.
 */
export function useProfileSearch(search: string) {
  const userId = useAuthStore((s) => s.user?.id);
  const cleaned = search
    .trim()
    .replace(/^@+/, '')
    .replace(/[%,()\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return useQuery({
    queryKey: ['profile-search', userId, cleaned.toLowerCase()],
    enabled: !!userId,
    queryFn: async (): Promise<PeopleSearchResult[]> => {
      let query = supabase
        .from('profiles')
        .select('*')
        .eq('is_internal', false)
        .neq('id', userId!)
        .order('username', { ascending: true })
        .limit(50);
      if (cleaned) {
        query = query.or(
          `username.ilike.%${cleaned}%,display_name.ilike.%${cleaned}%,bio.ilike.%${cleaned}%`,
        );
      }
      const [{ data: profiles, error }, { data: follows }, { data: requests }] = await Promise.all([
        query,
        supabase.from('follows').select('following_id').eq('follower_id', userId!),
        supabase.from('follow_requests').select('target_id').eq('requester_id', userId!),
      ]);
      if (error) throw error;
      const following = new Set((follows || []).map((f) => f.following_id as string));
      const requested = new Set((requests || []).map((r) => r.target_id as string));
      return ((profiles || []) as Profile[]).map((profile) => ({
        profile,
        isFollowing: following.has(profile.id),
        isRequested: requested.has(profile.id),
      }));
    },
    staleTime: 15_000,
  });
}
