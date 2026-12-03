import { createClient } from '@supabase/supabase-js';

export const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
export const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ============================================================================
// Mock Seed Data for Standalone UI Demonstration & Testing
// ============================================================================

export const MOCK_CURRENT_USER = {
  id: 'usr_01',
  username: 'abhinav_jha',
  display_name: 'Abhinav Jha',
  avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
  bio: 'Co-founder @ Sanairo | IIT Madras | Building productive tech tools',
  interests: ['Coding', 'Meditation', 'Deep Work', 'Public Speaking'],
  role: 'admin' as const,
  productivity_goal: '2 hours deep work daily',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const MOCK_GROWTH_CIRCLES = [
  {
    id: 'gc_1',
    username: 'rakesh_g',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
    active_course: 'Productive Screen Time',
    streak_days: 14,
    has_unseen: true,
  },
  {
    id: 'gc_2',
    username: 'priya_m',
    avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
    active_course: 'Meditation 101',
    streak_days: 9,
    has_unseen: true,
  },
  {
    id: 'gc_3',
    username: 'rohan_code',
    avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=80',
    active_course: 'Public Speaking',
    streak_days: 21,
    has_unseen: false,
  },
  {
    id: 'gc_4',
    username: 'ananya_design',
    avatar_url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80',
    active_course: 'Creative Writing',
    streak_days: 5,
    has_unseen: false,
  },
];

export const MOCK_POSTS = [
  {
    id: 'post_1',
    author_id: 'usr_02',
    author: {
      id: 'usr_02',
      username: 'rakesh_g',
      display_name: 'Rakesh Gupta',
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80',
      bio: 'Founder @ Sanairo | Redesigning social media',
      interests: ['Productivity', 'Startups'],
      role: 'admin' as const,
      productivity_goal: '90 min deep focus',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    media_url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
    media_type: 'image' as const,
    caption: 'Finished a 50-min Deep Work block on Sanairo focus timer! Remember: real growth happens when you trade mindless scrolling for intentional building. 💡🔥',
    content_tags: ['Focus Tip', 'Learning'],
    visibility: 'visible' as const,
    like_count: 142,
    comment_count: 18,
    is_liked_by_user: true,
    created_at: '2 hours ago',
  },
  {
    id: 'post_2',
    author_id: 'usr_03',
    author: {
      id: 'usr_03',
      username: 'mindful_priya',
      display_name: 'Priya Sharma',
      avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80',
      bio: 'Wellness practitioner & mindfulness coach',
      interests: ['Meditation', 'Yoga'],
      role: 'user' as const,
      productivity_goal: 'Daily meditation',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    media_url: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80',
    media_type: 'image' as const,
    caption: 'Morning meditation session complete! Here are 3 simple breathing exercises to reset your nervous system when feeling overwhelmed by notification noise 🌿✨',
    content_tags: ['Mindful', 'Health & Gym'],
    visibility: 'visible' as const,
    like_count: 289,
    comment_count: 34,
    is_liked_by_user: false,
    created_at: '5 hours ago',
  },
  {
    id: 'post_3',
    author_id: 'usr_04',
    author: {
      id: 'usr_04',
      username: 'tech_dev_hub',
      display_name: 'Dev Community Mumbai',
      avatar_url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=300&q=80',
      bio: 'Building open source & productive dev tools in Mumbai',
      interests: ['Coding', 'Open Source'],
      role: 'user' as const,
      productivity_goal: 'Build daily',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    media_url: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=800&q=80',
    media_type: 'image' as const,
    caption: 'Highlights from our weekend hackathon! 45 developers came together to build focus tools and digital wellbeing extensions. High energy, zero distractions! 🚀⚡',
    content_tags: ['Community', 'Tech & Code'],
    visibility: 'visible' as const,
    like_count: 512,
    comment_count: 67,
    is_liked_by_user: true,
    created_at: '1 day ago',
  },
];

export const MOCK_COMMUNITIES = [
  {
    id: 'comm_1',
    name: 'Productivity Hub',
    description: 'Share focus tips, accountability check-ins, and study frameworks with fellow productivity builders.',
    category: 'productivity',
    cover_url: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=600&q=80',
    member_count: 1420,
    is_joined: true,
    created_by: 'usr_01',
    created_at: new Date().toISOString(),
  },
  {
    id: 'comm_2',
    name: 'Mindful Moments',
    description: 'A space for guided meditation, journaling prompts, and daily digital detox check-ins.',
    category: 'wellness',
    cover_url: 'https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=600&q=80',
    member_count: 980,
    is_joined: false,
    created_by: 'usr_03',
    created_at: new Date().toISOString(),
  },
  {
    id: 'comm_3',
    name: 'Code & Create',
    description: 'For developers, designers, and creators building tools that empower human potential.',
    category: 'technology',
    cover_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=600&q=80',
    member_count: 2350,
    is_joined: true,
    created_by: 'usr_02',
    created_at: new Date().toISOString(),
  },
];

export const MOCK_EVENTS = [
  {
    id: 'event_1',
    community_id: 'comm_1',
    title: 'Weekend Deep Work Sprint',
    description: 'Join a 2-hour silent focus session over Zoom with Pomodoro breaks and objective sharing.',
    location: 'Online (Sanairo Live)',
    is_online: true,
    starts_at: 'Saturday, 10:00 AM',
    ends_at: 'Saturday, 12:00 PM',
    rsvp_count: 84,
    user_rsvp: 'going' as const,
    created_by: 'usr_01',
  },
  {
    id: 'event_2',
    community_id: 'comm_3',
    title: 'Mumbai Tech & Wellbeing Meetup',
    description: 'In-person discussion on building tech that respects human focus & mental health in Tier 1 cities.',
    location: 'BKC, Mumbai',
    is_online: false,
    starts_at: 'Sunday, 4:00 PM',
    ends_at: 'Sunday, 6:30 PM',
    rsvp_count: 140,
    user_rsvp: 'interested' as const,
    created_by: 'usr_02',
  },
];

export const MOCK_COURSES = [
  {
    id: 'course_1',
    title: 'Productive Screen Time',
    description: 'Transform your social media habits into learning opportunities and break dopamine loops.',
    category: 'productivity',
    difficulty: 'beginner' as const,
    total_lessons: 4,
    completed_lessons: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'course_2',
    title: 'Introduction to Meditation',
    description: 'Learn foundational mindfulness techniques for razor-sharp focus and stress reduction.',
    category: 'wellness',
    difficulty: 'beginner' as const,
    total_lessons: 5,
    completed_lessons: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'course_3',
    title: 'Public Speaking 101',
    description: 'Master public speaking, clear articulation, and room control with actionable frameworks.',
    category: 'skills',
    difficulty: 'intermediate' as const,
    total_lessons: 6,
    completed_lessons: 0,
    created_at: new Date().toISOString(),
  },
];
