-- ============================================================================
-- Sanairo - Follow requests + private accounts
-- ============================================================================
-- Adds the missing "requests" part of the social graph without touching any
-- existing follow rows:
--   * profiles.is_private (default false: every existing account stays public)
--   * follow_requests (pending follow requests; RLS: only requester/target)
--   * request_follow / accept_follow_request / decline_follow_request RPCs
--   * follows INSERT policy: direct follows are blocked for private targets
--     (acceptance goes through accept_follow_request, SECURITY DEFINER)
--   * posts/stories SELECT policies hide private authors from non-followers
--   * notifications: new 'follow_request' type + trigger
-- ============================================================================

alter table public.profiles add column if not exists is_private boolean not null default false;

create table if not exists public.follow_requests (
  requester_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (requester_id, target_id),
  constraint follow_requests_no_self check (requester_id <> target_id)
);

create index if not exists idx_follow_requests_target on public.follow_requests (target_id);

alter table public.follow_requests enable row level security;

revoke all on table public.follow_requests from anon;

grant select, insert, delete on table public.follow_requests to authenticated;

grant all on table public.follow_requests to service_role;

create policy "follow_requests_select_involved"
  on public.follow_requests for select to authenticated
  using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));

create policy "follow_requests_insert_own"
  on public.follow_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = target_id and p.is_private = true and coalesce(p.is_banned, false) = false
    )
  );

create policy "follow_requests_delete_involved"
  on public.follow_requests for delete to authenticated
  using (requester_id = (select auth.uid()) or target_id = (select auth.uid()));

drop policy if exists "Users can follow others" on public.follows;

create policy "Users can follow others"
  on public.follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and not exists (
      select 1 from public.profiles p
      where p.id = following_id and p.is_private = true
    )
  );

drop policy if exists "Visible posts are viewable by everyone" on public.posts;

create policy "Visible posts are viewable by everyone"
  on public.posts for select
  using (
    visibility = 'visible'::text
    and (
      author_id = (select auth.uid())
      or (
        coalesce((select p.is_internal from public.profiles p where p.id = posts.author_id), false) = false
        and (
          coalesce((select p.is_private from public.profiles p where p.id = posts.author_id), false) = false
          or exists (
            select 1 from public.follows f
            where f.follower_id = (select auth.uid()) and f.following_id = posts.author_id
          )
        )
      )
    )
  );

drop policy if exists "Stories are viewable while active" on public.stories;

create policy "Stories are viewable while active"
  on public.stories for select
  using (
    expires_at > now()
    and (
      author_id = (select auth.uid())
      or (
        coalesce((select p.is_internal from public.profiles p where p.id = stories.author_id), false) = false
        and (
          coalesce((select p.is_private from public.profiles p where p.id = stories.author_id), false) = false
          or exists (
            select 1 from public.follows f
            where f.follower_id = (select auth.uid()) and f.following_id = stories.author_id
          )
        )
      )
    )
  );

create or replace function public.request_follow(p_target uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_private boolean;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if v_me = p_target then
    raise exception 'You cannot follow yourself';
  end if;
  select p.is_private into v_private from public.profiles p where p.id = p_target;
  if v_private is null then
    raise exception 'Profile not found';
  end if;
  if v_private then
    insert into public.follow_requests (requester_id, target_id)
    values (v_me, p_target)
    on conflict do nothing;
    return 'requested';
  end if;
  insert into public.follows (follower_id, following_id)
  values (v_me, p_target)
  on conflict do nothing;
  delete from public.follow_requests where requester_id = v_me and target_id = p_target;
  return 'following';
end;
$$;

revoke execute on function public.request_follow(uuid) from public, anon;

grant execute on function public.request_follow(uuid) to authenticated, service_role;

create or replace function public.accept_follow_request(p_requester uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.follow_requests
    where requester_id = p_requester and target_id = v_me
  ) then
    return false;
  end if;
  insert into public.follows (follower_id, following_id)
  values (p_requester, v_me)
  on conflict do nothing;
  delete from public.follow_requests where requester_id = p_requester and target_id = v_me;
  return true;
end;
$$;

revoke execute on function public.accept_follow_request(uuid) from public, anon;

grant execute on function public.accept_follow_request(uuid) to authenticated, service_role;

create or replace function public.decline_follow_request(p_requester uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_deleted int;
begin
  if v_me is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  delete from public.follow_requests
  where requester_id = p_requester and target_id = v_me;
  get diagnostics v_deleted = row_count;
  return v_deleted > 0;
end;
$$;

revoke execute on function public.decline_follow_request(uuid) from public, anon;

grant execute on function public.decline_follow_request(uuid) to authenticated, service_role;

alter table public.notifications drop constraint if exists notifications_type_check;

alter table public.notifications add constraint notifications_type_check check (
  type = any (array[
    'like'::text, 'comment'::text, 'follow'::text, 'follow_request'::text,
    'habit_nudge'::text, 'event_reminder'::text, 'course_update'::text, 'community_invite'::text
  ])
);

create or replace function public.handle_follow_request_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, payload)
  values (
    new.target_id,
    'follow_request',
    jsonb_build_object(
      'requester_id', new.requester_id,
      'requester_username', (select username from public.profiles where id = new.requester_id)
    )
  );
  return new;
end;
$$;

revoke execute on function public.handle_follow_request_notification() from public, anon, authenticated;

drop trigger if exists on_follow_request_insert on public.follow_requests;

create trigger on_follow_request_insert
  after insert on public.follow_requests
  for each row execute function public.handle_follow_request_notification();
