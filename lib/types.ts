// ============================================================================
// Sanairo — Database Types
// Generated: supabase gen types typescript --local > lib/types.ts
// Manual placeholder until Supabase project is linked
// ============================================================================

export type UserRole = "user" | "moderator" | "admin";
export type MediaType = "image" | "video" | "text";
export type PostVisibility = "visible" | "flagged" | "removed";
export type SessionType = "pomodoro" | "deep_work" | "app_limit";
export type HabitTrigger = "scroll_time_exceeded" | "late_night_usage" | "break_reminder";
export type HabitAction = "nudged" | "dismissed" | "session_ended";
export type CourseDifficulty = "beginner" | "intermediate" | "advanced" | "premium";
export type CommunityRole = "member" | "moderator" | "owner";
export type RSVPStatus = "going" | "interested" | "cancelled";
export type SubscriptionTier = "free" | "premium";
export type SubscriptionProvider = "razorpay" | "stripe";
export type SubscriptionStatus = "active" | "cancelled" | "past_due";
export type AdPlacement = "in_feed" | "priority";
export type ModerationStatus = "pending" | "approved" | "removed";
export type NotificationType = "like" | "comment" | "follow" | "habit_nudge" | "event_reminder" | "course_update" | "community_invite";

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  interests: string[] | null;
  role: UserRole;
  productivity_goal: string | null;
  is_internal: boolean;
  /** When true, only accepted followers can see this account's posts and stories. */
  is_private?: boolean;
  warning_count: number;
  is_banned: boolean;
  created_at: string;
  updated_at: string;
}

export interface Follow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

export interface Post {
  id: string;
  author_id: string;
  media_url: string | null;
  media_type: MediaType | null;
  caption: string | null;
  content_tags: string[] | null;
  visibility: PostVisibility;
  like_count: number;
  comment_count: number;
  created_at: string;
}

export interface Comment {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  parent_id: string | null;
  created_at: string;
  /** Joined from profiles so the sheet shows the real name + avatar. */
  author?: Pick<Profile, 'id' | 'username' | 'avatar_url' | 'display_name'> | null;
  like_count?: number;
  is_liked_by_user?: boolean;
}

export interface CommentLike {
  comment_id: string;
  user_id: string;
  created_at: string;
}

export interface Story {
  id: string;
  author_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  caption: string | null;
  created_at: string;
  expires_at: string;
  author?: Pick<Profile, 'id' | 'username' | 'avatar_url' | 'display_name'> | null;
}

export interface Like {
  post_id: string;
  user_id: string;
  created_at: string;
}

export interface FeedCache {
  user_id: string;
  post_id: string;
  rank_score: number;
  generated_at: string;
}

export interface FocusSession {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number | null;
  session_type: SessionType | null;
  completed: boolean;
}

export interface HabitIntervention {
  id: string;
  user_id: string;
  trigger_type: HabitTrigger | null;
  triggered_at: string;
  action_taken: HabitAction | null;
  responded: boolean;
}

export interface Course {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  difficulty: CourseDifficulty;
  created_at: string;
}

export interface Lesson {
  id: string;
  course_id: string;
  title: string | null;
  content_url: string | null;
  order_index: number | null;
}

export interface CourseProgress {
  user_id: string;
  lesson_id: string;
  completed: boolean;
  completed_at: string | null;
}

export interface Conversation {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface ConversationParticipant {
  conversation_id: string;
  user_id: string;
  last_read_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface Community {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  cover_url: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CommunityMember {
  community_id: string;
  user_id: string;
  role: CommunityRole;
  joined_at: string;
}

export interface Event {
  id: string;
  community_id: string | null;
  title: string;
  description: string | null;
  location: string | null;
  address: string | null;
  cover_url: string | null;
  capacity: number | null;
  visibility: string;
  is_online: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_by: string | null;
  created_at: string | null;
}

export interface EventTicket {
  id: string;
  event_id: string;
  user_id: string;
  /** Short code, also the QR payload. Shown to the attendee and scanned by the host. */
  code: string;
  status: 'valid' | 'checked_in' | 'cancelled';
  checked_in_at: string | null;
  checked_in_by: string | null;
  created_at: string;
}

export interface CommunityPost {
  id: string;
  community_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

export interface EventRSVP {
  event_id: string;
  user_id: string;
  status: RSVPStatus;
}

export interface Subscription {
  user_id: string;
  tier: SubscriptionTier;
  provider: SubscriptionProvider | null;
  provider_sub_id: string | null;
  status: SubscriptionStatus | null;
  current_period_end: string | null;
}

export interface AdCampaign {
  id: string;
  advertiser_name: string | null;
  placement_type: AdPlacement | null;
  creative_url: string | null;
  target_interests: string[] | null;
  budget: number | null;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
}

export interface AffiliateLink {
  id: string;
  partner_name: string | null;
  target_url: string | null;
  commission_rate: number | null;
  created_at: string;
}

export interface AffiliateClick {
  id: string;
  affiliate_link_id: string;
  user_id: string | null;
  clicked_at: string;
}

export interface ModerationQueue {
  id: string;
  content_type: "post" | "comment" | null;
  content_id: string | null;
  reason: string | null;
  status: ModerationStatus;
  reviewed_by: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType | null;
  payload: Record<string, unknown> | null;
  read: boolean;
  created_at: string;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface FeedItem {
  type: "post" | "ad";
  data: Post | AdCampaign;
}

export interface FeedResponse {
  posts: FeedItem[];
  page: number;
  has_more: boolean;
}

export interface HabitStats {
  total_focus_minutes: number;
  completed_sessions: number;
  nudges_received: number;
  nudges_accepted: number;
  acceptance_rate: number;
}


