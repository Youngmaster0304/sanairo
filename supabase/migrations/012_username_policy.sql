-- ============================================================================
-- 012 — Username policy + case-insensitive uniqueness
--
-- Users can pick and change their own @username. One rulebook, enforced in the
-- database so no client can bypass it:
--   * 3–24 chars, lowercase letters, digits, dot and underscore
--   * must start with a letter or digit
--   * unique regardless of case (profiles.username was case-sensitive before)
-- handle_new_user() also sanitizes the email local-part so OAuth signups and
-- signups without an explicit username always produce a valid, free handle.
-- ============================================================================

-- 1. Free any handle that only differs by case from an existing one, so the
--    lowercase unique index below can be created on live data.
update public.profiles p
set username = lower(p.username)
where p.username <> lower(p.username)
  and not exists (
    select 1 from public.profiles q
    where q.id <> p.id and lower(q.username) = lower(p.username)
  );

-- Any remaining case-duplicates get a numeric suffix on the newer row.
with ranked as (
  select id, lower(username) as base,
         row_number() over (partition by lower(username) order by created_at, id) as rn
  from public.profiles
)
update public.profiles p
set username = left(r.base, 19) || '_' || r.rn::text
from ranked r
where p.id = r.id and r.rn > 1;

-- 2. Format rule
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format
  check (username ~ '^[a-z0-9][a-z0-9._]{2,23}$');

-- 3. Case-insensitive uniqueness
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- 4. Signup trigger: sanitize + de-duplicate whatever metadata arrives.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base text;
  candidate text;
  suffix text;
  attempts int := 0;
begin
  base := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1), 'user'));
  base := regexp_replace(base, '[^a-z0-9._]', '', 'g');
  base := regexp_replace(base, '^[^a-z0-9]+', '');
  base := left(base, 24);
  if length(base) < 3 then
    base := rpad(coalesce(nullif(base, ''), 'user'), 3, '0');
  end if;

  candidate := base;
  while exists (select 1 from public.profiles where lower(username) = candidate) loop
    attempts := attempts + 1;
    exit when attempts > 25;
    suffix := floor(random() * 9000 + 1000)::text;
    candidate := left(base, 24 - length(suffix)) || suffix;
  end loop;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    candidate,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
