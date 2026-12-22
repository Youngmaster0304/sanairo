-- ============================================================================
-- Sanairo - database hygiene (security + performance advisor fixes)
-- ============================================================================
-- 1. Pin search_path on the 9 functions that still had a mutable search path.
-- 2. Revoke EXECUTE on internal SECURITY DEFINER functions from API roles.
--    Only the RPCs the app actually calls keep authenticated EXECUTE:
--      start_direct_conversation(uuid)        (DM composer)
--      is_conversation_participant(uuid,uuid) (used inside RLS policies)
--    apply_content_warning is called by the moderate-post Edge Function with
--    the service_role, so it does not need anon/authenticated.
-- 3. Add covering indexes for foreign keys reported as unindexed.
--
-- No table data, column, policy meaning or grants used by the app are removed.
-- ============================================================================

alter function public.update_updated_at() set search_path = '';

alter function public.handle_like_insert() set search_path = '';

alter function public.handle_like_delete() set search_path = '';

alter function public.handle_comment_insert() set search_path = '';

alter function public.handle_comment_delete() set search_path = '';

alter function public.handle_follow_notification() set search_path = '';

alter function public.handle_comment_notification() set search_path = '';

alter function public.handle_like_notification() set search_path = '';

alter function public.clean_feed_cache() set search_path = '';

revoke execute on function public.update_updated_at() from public, anon, authenticated;

revoke execute on function public.handle_like_insert() from public, anon, authenticated;

revoke execute on function public.handle_like_delete() from public, anon, authenticated;

revoke execute on function public.handle_comment_insert() from public, anon, authenticated;

revoke execute on function public.handle_comment_delete() from public, anon, authenticated;

revoke execute on function public.handle_follow_notification() from public, anon, authenticated;

revoke execute on function public.handle_comment_notification() from public, anon, authenticated;

revoke execute on function public.handle_like_notification() from public, anon, authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

revoke execute on function public.touch_conversation() from public, anon, authenticated;

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

revoke execute on function public.clean_feed_cache() from public, anon, authenticated;

revoke execute on function public.apply_content_warning(uuid, uuid, text, jsonb) from public, anon;

revoke execute on function public.is_conversation_participant(uuid, uuid) from public, anon;

revoke execute on function public.start_direct_conversation(uuid) from public, anon;

create index if not exists idx_affiliate_clicks_affiliate_link_id_fk on public.affiliate_clicks (affiliate_link_id);

create index if not exists idx_affiliate_clicks_user_id_fk on public.affiliate_clicks (user_id);

create index if not exists idx_comment_likes_user_id_fk on public.comment_likes (user_id);

create index if not exists idx_comments_author_id_fk on public.comments (author_id);

create index if not exists idx_communities_created_by_fk on public.communities (created_by);

create index if not exists idx_community_posts_author_id_fk on public.community_posts (author_id);

create index if not exists idx_content_warnings_post_id_fk on public.content_warnings (post_id);

create index if not exists idx_course_progress_lesson_id_fk on public.course_progress (lesson_id);

create index if not exists idx_event_rsvps_user_id_fk on public.event_rsvps (user_id);

create index if not exists idx_event_tickets_checked_in_by_fk on public.event_tickets (checked_in_by);

create index if not exists idx_events_community_id_fk on public.events (community_id);

create index if not exists idx_events_created_by_fk on public.events (created_by);

create index if not exists idx_feed_cache_post_id_fk on public.feed_cache (post_id);

create index if not exists idx_habit_interventions_user_id_fk on public.habit_interventions (user_id);

create index if not exists idx_likes_user_id_fk on public.likes (user_id);

create index if not exists idx_messages_sender_id_fk on public.messages (sender_id);

create index if not exists idx_moderation_queue_reviewed_by_fk on public.moderation_queue (reviewed_by);

create index if not exists idx_post_hidden_post_id_fk on public.post_hidden (post_id);

create index if not exists idx_post_reports_reporter_id_fk on public.post_reports (reporter_id);

create index if not exists idx_post_reposts_post_id_fk on public.post_reposts (post_id);

create index if not exists idx_post_saves_post_id_fk on public.post_saves (post_id);

create index if not exists idx_user_blocks_blocked_id_fk on public.user_blocks (blocked_id);

create index if not exists idx_user_mutes_muted_id_fk on public.user_mutes (muted_id);

create index if not exists idx_user_restricts_restricted_id_fk on public.user_restricts (restricted_id);
