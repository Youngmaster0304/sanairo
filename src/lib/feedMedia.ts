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
