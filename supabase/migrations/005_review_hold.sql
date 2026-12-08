-- 005_review_hold.sql
--
-- Media that cannot be classified automatically must not go public. Posts in
-- that state are moved to `pending_review`, which hides them from every feed
-- (the SELECT policy only exposes `visible` rows) until a human reviews the
-- moderation_queue entry and sets the row back to `visible` or `flagged`.

alter table public.posts
  drop constraint if exists posts_visibility_check;

alter table public.posts
  add constraint posts_visibility_check
  check (visibility in ('visible', 'flagged', 'removed', 'pending_review'));

-- Keep the feed query fast for the common "only published posts" case.
create index if not exists posts_visibility_created_at_idx
  on public.posts (visibility, created_at desc);
