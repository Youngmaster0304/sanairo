import { supabase } from './supabase';

export interface ModerationResult {
  flagged: boolean;
  reason: string;
  categories: string[];
  /** 1-based warning number, or null when the server could not count it */
  warning_count: number | null;
  banned: boolean;
  /** True when media could not be classified and the post is held for review */
  pending: boolean;
}

const CLEAN: ModerationResult = {
  flagged: false,
  reason: '',
  categories: [],
  warning_count: null,
  banned: false,
  pending: false,
};

/**
 * Ask the `moderate-post` Edge Function to review a piece of content.
 *
 * For videos, pass the Cloudinary URLs of the frames extracted on the device;
 * the server classifies those frames exactly like a photo. The server reads the
 * stored post itself (caption + media), so the client cannot influence the
 * verdict by sending different text. This call never throws: if moderation is
 * unreachable the content stays up and a human review row is created, so a
 * classifier outage cannot block publishing.
 */
export async function moderatePost(postId: string, frameUrls?: string[]): Promise<ModerationResult> {
  try {
    const { data, error } = await supabase.functions.invoke('moderate-post', {
      body: {
        content_type: 'post',
        content_id: postId,
        frame_urls: frameUrls ?? [],
      },
    });
    if (error) {
      console.warn('Moderation unavailable:', error.message);
      return CLEAN;
    }
    const raw = (data ?? {}) as Partial<ModerationResult>;
    return {
      flagged: raw.flagged === true,
      reason: raw.reason || '',
      categories: Array.isArray(raw.categories) ? raw.categories : [],
      warning_count: typeof raw.warning_count === 'number' ? raw.warning_count : null,
      banned: raw.banned === true,
      pending: raw.pending === true,
    };
  } catch (e) {
    console.warn('Moderation request failed:', e);
    return CLEAN;
  }
}
