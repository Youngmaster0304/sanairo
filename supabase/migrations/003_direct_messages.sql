-- ============================================================================
-- 003_direct_messages.sql — 1:1 direct messages
-- ----------------------------------------------------------------------------
-- conversations            : one row per DM thread
-- conversation_participants: membership + per-user last_read_at (unread badge)
-- messages                 : message bodies
--
-- Access is restricted to participants. Creation goes through the
-- start_direct_conversation() security-definer RPC so two users can be added
-- atomically without loosening insert policies.
-- ============================================================================

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists messages_conversation_created_idx
  on public.messages (conversation_id, created_at);
create index if not exists conversation_participants_user_idx
  on public.conversation_participants (user_id);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

-- Membership check as SECURITY DEFINER avoids recursive RLS on participants.
create or replace function public.is_conversation_participant(conv uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = conv and user_id = uid
  );
$$;

revoke all on function public.is_conversation_participant(uuid, uuid) from public;
grant execute on function public.is_conversation_participant(uuid, uuid) to authenticated;

drop policy if exists "Participants can read their conversations" on public.conversations;
create policy "Participants can read their conversations"
  on public.conversations for select
  using (public.is_conversation_participant(id, auth.uid()));

drop policy if exists "Participants can read participants" on public.conversation_participants;
create policy "Participants can read participants"
  on public.conversation_participants for select
  using (user_id = auth.uid() or public.is_conversation_participant(conversation_id, auth.uid()));

drop policy if exists "Users can mark their own thread read" on public.conversation_participants;
create policy "Users can mark their own thread read"
  on public.conversation_participants for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "Participants can read messages" on public.messages;
create policy "Participants can read messages"
  on public.messages for select
  using (public.is_conversation_participant(conversation_id, auth.uid()));

drop policy if exists "Participants can send messages" on public.messages;
create policy "Participants can send messages"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and public.is_conversation_participant(conversation_id, auth.uid())
  );

drop policy if exists "Senders can delete their messages" on public.messages;
create policy "Senders can delete their messages"
  on public.messages for delete
  using (sender_id = auth.uid());

-- Keep thread ordering fresh whenever a message lands.
create or replace function public.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists messages_touch_conversation on public.messages;
create trigger messages_touch_conversation
  after insert on public.messages
  for each row execute function public.touch_conversation();

-- Get-or-create a 1:1 thread with another user.
create or replace function public.start_direct_conversation(other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  conv uuid;
begin
  if me is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  if other_user = me then
    raise exception 'You cannot message yourself' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = other_user) then
    raise exception 'User not found' using errcode = '22023';
  end if;

  select c.id into conv
  from public.conversations c
  join public.conversation_participants a
    on a.conversation_id = c.id and a.user_id = me
  join public.conversation_participants b
    on b.conversation_id = c.id and b.user_id = other_user
  where (
    select count(*) from public.conversation_participants p
    where p.conversation_id = c.id
  ) = 2
  limit 1;

  if conv is null then
    insert into public.conversations default values returning id into conv;
    insert into public.conversation_participants (conversation_id, user_id)
    values (conv, me), (conv, other_user);
  end if;

  return conv;
end;
$$;

revoke all on function public.start_direct_conversation(uuid) from public;
grant execute on function public.start_direct_conversation(uuid) to authenticated;

-- Realtime for new messages (ignore if already part of the publication).
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
