export * from '../../lib/types';
import { Post, Profile, Course, Community, Event, Notification } from '../../lib/types';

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
}

export interface CommunityWithMemberCount extends Community {
  member_count: number;
  is_joined?: boolean;
}

export interface EventWithRSVP extends Event {
  rsvp_count: number;
  user_rsvp?: 'going' | 'interested' | 'cancelled';
}

export interface CourseWithLessons extends Course {
  total_lessons: number;
  completed_lessons: number;
}

