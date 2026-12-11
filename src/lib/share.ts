/**
 * Sharing a post out of the app.
 *
 * Native (Android) uses the OS share sheet through @capacitor/share, the web
 * uses the Web Share API when the browser has it, and as a last resort the
 * link is copied to the clipboard so the action never silently does nothing.
 *
 * The link itself must always point at the public web app. Inside the Android
 * WebView `location.origin` is `https://localhost`, so deriving the link from
 * the current window produced URLs that were dead for every recipient — the
 * share sheet opened, the message sent, and the link did nothing.
 */
import { Capacitor } from '@capacitor/core';

/** Public web build. Overridable at build time with VITE_PUBLIC_APP_URL. */
const FALLBACK_PUBLIC_URL = 'https://youngmaster0304.github.io/sanairo';

export interface ShareablePost {
  id: string;
  caption?: string | null;
  author?: { username?: string | null } | null;
}

function publicAppUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined)?.trim();
  const base = (configured || FALLBACK_PUBLIC_URL).replace(/\/+$/, '');

  // Web builds should share their own origin, so a self-hosted deployment
  // keeps working without configuration.
  if (typeof window !== 'undefined' && !Capacitor.isNativePlatform()) {
    const { protocol, origin, pathname } = window.location;
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    if (/^https?:$/.test(protocol) && !local) {
      const dir = pathname.replace(/[^/]*$/, '').replace(/\/+$/, '');
      return `${origin}${dir}`;
    }
  }
  return base;
}

export function postWebLink(postId: string): string {
  return `${publicAppUrl()}/?post=${encodeURIComponent(postId)}`;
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

  // Native share sheet (Android).
  if (Capacitor.isNativePlatform()) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: 'Sanairo', text, url, dialogTitle: 'Share this post' });
      return 'shared';
    } catch (err) {
      const message = String((err as Error)?.message || err);
      // Dismissing the chooser is a normal action, not a failure.
      if (/cancel/i.test(message)) return 'shared';
      // Anything else: fall through to the clipboard so the tap still works.
    }
  } else if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: 'Sanairo', text, url });
      return 'shared';
    } catch (err) {
      const name = String((err as Error)?.name || err);
      if (/abort|cancel/i.test(name)) return 'shared';
    }
  }

  const copied = await copyToClipboard(`${text}\n${url}`);
  return copied ? 'copied' : 'failed';
}

/** Share a profile: the link opens the app, the text names the account. */
export async function shareProfile(username: string): Promise<ShareOutcome> {
  const url = `${publicAppUrl()}/?u=${encodeURIComponent(username)}`;
  const text = `Follow @${username} on Sanairo`;

  if (Capacitor.isNativePlatform()) {
    try {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title: 'Sanairo', text, url, dialogTitle: 'Share profile' });
      return 'shared';
    } catch (err) {
      if (/cancel/i.test(String((err as Error)?.message || err))) return 'shared';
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

/** Explicit "copy link" action, used where a share sheet is not appropriate. */
export async function copyPostLink(postId: string): Promise<boolean> {
  return copyToClipboard(postWebLink(postId));
}
