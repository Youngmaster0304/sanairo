-- ============================================================================
-- Sanairo — Seed Data
-- Run after migration: supabase db reset
-- ============================================================================

-- Brain games catalog
insert into public.brain_games (name, game_type) values
  ('Memory Match', 'memory'),
  ('Pattern Recall', 'memory'),
  ('Number Sequence', 'logic'),
  ('Word Puzzle', 'logic'),
  ('Quick Math', 'speed'),
  ('Reaction Test', 'speed'),
  ('Color Code', 'logic'),
  ('Card Flip', 'memory');

-- Sample courses
insert into public.courses (title, description, category, difficulty) values
  ('Introduction to Meditation', 'Learn the basics of mindfulness meditation for better focus and mental clarity.', 'wellness', 'beginner'),
  ('Productive Screen Time', 'How to transform your social media habits into learning opportunities.', 'productivity', 'beginner'),
  ('Public Speaking 101', 'Build confidence and learn effective communication skills.', 'skills', 'intermediate'),
  ('Financial Literacy Basics', 'Understanding budgeting, saving, and investing fundamentals.', 'finance', 'beginner'),
  ('Creative Writing Workshop', 'Express yourself through short stories, poetry, and journaling.', 'creative', 'intermediate');

-- Sample lessons for first course
do $$
declare
  course_id uuid;
begin
  select id into course_id from public.courses where title = 'Introduction to Meditation' limit 1;

  insert into public.lessons (course_id, title, content_url, order_index) values
    (course_id, 'What is Meditation?', '/courses/meditation-01/intro.mp4', 1),
    (course_id, 'Breathing Techniques', '/courses/meditation-02/breathing.mp4', 2),
    (course_id, '5-Minute Guided Session', '/courses/meditation-03/guided.mp4', 3),
    (course_id, 'Building a Daily Habit', '/courses/meditation-04/habit.mp4', 4);
end $$;

-- Sample communities
insert into public.communities (name, description, category) values
  ('Productivity Hub', 'Share tips and stay accountable with fellow productivity enthusiasts.', 'productivity'),
  ('Mindful Moments', 'A space for meditation, journaling, and mental wellness discussions.', 'wellness'),
  ('Code & Create', 'For developers and creators building productive tools and content.', 'technology'),
  ('Study Buddies', 'Find study partners and share learning resources.', 'education'),
  ('Fitness & Focus', 'Combining physical health with mental clarity.', 'fitness');

-- ============================================================================
-- Demo accounts (local development only)
-- Email: the addresses below · Password for all: demo123456
-- auth.users insert fires handle_new_user() -> profiles are auto-created.
-- ============================================================================
do $$
declare
  v_aarav uuid := gen_random_uuid();
  v_priya uuid := gen_random_uuid();
  v_rakesh uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, reauthentication_token,
                          email_change, email_change_token_current, email_change_token_new,
                          phone_change, phone_change_token,
                          is_sso_user, is_anonymous)
  values
    ('00000000-0000-0000-0000-000000000000', v_aarav, 'authenticated', 'authenticated', 'aarav@sanairo.dev',
     crypt('demo123456', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('sub', v_aarav::text, 'email', 'aarav@sanairo.dev', 'email_verified', true,
                        'username', 'aarav_focus', 'display_name', 'Aarav Mehta'),
     now(), now(), '', '', '', '', '', '', '', '', false, false),
    ('00000000-0000-0000-0000-000000000000', v_priya, 'authenticated', 'authenticated', 'priya@sanairo.dev',
     crypt('demo123456', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('sub', v_priya::text, 'email', 'priya@sanairo.dev', 'email_verified', true,
                        'username', 'priya_writes', 'display_name', 'Priya Sharma'),
     now(), now(), '', '', '', '', '', '', '', '', false, false),
    ('00000000-0000-0000-0000-000000000000', v_rakesh, 'authenticated', 'authenticated', 'rakesh@sanairo.dev',
     crypt('demo123456', gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     jsonb_build_object('sub', v_rakesh::text, 'email', 'rakesh@sanairo.dev', 'email_verified', true,
                        'username', 'rakesh_builds', 'display_name', 'Rakesh Gupta'),
     now(), now(), '', '', '', '', '', '', '', '', false, false);

  insert into auth.identities (id, user_id, identity_data, provider, provider_id,
                               last_sign_in_at, created_at, updated_at)
  values
    (gen_random_uuid(), v_aarav,
     jsonb_build_object('sub', v_aarav::text, 'email', 'aarav@sanairo.dev', 'email_verified', true),
     'email', v_aarav::text, now(), now(), now()),
    (gen_random_uuid(), v_priya,
     jsonb_build_object('sub', v_priya::text, 'email', 'priya@sanairo.dev', 'email_verified', true),
     'email', v_priya::text, now(), now(), now()),
    (gen_random_uuid(), v_rakesh,
     jsonb_build_object('sub', v_rakesh::text, 'email', 'rakesh@sanairo.dev', 'email_verified', true),
     'email', v_rakesh::text, now(), now(), now());

  -- Demo posts (mixed text + image, staggered created_at)
  insert into public.posts (author_id, media_url, media_type, caption, content_tags, created_at)
  values
    (v_aarav, null, 'text',
     'Day 42 of the 50-minute deep work protocol. The magic is not willpower — it is starting before you feel ready.',
     array['Focus Tip'], now() - interval '2 hours'),
    (v_priya, 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
     'image',
     'Morning meditation done before the inbox opened. Highly recommend the 5-minute guided session in the Focus tab 🧘',
     array['Learning', 'Focus Tip'], now() - interval '5 hours'),
    (v_rakesh, null, 'text',
     'Shipped a new feature with zero notifications enabled for 3 hours. Deep work > busy work.',
     array['Tech & Code'], now() - interval '9 hours'),
    (v_aarav, 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
     'image',
     'My study desk setup for the exam season. One screen, one notebook, one goal.',
     array['Study Hack'], now() - interval '1 day'),
    (v_priya, null, 'text',
     'Public speaking tip that changed my life: pause after every key sentence. Silence reads as confidence.',
     array['Public Speaking'], now() - interval '2 days');

  -- Demo follows (full mesh so the follow-graph feed path is exercised)
  insert into public.follows (follower_id, following_id) values
    (v_aarav, v_priya), (v_aarav, v_rakesh),
    (v_priya, v_aarav), (v_priya, v_rakesh),
    (v_rakesh, v_aarav), (v_rakesh, v_priya);
end $$;
