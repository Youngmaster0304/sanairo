/**
 * Shared personalization vocabulary used by the first-run onboarding flow and
 * the Edit profile sheet, so a field picked at signup can be changed later.
 */
export const POPULAR_FIELDS = [
  'AI',
  'Technology',
  'Finance & Investing',
  'Learning',
  'Machine Learning',
  'Productivity',
  'Health & Fitness',
  'Career Growth',
];

export const FIELD_GROUPS: { label: string; fields: string[] }[] = [
  { label: 'Technology', fields: ['AI', 'Machine Learning', 'Technology', 'Coding & Software', 'Gadgets & Apps', 'Cybersecurity', 'Data Science'] },
  { label: 'Finance & Career', fields: ['Finance & Investing', 'Startups', 'Business', 'Marketing', 'Career Growth', 'Freelancing'] },
  { label: 'Learning & Mind', fields: ['Learning', 'Books', 'Productivity', 'Mindfulness', 'Psychology', 'Languages', 'Study Techniques'] },
  { label: 'Creative', fields: ['Design', 'Music', 'Film & Video', 'Photography', 'Writing', 'Art', 'Content Creation'] },
  { label: 'Lifestyle', fields: ['Health & Fitness', 'Nutrition', 'Travel', 'Food & Cooking', 'Sports', 'Fashion'] },
  { label: 'Community', fields: ['Community', 'Events & Meetups', 'Social Impact', 'Gaming', 'Memes & Fun'] },
];

export const GOAL_SUGGESTIONS = [
  '30 min study daily',
  '1 hour deep work daily',
  '2 hours deep work daily',
  'Read 20 pages daily',
  'No phone first hour',
];

export const MAX_INTERESTS = 12;

/** Number of distinct built-in fields offered across popular picks and groups. */
export function countAllFields(): number {
  return new Set([...POPULAR_FIELDS, ...FIELD_GROUPS.flatMap((g) => g.fields)]).size;
}

// Per-user, device-local marker: once someone skips (or closes) the welcome
// sheet we stop auto-opening it, while their profile stays editable.
const dismissedKey = (userId: string) => `sanairo.onboardingDismissed.${userId}`;

export function isOnboardingDismissed(userId: string | null | undefined): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(dismissedKey(userId)) === '1';
  } catch {
    return false;
  }
}

export function markOnboardingDismissed(userId: string | null | undefined): void {
  if (!userId) return;
  try {
    localStorage.setItem(dismissedKey(userId), '1');
  } catch {
    /* private mode / storage disabled */
  }
}
