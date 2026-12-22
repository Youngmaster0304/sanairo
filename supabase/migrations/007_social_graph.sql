-- ============================================================================
-- Sanairo — Social graph layer (read-only)
-- ============================================================================
-- Adds GraphQL (pg_graphql 1.6.3) read access plus three computed views over
-- the EXISTING social graph (`follows`, `profiles`, `user_blocks`,
-- `user_mutes`). No base table is changed and no row is copied or migrated:
-- every base table stays the single source of truth for followers/following.
--
-- All views are `security_invoker` so row-level security on the underlying
-- tables still applies to the querying user.
--
-- Apply with: node scripts/apply-social-graph.js
-- ============================================================================

create extension if not exists pg_graphql with schema graphql;

-- Follower, following and mutual-connection totals per profile.
create or replace view public.graph_profile_stats
with (security_invoker = true) as
select
  p.id as user_id,
  p.username,
  (select count(*) from public.follows f where f.following_id = p.id) as followers_count,
  (select count(*) from public.follows f where f.follower_id = p.id) as following_count,
  (
    select count(*)
    from public.follows a
    join public.follows b
      on b.follower_id = a.following_id
     and b.following_id = a.follower_id
    where a.follower_id = p.id
  ) as connections_count
from public.profiles p;

comment on view public.graph_profile_stats is
  '@graphql({"name": "ProfileStats", "description": "Follower, following and mutual-connection counts computed live from follows", "primary_key_columns": ["user_id"]})';

-- One row per (user, mutual connection) so `user_id = me` lists my connections
-- and `user_id = someone` lists theirs. connected_at is when the second side
-- of the follow completed (when they became mutual).
create or replace view public.graph_connections
with (security_invoker = true) as
select
  a.follower_id as user_id,
  a.following_id as connection_id,
  greatest(a.created_at, b.created_at) as connected_at
from public.follows a
join public.follows b
  on b.follower_id = a.following_id
 and b.following_id = a.follower_id;

comment on view public.graph_connections is
  '@graphql({"name": "Connection", "description": "Mutual follows: people who follow each other", "primary_key_columns": ["user_id", "connection_id"]})';

-- Second-degree follow suggestions: people followed by people you follow that
-- you do not already follow, ranked by number of mutuals. Excludes blocked,
-- muted and restricted accounts in both directions.
create or replace view public.graph_follow_suggestions
with (security_invoker = true) as
select
  f1.follower_id as user_id,
  f2.following_id as suggested_user_id,
  count(distinct f1.following_id) as mutual_count
from public.follows f1
join public.follows f2
  on f2.follower_id = f1.following_id
where f2.following_id <> f1.follower_id
  and not exists (
    select 1 from public.follows x
    where x.follower_id = f1.follower_id
      and x.following_id = f2.following_id
  )
  and not exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = f1.follower_id and ub.blocked_id = f2.following_id)
       or (ub.blocker_id = f2.following_id and ub.blocked_id = f1.follower_id)
  )
  and not exists (
    select 1 from public.user_mutes m
    where (m.muter_id = f1.follower_id and m.muted_id = f2.following_id)
       or (m.muter_id = f2.following_id and m.muted_id = f1.follower_id)
  )
  and not exists (
    select 1 from public.user_restricts r
    where r.restricter_id = f1.follower_id and r.restricted_id = f2.following_id
  )
group by f1.follower_id, f2.following_id;

comment on view public.graph_follow_suggestions is
  '@graphql({"name": "FollowSuggestion", "description": "Second-degree follow suggestions ranked by mutual count", "primary_key_columns": ["user_id", "suggested_user_id"]})';

-- Read-only grants (RLS on the underlying tables is still enforced through
-- security_invoker). The API roles never get write access to these views.
grant select on public.graph_profile_stats to anon, authenticated, service_role;
grant select on public.graph_connections to anon, authenticated, service_role;
grant select on public.graph_follow_suggestions to anon, authenticated, service_role;
