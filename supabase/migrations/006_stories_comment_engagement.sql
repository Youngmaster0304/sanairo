-- ============================================================================
-- 006 — Stories, comment replies, comment likes
--
-- Adds the three things the feed was missing:
--   1. stories  — Instagram-style 24h story rings (media only, auto-expiring)
--   2. comments.parent_id — one level of replies
--   3. comment_likes — like individual comments
--
-- Visibility mirrors the posts policy: internal (test) accounts' stories are
-- only visible to other internal accounts and to the author.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Stories
-- ---------------------------------------------------------------------------
create table if not exists public.stories (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.profiles(id) on delete cascade,
  media_url   text not null,
  media_type  text not null default 'image' check (media_type in ('image', 'video')),
  caption     text,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '24 hours')
);

create index if not exists stories_author_expiry_idx on public.stories (author_id, expires_at);
create index if not exists stories_expiry_idx on public.stories (expires_at);

alter table public.stories enable row level security;

drop policy if exists "Stories are viewable while active" on public.stories;
create policy "Stories are viewable while active"
  on public.stories for select
  using (
    expires_at > now()
    and (
      author_id = auth.uid()
      or coalesce((select p.is_internal from public.profiles p where p.id = stories.author_id), false) = false
    )
  );

drop policy if exists "Authors can insert own stories" on public.stories;
create policy "Authors can insert own stories"
  on public.stories for insert
  with check (
    auth.uid() = author_id
    and coalesce((select not p.is_banned from public.profiles p where p.id = auth.uid()), true)
  );

drop policy if exists "Authors can delete own stories" on public.stories;
create policy "Authors can delete own stories"
  on public.stories for delete
  using (auth.uid() = author_id);

-- ---------------------------------------------------------------------------
-- 2. Comment replies
-- ---------------------------------------------------------------------------
alter table public.comments
  add column if not exists parent_id uuid references public.comments(id) on delete cascade;

create index if not exists comments_post_created_idx on public.comments (post_id, created_at desc);
create index if not exists comments_parent_idx on public.comments (parent_id);

-- ---------------------------------------------------------------------------
-- 3. Comment likes
-- ---------------------------------------------------------------------------
create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

create index if not exists comment_likes_comment_idx on public.comment_likes (comment_id);

alter table public.comment_likes enable row level security;

drop policy if exists "Comment likes are viewable by everyone" on public.comment_likes;
create policy "Comment likes are viewable by everyone"
  on public.comment_likes for select using (true);

drop policy if exists "Users can like comments" on public.comment_likes;
create policy "Users can like comments"
  on public.comment_likes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can unlike comments" on public.comment_likes;
create policy "Users can unlike comments"
  on public.comment_likes for delete
  using (auth.uid() = user_id);
