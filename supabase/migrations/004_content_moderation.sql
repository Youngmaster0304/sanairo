-- ============================================================================
-- 004_content_moderation.sql — warnings + 3-strike ban
-- ----------------------------------------------------------------------------
-- Every flagged post issues a warning. Three warnings ban the account.
-- Warnings are written only by the `moderate-post` Edge Function (service role)
-- through apply_content_warning(); users can read their own warnings.
-- ============================================================================

alter table public.profiles add column if not exists warning_count integer not null default 0;
alter table public.profiles add column if not exists is_banned boolean not null default false;
alter table public.profiles add column if not exists banned_at timestamptz;

create table if not exists public.content_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.posts(id) on delete set null,
  reason text not null,
  categories jsonb not null default '[]'::jsonb,
  acknowledged boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists content_warnings_user_idx
  on public.content_warnings (user_id, created_at desc);

alter table public.content_warnings enable row level security;

drop policy if exists "Users can read their own warnings" on public.content_warnings;
create policy "Users can read their own warnings"
  on public.content_warnings for select
  using (user_id = auth.uid());

-- Banned accounts cannot publish new posts.
drop policy if exists "Authors can insert own posts" on public.posts;
create policy "Authors can insert own posts"
  on public.posts for insert
  with check (
    auth.uid() = author_id
    and coalesce((select not p.is_banned from public.profiles p where p.id = auth.uid()), true)
  );

-- Banned accounts cannot comment either.
drop policy if exists "Authenticated users can insert comments" on public.comments;
create policy "Authenticated users can insert comments"
  on public.comments for insert
  with check (
    auth.uid() = author_id
    and coalesce((select not p.is_banned from public.profiles p where p.id = auth.uid()), true)
  );

-- Atomically: record the warning, bump the counter, ban at three.
create or replace function public.apply_content_warning(
  p_user uuid,
  p_post uuid,
  p_reason text,
  p_categories jsonb default '[]'::jsonb
)
returns table (warning_count integer, banned boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  new_count integer;
begin
  insert into public.content_warnings (user_id, post_id, reason, categories)
  values (p_user, p_post, p_reason, coalesce(p_categories, '[]'::jsonb));

  update public.profiles
     set warning_count = public.profiles.warning_count + 1
   where id = p_user
  returning profiles.warning_count into new_count;

  if new_count >= 3 then
    update public.profiles
       set is_banned = true, banned_at = coalesce(banned_at, now())
     where id = p_user and not is_banned;
  end if;

  return query
    select p.warning_count, p.is_banned from public.profiles p where p.id = p_user;
end;
$$;

revoke all on function public.apply_content_warning(uuid, uuid, text, jsonb) from public;
revoke all on function public.apply_content_warning(uuid, uuid, text, jsonb) from authenticated;
grant execute on function public.apply_content_warning(uuid, uuid, text, jsonb) to service_role;
