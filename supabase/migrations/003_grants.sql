-- ============================================================================
-- Role grants for PostgREST access
-- RLS (001) governs *which rows*; these grants govern *whether the API roles
-- may touch the tables at all*. Without them PostgREST returns 42501
-- "permission denied for table <x>" even with a valid key.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete
  on all tables in schema public
  to anon, authenticated, service_role;

-- Future tables created by later migrations inherit the same grants
alter default privileges in schema public
  grant select, insert, update, delete on tables
  to anon, authenticated, service_role;

grant usage, select
  on all sequences in schema public
  to anon, authenticated, service_role;

alter default privileges in schema public
  grant usage, select on sequences
  to anon, authenticated, service_role;
