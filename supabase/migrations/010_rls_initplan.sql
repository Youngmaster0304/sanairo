-- ============================================================================
-- Sanairo - RLS initplan optimisation (generated from live pg_policies)
-- ============================================================================
-- Wraps auth.uid() / auth.role() / auth.jwt() in (select ...) so Postgres
-- evaluates them once per statement instead of once per row. Semantically
-- identical; no policy meaning, role or command is changed.
-- 77 policies rewritten. Rollback = restore each policy expression
-- by replacing "(select auth.uid())" back with "auth.uid()".
-- ============================================================================

alter policy "Own clicks are viewable" on public."affiliate_clicks" using (((select auth.uid()) = user_id));

alter policy "Users can like comments" on public."comment_likes" with check (((select auth.uid()) = user_id));

alter policy "Users can unlike comments" on public."comment_likes" using (((select auth.uid()) = user_id));

alter policy "Authenticated users can insert comments" on public."comments" with check ((((select auth.uid()) = author_id) AND COALESCE(( SELECT (NOT p.is_banned)
   FROM profiles p
  WHERE (p.id = (select auth.uid()))), true)));

alter policy "Authors can delete own comments" on public."comments" using (((select auth.uid()) = author_id));

alter policy "Authors can update own comments" on public."comments" using (((select auth.uid()) = author_id));

alter policy "Authenticated users can create communities" on public."communities" with check (((select auth.uid()) = created_by));

alter policy "communities_owner_update" on public."communities" using ((created_by = (select auth.uid()))) with check ((created_by = (select auth.uid())));

alter policy "Users can join communities" on public."community_members" with check (((select auth.uid()) = user_id));

alter policy "Users can leave communities" on public."community_members" using (((select auth.uid()) = user_id));

alter policy "community_posts_member_insert" on public."community_posts" with check (((author_id = (select auth.uid())) AND ((EXISTS ( SELECT 1
   FROM community_members m
  WHERE ((m.community_id = community_posts.community_id) AND (m.user_id = (select auth.uid()))))) OR (EXISTS ( SELECT 1
   FROM communities c
  WHERE ((c.id = community_posts.community_id) AND (c.created_by = (select auth.uid()))))))));

alter policy "community_posts_own_delete" on public."community_posts" using ((author_id = (select auth.uid())));

alter policy "Users can read their own warnings" on public."content_warnings" using ((user_id = (select auth.uid())));

alter policy "Participants can read participants" on public."conversation_participants" using (((user_id = (select auth.uid())) OR is_conversation_participant(conversation_id, (select auth.uid()))));

alter policy "Users can mark their own thread read" on public."conversation_participants" using ((user_id = (select auth.uid()))) with check ((user_id = (select auth.uid())));

alter policy "Participants can read their conversations" on public."conversations" using (is_conversation_participant(id, (select auth.uid())));

alter policy "Own course progress is viewable" on public."course_progress" using (((select auth.uid()) = user_id));

alter policy "Users can insert own progress" on public."course_progress" with check (((select auth.uid()) = user_id));

alter policy "Users can update own progress" on public."course_progress" using (((select auth.uid()) = user_id));

alter policy "Courses are viewable by everyone" on public."courses" using (((difficulty <> 'premium'::text) OR (EXISTS ( SELECT 1
   FROM subscriptions
  WHERE ((subscriptions.user_id = (select auth.uid())) AND (subscriptions.tier = 'premium'::text) AND (subscriptions.status = 'active'::text))))));

alter policy "Users can RSVP to events" on public."event_rsvps" with check (((select auth.uid()) = user_id));

alter policy "Users can update own RSVP" on public."event_rsvps" using (((select auth.uid()) = user_id));

alter policy "tickets_host_update" on public."event_tickets" using ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = event_tickets.event_id) AND (e.created_by = (select auth.uid())))))) with check ((EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = event_tickets.event_id) AND (e.created_by = (select auth.uid()))))));

alter policy "tickets_own_delete" on public."event_tickets" using ((user_id = (select auth.uid())));

alter policy "tickets_own_insert" on public."event_tickets" with check ((user_id = (select auth.uid())));

alter policy "tickets_select" on public."event_tickets" using (((user_id = (select auth.uid())) OR (EXISTS ( SELECT 1
   FROM events e
  WHERE ((e.id = event_tickets.event_id) AND (e.created_by = (select auth.uid())))))));

alter policy "Authenticated users can create events" on public."events" with check (((select auth.uid()) = created_by));

alter policy "events_owner_delete" on public."events" using ((created_by = (select auth.uid())));

alter policy "events_owner_update" on public."events" using ((created_by = (select auth.uid()))) with check ((created_by = (select auth.uid())));

alter policy "Users can read own feed cache" on public."feed_cache" using (((select auth.uid()) = user_id));

alter policy "Own focus sessions are viewable" on public."focus_sessions" using (((select auth.uid()) = user_id));

alter policy "Users can insert own focus sessions" on public."focus_sessions" with check (((select auth.uid()) = user_id));

alter policy "Users can update own focus sessions" on public."focus_sessions" using (((select auth.uid()) = user_id));

alter policy "Users can follow others" on public."follows" with check (((select auth.uid()) = follower_id));

alter policy "Users can unfollow" on public."follows" using (((select auth.uid()) = follower_id));

alter policy "follows_own_update" on public."follows" using ((follower_id = (select auth.uid()))) with check ((follower_id = (select auth.uid())));

alter policy "Own interventions are viewable" on public."habit_interventions" using (((select auth.uid()) = user_id));

alter policy "Users can like posts" on public."likes" with check (((select auth.uid()) = user_id));

alter policy "Users can unlike posts" on public."likes" using (((select auth.uid()) = user_id));

alter policy "Participants can read messages" on public."messages" using (is_conversation_participant(conversation_id, (select auth.uid())));

alter policy "Participants can send messages" on public."messages" with check (((sender_id = (select auth.uid())) AND is_conversation_participant(conversation_id, (select auth.uid()))));

alter policy "Senders can delete their messages" on public."messages" using ((sender_id = (select auth.uid())));

alter policy "Moderators can view pending items" on public."moderation_queue" using ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = (select auth.uid())) AND (profiles.role = ANY (ARRAY['moderator'::text, 'admin'::text]))))));

alter policy "Own notifications are viewable" on public."notifications" using (((select auth.uid()) = user_id));

alter policy "Users can mark own notifications as read" on public."notifications" using (((select auth.uid()) = user_id));

alter policy "post_hidden_own_delete" on public."post_hidden" using ((user_id = (select auth.uid())));

alter policy "post_hidden_own_insert" on public."post_hidden" with check ((user_id = (select auth.uid())));

alter policy "post_hidden_own_select" on public."post_hidden" using ((user_id = (select auth.uid())));

alter policy "post_media_author_insert" on public."post_media" with check ((EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = post_media.post_id) AND (p.author_id = (select auth.uid()))))));

alter policy "post_media_read" on public."post_media" using ((EXISTS ( SELECT 1
   FROM posts p
  WHERE ((p.id = post_media.post_id) AND ((p.visibility = 'visible'::text) OR (p.author_id = (select auth.uid())))))));

alter policy "post_reports_own_insert" on public."post_reports" with check ((reporter_id = (select auth.uid())));

alter policy "post_reports_own_select" on public."post_reports" using ((reporter_id = (select auth.uid())));

alter policy "post_reposts_own_delete" on public."post_reposts" using ((user_id = (select auth.uid())));

alter policy "post_reposts_own_insert" on public."post_reposts" with check ((user_id = (select auth.uid())));

alter policy "post_saves_own_delete" on public."post_saves" using ((user_id = (select auth.uid())));

alter policy "post_saves_own_insert" on public."post_saves" with check ((user_id = (select auth.uid())));

alter policy "post_saves_own_select" on public."post_saves" using ((user_id = (select auth.uid())));

alter policy "Authors can delete own posts" on public."posts" using (((select auth.uid()) = author_id));

alter policy "Authors can insert own posts" on public."posts" with check ((((select auth.uid()) = author_id) AND COALESCE(( SELECT (NOT p.is_banned)
   FROM profiles p
  WHERE (p.id = (select auth.uid()))), true)));

alter policy "Authors can update own posts" on public."posts" using (((select auth.uid()) = author_id));

alter policy "Visible posts are viewable by everyone" on public."posts" using (((visibility = 'visible'::text) AND ((author_id = (select auth.uid())) OR (COALESCE(( SELECT p.is_internal
   FROM profiles p
  WHERE (p.id = posts.author_id)), false) = false))));

alter policy "Users can insert own profile" on public."profiles" with check (((select auth.uid()) = id));

alter policy "Users can update own profile" on public."profiles" using (((select auth.uid()) = id));

alter policy "Authors can delete own stories" on public."stories" using (((select auth.uid()) = author_id));

alter policy "Authors can insert own stories" on public."stories" with check ((((select auth.uid()) = author_id) AND COALESCE(( SELECT (NOT p.is_banned)
   FROM profiles p
  WHERE (p.id = (select auth.uid()))), true)));

alter policy "Stories are viewable while active" on public."stories" using (((expires_at > now()) AND ((author_id = (select auth.uid())) OR (COALESCE(( SELECT p.is_internal
   FROM profiles p
  WHERE (p.id = stories.author_id)), false) = false))));

alter policy "stories_owner_update" on public."stories" using (((select auth.uid()) = author_id)) with check (((select auth.uid()) = author_id));

alter policy "Own subscription is viewable" on public."subscriptions" using (((select auth.uid()) = user_id));

alter policy "blocks_own_delete" on public."user_blocks" using ((blocker_id = (select auth.uid())));

alter policy "blocks_own_insert" on public."user_blocks" with check ((blocker_id = (select auth.uid())));

alter policy "blocks_own_select" on public."user_blocks" using ((blocker_id = (select auth.uid())));

alter policy "mutes_own_delete" on public."user_mutes" using ((muter_id = (select auth.uid())));

alter policy "mutes_own_insert" on public."user_mutes" with check ((muter_id = (select auth.uid())));

alter policy "mutes_own_select" on public."user_mutes" using ((muter_id = (select auth.uid())));

alter policy "restricts_own_delete" on public."user_restricts" using ((restricter_id = (select auth.uid())));

alter policy "restricts_own_insert" on public."user_restricts" with check ((restricter_id = (select auth.uid())));

alter policy "restricts_own_select" on public."user_restricts" using ((restricter_id = (select auth.uid())));
