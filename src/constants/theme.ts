// ============================================================================
// Sanairo Design System Tokens
// ============================================================================

export const colors = {
  black: '#0D0D0D',
  gold: '#0095F6',
  pink: '#FF2E88',
  surfaceDark: '#1A1A1A',
  surfaceCard: '#161616',
  surfaceLight: '#FFFFFF',
  textPrimary: '#F5F5F5',
  textSecondary: '#9A9A9A',
  success: '#3DDC84',
  warning: '#FFB020',
};

export const radius = { 
  card: 16, 
  sheet: 24, 
  pill: 9999 
};

export const spacing = [4, 8, 12, 16, 24, 32];

export const fonts = {
  display: 'Poppins, sans-serif',
  title: 'Poppins, sans-serif',
  body: 'Inter, sans-serif',
  label: 'Inter, sans-serif',
};

export const contentTags = [
  'Learning',
  'Community',
  'Focus Tip',
  'Mindful',
  'Skill Up',
  'Book Notes',
  'Health & Gym',
  'Tech & Code',
] as const;

export type ContentTag = typeof contentTags[number];
