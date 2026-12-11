export * from '../../lib/types';
import { Post, Profile, Course, Community, Event, EventTicket, Notification } from '../../lib/types';

export type TabType = 'feed' | 'discover' | 'create' | 'focus' | 'reels' | 'profile';

export interface GrowthCircleFriend {
  id: string;
  username: string;
  avatar_url: string;
  active_course: string;
  streak_days: number;
  has_unseen: boolean;
}

export interface PostWithAuthor extends Post {
  author: Profile;
  is_liked_by_user?: boolean;
  is_saved_by_user?: boolean;
  is_reposted_by_user?: boolean;
  /** Someone the viewer follows reposted this; null when it is the original. */
  reposted_by?: { id: string; username: string } | null;
  /** All media in a carousel post (first item mirrors media_url). */
  media_items?: { url: string; media_type: string | null }[];
}

export interface CommunityWithMemberCount extends Community {
  member_count: number;
  is_joined?: boolean;
}

export interface EventWithRSVP extends Event {
  rsvp_count: number;
  user_rsvp?: 'going' | 'interested' | 'cancelled';
  /** The viewer's ticket, when they have one. */
  my_ticket?: EventTicket | null;
  host?: { id: string; username: string; display_name: string | null; avatar_url: string | null } | null;
  community?: { id: string; name: string } | null;
}

export interface EventAttendee extends EventTicket {
  profile: { id: string; username: string; display_name: string | null; avatar_url: string | null } | null;
}

export interface CommunityPostWithAuthor {
  id: string;
  community_id: string;
  author_id: string;
  body: string;
  created_at: string;
  author?: { id: string; username: string; display_name: string | null; avatar_url: string | null } | null;
}

export interface CourseWithLessons extends Course {
  total_lessons: number;
  completed_lessons: number;
}

