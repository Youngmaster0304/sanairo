/**
 * Sharing a post out of the app.
 *
 * Native (Android) uses the OS share sheet through @capacitor/share, the web
 * uses the Web Share API when the browser has it, and as a last resort the
 * link is copied to the clipboard so the action never silently does nothing.
 */
import { Capacitor } from '@capacitor/core';

export interface ShareablePost {
  id: string;
  caption?: string | null;
  author?: { username?: string | null } | null;
}

export function postWebLink(postId: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${baseUrl}?post=${postId}`;
}

function shareText(post: ShareablePost): string {
  const author = post.author?.username ? `@${post.author.username}` : 'Someone';
  const caption = post.caption?.trim();
  return caption ? `${author} on Sanairo: “${caption}”` : `${author} shared a post on Sanairo`;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export type ShareOutcome = 'shared' | 'copied' | 'failed';

export async function sharePost(post: ShareablePost): Promise<ShareOutcome> {
  const url = postWebLink(post.id);
  const text = shareText(post);

  // Native share sheet (Android). The plugin rejects when the user dismisses
  // the sheet, which is not an error worth reporting to the user.
  if (Capacitor.isNativePlatform()) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: 'Sanairo', text, url, dialogTitle: 'Share this post' });
      return 'shared';
    } catch (err) {
      const message = String((err as Error)?.message || err);
      if (/cancel/i.test(message)) return 'shared';
      // Fall through to clipboard so the tap still does something useful.
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Sanairo', text, url });
      return 'shared';
    } catch (err) {
      if (/abort|cancel/i.test(String((err as Error)?.name || err))) return 'shared';
    }
  }

  const copied = await copyToClipboard(`${text}\n${url}`);
  return copied ? 'copied' : 'failed';
}
