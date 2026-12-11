/**
 * Feed media helpers.
 *
 * Cloudinary can serve a still frame from any uploaded video by URL
 * transformation, which lets the feed show a real poster image instead of
 * downloading a multi-megabyte mp4 for every post in the list.
 */

/** `…/video/upload/v123/x.mp4` -> `…/video/upload/so_10p,w_720/v123/x.jpg` */
export function videoPosterUrl(mediaUrl: string, percent = 10): string | null {
  const match = mediaUrl.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+)\/video\/upload\/(.+)$/);
  if (!match) return null;
  const [, root, rest] = match;
  const stillPath = rest.replace(/\.(mp4|webm|mov|m4v|avi)$/i, '.jpg');
  return `${root}/video/upload/so_${percent}p,w_720/${stillPath}`;
}

/**
 * Playback URL that asks Cloudinary to deliver MP4 (H.264).
 *
 * Phone uploads can be MOV/HEIC-container or odd codecs that Android/iOS
 * WebViews often cannot decode at all (silent black/paused player). Asking
 * for f_mp4 on delivery makes every client play the same stream; sources
 * that are already MP4 pass through untouched apart from the transform.
 */
export function videoPlaybackUrl(mediaUrl: string): string {
  const match = mediaUrl.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+)\/video\/upload\/(.+)$/);
  if (!match) return mediaUrl;
  const [, root, rest] = match;
  if (/(^|\/|,)(a_auto|f_(mp4|auto|webm))/.test(rest)) return mediaUrl;
  return `${root}/video/upload/a_auto,f_mp4,q_auto/${rest}`;
}
