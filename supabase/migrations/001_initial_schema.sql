-- ============================================================================
-- Sanairo — Initial Database Schema
-- Supabase Postgres with Row Level Security
-- ============================================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. IDENTITY & AUTH
-- ============================================================================

-- Profiles table (extends auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  interests text[],
  role text default 'user' check (role in ('user', 'moderator', 'admin')),
  productivity_goal text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Follows (social graph)
create table public.follows (
  follower_id uuid references public.profiles(id) on delete cascade,
  following_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (follower_id, following_id),
  check (follower_id != following_id)
);

-- ============================================================================
-- 2. CONTENT & FEED
-- ============================================================================

-- Posts
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.profiles(id) on delete cascade,
  media_url text,
  media_type text check (media_type in ('image', 'video', 'text')),
  caption text,
  content_tags text[],
  visibility text default 'visible' check (visibility in ('visible', 'flagged', 'removed')),
  like_count int default 0,
  comment_count int default 0,
  created_at timestamptz default now()
);

-- Comments
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade,
  author_id uuid references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

-- Likes
create table public.likes (
  post_id uuid references public.posts(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

-- Feed cache (pre-computed rankings per user)
create table public.feed_cache (
  user_id uuid references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  rank_score numeric,
  generated_at timestamptz default now(),
  primary key (user_id, post_id)
);

-- ============================================================================
-- 3. PRODUCTIVITY & HABIT SYSTEM
-- ============================================================================

-- Focus sessions (Pomodoro / deep work timers)
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  duration_seconds int,
  session_type text check (session_type in ('pomodoro', 'deep_work', 'app_limit')),
  completed boolean default false
);

-- Habit interventions (nudges triggered by usage patterns)
create table public.habit_interventions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  trigger_type text check (trigger_type in ('scroll_time_exceeded', 'late_night_usage', 'break_reminder')),
  triggered_at timestamptz default now(),
  action_taken text check (action_taken in ('nudged', 'dismissed', 'session_ended')),
  responded boolean default false
);

-- ============================================================================
-- 4. COURSES & BRAIN GAMES
-- ============================================================================

-- Courses
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  category text,
  difficulty text default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced', 'premium')),
  created_at timestamptz default now()
);

-- Lessons (course content)
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete cascade,
  title text,
  content_url text,
  order_index int
);

-- Course progress (per-user per-lesson tracking)
create table public.course_progress (
  user_id uuid references public.profiles(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete cascade,
  completed boolean default false,
  completed_at timestamptz,
  primary key (user_id, lesson_id)
);

-- Brain games catalog
create table public.brain_games (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  game_type text check (game_type in ('memory', 'logic', 'speed'))
);

-- Game scores (server-validated via Edge Function)
create table public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  game_id uuid references public.brain_games(id) on delete cascade,
  score int,
  played_at timestamptz default now()
);

-- ============================================================================
-- 5. COMMUNITIES & EVENTS
-- ============================================================================

-- Communities
create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text,
  cover_url text,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

-- Community members
create table public.community_members (
  community_id uuid references public.communities(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text default 'member' check (role in ('member', 'moderator', 'owner')),
  joined_at timestamptz default now(),
  primary key (community_id, user_id)
);

-- Events
create table public.events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid references public.communities(id) on delete set null,
  title text not null,
  description text,
  location text,
  is_online boolean default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id)
);

-- Event RSVPs
create table public.event_rsvps (
  event_id uuid references public.events(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  status text default 'going' check (status in ('going', 'interested', 'cancelled')),
  primary key (event_id, user_id)
);

-- ============================================================================
-- 6. MONETIZATION
-- ============================================================================

-- Subscriptions
create table public.subscriptions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tier text default 'free' check (tier in ('free', 'premium')),
  provider text check (provider in ('razorpay', 'stripe')),
  provider_sub_id text,
  status text check (status in ('active', 'cancelled', 'past_due')),
  current_period_end timestamptz
);

-- Ad campaigns
create table public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_name text,
  placement_type text check (placement_type in ('in_feed', 'priority')),
  creative_url text,
  target_interests text[],
  budget numeric,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean default true
);

-- Affiliate links
create table public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  partner_name text,
  target_url text,
  commission_rate numeric,
  created_at timestamptz default now()
);

-- Affiliate click tracking
create table public.affiliate_clicks (
  id uuid primary key default gen_random_uuid(),
  affiliate_link_id uuid references public.affiliate_links(id) on delete cascade,
  user_id uuid references public.profiles(id),
  clicked_at timestamptz default now()
);

-- ============================================================================
-- 7. MODERATION & NOTIFICATIONS
-- ============================================================================

-- Moderation queue
create table public.moderation_queue (
  id uuid primary key default gen_random_uuid(),
  content_type text check (content_type in ('post', 'comment')),
  content_id uuid,
  reason text,
  status text default 'pending' check (status in ('pending', 'approved', 'removed')),
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

-- Notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  type text check (type in ('like', 'comment', 'follow', 'habit_nudge', 'event_reminder', 'course_update', 'community_invite')),
  payload jsonb,
  read boolean default false,
  created_at timestamptz default now()
);

-- ============================================================================
-- 8. INDEXES
-- ============================================================================

-- Posts
create index idx_posts_author_created on public.posts(author_id, created_at desc);
create index idx_posts_content_tags on public.posts using gin(content_tags);
create index idx_posts_visibility on public.posts(visibility);

-- Follows
create index idx_follows_follower on public.follows(follower_id);
create index idx_follows_following on public.follows(following_id);

-- Feed cache
create index idx_feed_cache_rank on public.feed_cache(user_id, rank_score desc);

-- Comments
create index idx_comments_post on public.comments(post_id, created_at);

-- Likes
create index idx_likes_post on public.likes(post_id);

-- Communities
create index idx_community_members_user on public.community_members(user_id);

-- Notifications
create index idx_notifications_user_read on public.notifications(user_id, read, created_at desc);

-- Focus sessions
create index idx_focus_sessions_user on public.focus_sessions(user_id, started_at desc);

-- Game scores
create index idx_game_scores_user on public.game_scores(user_id, played_at desc);
create index idx_game_scores_game on public.game_scores(game_id, score desc);

-- Courses
create index idx_lessons_course on public.lessons(course_id, order_index);
create index idx_course_progress_user on public.course_progress(user_id);

-- Moderation
create index idx_moderation_status on public.moderation_queue(status, created_at);

-- ============================================================================
-- 9. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.posts enable row level security;
alter table public.comments enable row level security;
alter table public.likes enable row level security;
alter table public.feed_cache enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.habit_interventions enable row level security;
alter table public.courses enable row level security;
alter table public.lessons enable row level security;
alter table public.course_progress enable row level security;
alter table public.brain_games enable row level security;
alter table public.game_scores enable row level security;
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ad_campaigns enable row level security;
alter table public.affiliate_links enable row level security;
alter table public.affiliate_clicks enable row level security;
alter table public.moderation_queue enable row level security;
alter table public.notifications enable row level security;

-- --- PROFILES ---
create policy "Public profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- --- FOLLOWS ---
create policy "Follows are viewable by everyone"
  on public.follows for select
  using (true);

create policy "Users can follow others"
  on public.follows for insert
  with check (auth.uid() = follower_id);

create policy "Users can unfollow"
  on public.follows for delete
  using (auth.uid() = follower_id);

-- --- POSTS ---
create policy "Visible posts are viewable by everyone"
  on public.posts for select
  using (visibility = 'visible');

create policy "Authors can insert own posts"
  on public.posts for insert
  with check (auth.uid() = author_id);

create policy "Authors can update own posts"
  on public.posts for update
  using (auth.uid() = author_id);

create policy "Authors can delete own posts"
  on public.posts for delete
  using (auth.uid() = author_id);

-- --- COMMENTS ---
create policy "Comments on visible posts are viewable"
  on public.comments for select
  using (
    exists (
      select 1 from public.posts
      where posts.id = comments.post_id
      and posts.visibility = 'visible'
    )
  );

create policy "Authenticated users can insert comments"
  on public.comments for insert
  with check (auth.uid() = author_id);

create policy "Authors can update own comments"
  on public.comments for update
  using (auth.uid() = author_id);

create policy "Authors can delete own comments"
  on public.comments for delete
  using (auth.uid() = author_id);

-- --- LIKES ---
create policy "Likes are viewable by everyone"
  on public.likes for select
  using (true);

create policy "Users can like posts"
  on public.likes for insert
  with check (auth.uid() = user_id);

create policy "Users can unlike posts"
  on public.likes for delete
  using (auth.uid() = user_id);

-- --- FEED CACHE ---
create policy "Users can read own feed cache"
  on public.feed_cache for select
  using (auth.uid() = user_id);

-- (Insert/update handled by Edge Functions using service role)

-- --- FOCUS SESSIONS ---
create policy "Own focus sessions are viewable"
  on public.focus_sessions for select
  using (auth.uid() = user_id);

create policy "Users can insert own focus sessions"
  on public.focus_sessions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own focus sessions"
  on public.focus_sessions for update
  using (auth.uid() = user_id);

-- --- HABIT INTERVENTIONS ---
create policy "Own interventions are viewable"
  on public.habit_interventions for select
  using (auth.uid() = user_id);

-- (Insert/update handled by Edge Functions using service role)

-- --- COURSES ---
create policy "Courses are viewable by everyone"
  on public.courses for select
  using (
    difficulty <> 'premium'
    or exists (
      select 1 from public.subscriptions
      where subscriptions.user_id = auth.uid()
      and subscriptions.tier = 'premium'
      and subscriptions.status = 'active'
    )
  );

-- --- LESSONS ---
create policy "Lessons are viewable by everyone"
  on public.lessons for select
  using (true);

-- --- COURSE PROGRESS ---
create policy "Own course progress is viewable"
  on public.course_progress for select
  using (auth.uid() = user_id);

create policy "Users can insert own progress"
  on public.course_progress for insert
  with check (auth.uid() = user_id);

create policy "Users can update own progress"
  on public.course_progress for update
  using (auth.uid() = user_id);

-- --- BRAIN GAMES ---
create policy "Brain games are viewable by everyone"
  on public.brain_games for select
  using (true);

-- --- GAME SCORES ---
create policy "Own game scores are viewable"
  on public.game_scores for select
  using (auth.uid() = user_id);

-- (Insert handled by Edge Function using service role to prevent cheating)

-- --- COMMUNITIES ---
create policy "Communities are viewable by everyone"
  on public.communities for select
  using (true);

create policy "Authenticated users can create communities"
  on public.communities for insert
  with check (auth.uid() = created_by);

-- --- COMMUNITY MEMBERS ---
create policy "Community members are viewable by everyone"
  on public.community_members for select
  using (true);

create policy "Users can join communities"
  on public.community_members for insert
  with check (auth.uid() = user_id);

create policy "Users can leave communities"
  on public.community_members for delete
  using (auth.uid() = user_id);

-- --- EVENTS ---
create policy "Events are viewable by everyone"
  on public.events for select
  using (true);

create policy "Authenticated users can create events"
  on public.events for insert
  with check (auth.uid() = created_by);

-- --- EVENT RSVPs ---
create policy "RSVPs are viewable by everyone"
  on public.event_rsvps for select
  using (true);

create policy "Users can RSVP to events"
  on public.event_rsvps for insert
  with check (auth.uid() = user_id);

create policy "Users can update own RSVP"
  on public.event_rsvps for update
  using (auth.uid() = user_id);

-- --- SUBSCRIPTIONS ---
create policy "Own subscription is viewable"
  on public.subscriptions for select
  using (auth.uid() = user_id);

-- (Insert/update handled by Edge Functions using service role)

-- --- AD CAMPAIGNS ---
create policy "Active ad campaigns are viewable"
  on public.ad_campaigns for select
  using (active = true);

-- --- AFFILIATE LINKS ---
create policy "Affiliate links are viewable by everyone"
  on public.affiliate_links for select
  using (true);

-- --- AFFILIATE CLICKS ---
create policy "Own clicks are viewable"
  on public.affiliate_clicks for select
  using (auth.uid() = user_id);

-- (Insert handled by Edge Function)

-- --- MODERATION QUEUE ---
create policy "Moderators can view pending items"
  on public.moderation_queue for select
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
      and profiles.role in ('moderator', 'admin')
    )
  );

-- (Insert/update handled by Edge Functions using service role)

-- --- NOTIFICATIONS ---
create policy "Own notifications are viewable"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can mark own notifications as read"
  on public.notifications for update
  using (auth.uid() = user_id);

-- ============================================================================
-- 10. FUNCTIONS & TRIGGERS
-- ============================================================================

-- Auto-create profile on user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Update updated_at timestamp on profile changes
create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.update_updated_at();

-- Increment/decrement like_count on posts
create or replace function public.handle_like_insert()
returns trigger as $$
begin
  update public.posts set like_count = like_count + 1 where id = new.post_id;
  return new;
end;
$$ language plpgsql security definer;

create or replace function public.handle_like_delete()
returns trigger as $$
begin
  update public.posts set like_count = like_count - 1 where id = old.post_id;
  return old;
end;
$$ language plpgsql security definer;

create trigger on_like_insert
  after insert on public.likes
  for each row execute function public.handle_like_insert();

create trigger on_like_delete
  after delete on public.likes
  for each row execute function public.handle_like_delete();

-- Increment comment_count on posts
create or replace function public.handle_comment_insert()
returns trigger as $$
begin
  update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  return new;
end;
$$ language plpgsql security definer;

create or replace function public.handle_comment_delete()
returns trigger as $$
begin
  update public.posts set comment_count = comment_count - 1 where id = old.post_id;
  return old;
end;
$$ language plpgsql security definer;

create trigger on_comment_insert
  after insert on public.comments
  for each row execute function public.handle_comment_insert();

create trigger on_comment_delete
  after delete on public.comments
  for each row execute function public.handle_comment_delete();

-- Notification on new follow
create or replace function public.handle_follow_notification()
returns trigger as $$
begin
  insert into public.notifications (user_id, type, payload)
  values (
    new.following_id,
    'follow',
    jsonb_build_object(
      'follower_id', new.follower_id,
      'follower_username', (select username from public.profiles where id = new.follower_id)
    )
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_follow_insert
  after insert on public.follows
  for each row execute function public.handle_follow_notification();

-- Notification on new comment
create or replace function public.handle_comment_notification()
returns trigger as $$
begin
  -- Don't notify self-comments
  if new.author_id != (select author_id from public.posts where id = new.post_id) then
    insert into public.notifications (user_id, type, payload)
    values (
      (select author_id from public.posts where id = new.post_id),
      'comment',
      jsonb_build_object(
        'post_id', new.post_id,
        'comment_id', new.id,
        'commenter_username', (select username from public.profiles where id = new.author_id),
        'comment_body', left(new.body, 100)
      )
    );
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_comment_notification
  after insert on public.comments
  for each row execute function public.handle_comment_notification();

-- Notification on new like
create or replace function public.handle_like_notification()
returns trigger as $$
begin
  -- Don't notify self-likes
  if new.user_id != (select author_id from public.posts where id = new.post_id) then
    insert into public.notifications (user_id, type, payload)
    values (
      (select author_id from public.posts where id = new.post_id),
      'like',
      jsonb_build_object(
        'post_id', new.post_id,
        'liker_id', new.user_id,
        'liker_username', (select username from public.profiles where id = new.user_id)
      )
    );
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_like_notification
  after insert on public.likes
  for each row execute function public.handle_like_notification();

-- Clean expired feed cache (run periodically via pg_cron or Edge Function)
create or replace function public.clean_feed_cache()
returns void as $$
begin
  delete from public.feed_cache
  where generated_at < now() - interval '1 hour';
end;
$$ language plpgsql security definer;
