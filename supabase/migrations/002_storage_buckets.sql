-- ============================================================================
-- Storage buckets + policies (Sanairo)
-- Local config.toml declares these for `supabase start`; this migration makes
-- hosted environments match and defines row-level security for object access.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880,
     array['image/png', 'image/jpeg', 'image/webp']),
  ('post-media', 'post-media', true, 52428800,
     array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/quicktime']),
  ('course-content', 'course-content', false, 104857600, null)
on conflict (id) do nothing;

-- Read: public buckets are readable by anyone; course content stays private
-- (authenticated members only — tightened by the policy below).

-- Write: authenticated users may only write inside their own folder
-- (storage.foldername(name)[1] is the first path segment = user id).
-- FOR ALL (not just INSERT) because Storage's `upsert: true` path performs an
-- INSERT ... ON CONFLICT DO UPDATE, which Postgres refuses without an UPDATE
-- policy — the upload fails with 403 "new row violates row-level security
-- policy" even when no row exists yet. Verified against production 2026-12-03.
create policy "users manage own post media"
  on storage.objects for all to authenticated
  using (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'post-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "users manage own avatars"
  on storage.objects for all to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Course content: readable only by authenticated users (private bucket).
-- Public read for post media/avatars comes from bucket.public = true.
create policy "authenticated read course content"
  on storage.objects for select to authenticated
  using (bucket_id = 'course-content');
