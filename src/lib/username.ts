/**
 * One rulebook for @usernames (mirrors the DB constraint in
 * supabase/migrations/012_username_policy.sql):
 *   3–24 chars, lowercase letters, digits, dot and underscore,
 *   starting with a letter or digit, unique regardless of case.
 */
export const USERNAME_MIN = 3;
export const USERNAME_MAX = 24;
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._]{2,23}$/;

/** Handles that would be confusing as a personal @username. */
const RESERVED = new Set([
  'sanairo',
  'admin',
  'administrator',
  'support',
  'help',
  'about',
  'login',
  'logout',
  'signup',
  'explore',
  'reels',
  'profile',
  'settings',
  'messages',
  'notifications',
  'api',
  'www',
  'official',
  'team',
  'root',
  'system',
  'moderator',
]);

/** Lowercase, trim a leading @, and drop characters usernames never contain. */
export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
}

/** Best-effort handle derived from an email or display name. */
export function suggestUsername(source: string): string {
  const local = (source.split('@')[0] || '').toLowerCase();
  let base = normalizeUsername(local).replace(/^[^a-z0-9]+/, '').slice(0, USERNAME_MAX);
  if (base.length < USERNAME_MIN) base = (base + 'user').slice(0, USERNAME_MIN);
  return base;
}

/** Human message for a username that breaks the rules, or null when valid. */
export function validateUsername(username: string): string | null {
  const u = username.trim();
  if (u.length === 0) return 'Pick a username.';
  if (u.length < USERNAME_MIN) return `Usernames need at least ${USERNAME_MIN} characters.`;
  if (u.length > USERNAME_MAX) return `Usernames can be up to ${USERNAME_MAX} characters.`;
  if (u !== u.toLowerCase()) return 'Usernames can only use lowercase letters.';
  if (!/^[a-z0-9]/.test(u)) return 'Start your username with a letter or number.';
  if (!USERNAME_PATTERN.test(u)) return 'Use only letters, numbers, dots and underscores.';
  if (RESERVED.has(u)) return 'That username is reserved. Try another.';
  return null;
}

/** True when the value is a syntactically valid handle (used before DB lookups). */
export function isValidUsername(username: string): boolean {
  return validateUsername(username) === null;
}
