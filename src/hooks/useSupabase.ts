import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabase';
import { Profile, Comment, Story } from '../../lib/types';
import { PostWithAuthor } from '../types';
import { moderatePost } from '../lib/moderation';
import { useUIStore } from '../stores/useUIStore';
import { useAuthStore } from '../stores/useAuthStore';

// ============================================================================
// Posts Query
// ============================================================================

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

      // Fetch author profiles
      const authorIds = [...new Set(posts.map(p => p.author_id))];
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
        .in('post_id', posts.map(p => p.id));

      const likedPostIds = new Set(likes?.map(l => l.post_id) || []);

      return posts.map(post => ({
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
      }));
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

      return data.map((c) => ({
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
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('starts_at', { ascending: true });

      if (error || !data) return [];

      // Get RSVP counts
      const eventIds = data.map(e => e.id);
      const { data: rsvps } = await supabase
        .from('event_rsvps')
        .select('event_id, status')
        .in('event_id', eventIds);

      const rsvpCounts = new Map<string, number>();
      rsvps?.forEach(r => {
        if (r.status === 'going') {
          rsvpCounts.set(r.event_id, (rsvpCounts.get(r.event_id) || 0) + 1);
        }
      });

      // Check user RSVP
      const { data: { user } } = await supabase.auth.getUser();
      let userRsvps: Map<string, string> = new Map();
      if (user) {
        const { data: ur } = await supabase
          .from('event_rsvps')
          .select('event_id, status')
          .eq('user_id', user.id);
        ur?.forEach(r => userRsvps.set(r.event_id, r.status));
      }

      return data.map(e => ({
        ...e,
        rsvp_count: rsvpCounts.get(e.id) || 0,
        user_rsvp: userRsvps.get(e.id) as 'going' | 'interested' | 'cancelled' | undefined,
      }));
    },
    staleTime: 30_000,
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
// Focus Sessions Query
// ============================================================================

export function useFocusSessions() {
  return useQuery({
    queryKey: ['focus_sessions'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const { data, error } = await supabase
        .from('focus_sessions')
        .select('*')
        .eq('user_id', user.id)
        .gte('started_at', weekAgo)
        .order('started_at', { ascending: false });

      if (error || !data) return [];
      return data;
    },
    staleTime: 30_000,
  });
}

/** Persist a completed focus session and refresh stats */
export function useSaveFocusSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      sessionType,
      startedAt,
      durationSeconds,
    }: {
      sessionType: 'pomodoro' | 'deep_work' | 'app_limit';
      startedAt: string;
      durationSeconds: number;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error } = await supabase.from('focus_sessions').insert({
        user_id: user.id,
        started_at: startedAt,
        ended_at: new Date().toISOString(),
        duration_seconds: durationSeconds,
        session_type: sessionType,
        completed: true,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus_sessions'] });
    },
  });
}

export interface FocusStats {
  minutesToday: number;
  sessionsToday: number;
  streakDays: number;
}

/**
 * Real focus stats derived from focus_sessions (last 90 days):
 * minutes/sessions today + consecutive-day streak ending today or yesterday.
 */
export function useFocusStats() {
  return useQuery({
    queryKey: ['focus_stats'],
    queryFn: async (): Promise<FocusStats> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { minutesToday: 0, sessionsToday: 0, streakDays: 0 };

      const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from('focus_sessions')
        .select('started_at, duration_seconds, completed')
        .eq('user_id', user.id)
        .gte('started_at', since)
        .eq('completed', true);

      const rows = data || [];
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);

      let minutesToday = 0;
      let sessionsToday = 0;
      const dayKeys = new Set<string>();

      for (const r of rows) {
        const d = new Date(r.started_at);
        const dayKey = d.toDateString();
        dayKeys.add(dayKey);
        if (d >= startOfToday) {
          sessionsToday += 1;
          minutesToday += Math.round((r.duration_seconds || 0) / 60);
        }
      }

      // Streak: walk back from today (or yesterday if today has no session yet)
      let streakDays = 0;
      const cursor = new Date(startOfToday);
      if (!dayKeys.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
      while (dayKeys.has(cursor.toDateString())) {
        streakDays += 1;
        cursor.setDate(cursor.getDate() - 1);
      }

      return { minutesToday, sessionsToday, streakDays };
    },
    staleTime: 30_000,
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
// Habit Nudges — recorded via the `habit-engine` Edge Function
// (habit_interventions is service-role write by design; no client INSERT policy)
// ============================================================================

type NudgeTrigger = 'scroll_time_exceeded' | 'late_night_usage' | 'break_reminder';
type NudgeResponse = 'nudged' | 'dismissed' | 'session_ended';

async function callHabitEngine<T>(body: Record<string, unknown>): Promise<T | null> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return null;

  const res = await fetch(`${supabaseUrl}/functions/v1/habit-engine`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
      apikey: supabaseAnonKey,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  return res.json();
}

/** Report a nudge the UI just displayed; returns its intervention id. */
export function useRecordNudge() {
  return useMutation({
    mutationFn: async (triggerType: NudgeTrigger) => {
      const data = await callHabitEngine<{ intervention_id: string | null }>({
        action: 'record_nudge',
        trigger_type: triggerType,
      });
      return data?.intervention_id ?? null;
    },
  });
}

/** Report how the user answered a nudge (dismissed vs. started focusing). */
export function useRespondNudge() {
  return useMutation({
    mutationFn: async ({
      interventionId,
      response,
    }: {
      interventionId: string;
      response: NudgeResponse;
    }) => {
      await callHabitEngine({
        action: 'respond_nudge',
        intervention_id: interventionId,
        response,
      });
    },
  });
}
