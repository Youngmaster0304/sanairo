/**
 * GIF search.
 *
 * Tenor's public API was switched off on 30 June 2026, so this talks to Klipy,
 * the replacement built by the former Tenor team. Klipy keeps Tenor's response
 * shape (`results[]` with `media_formats`), which is why the parsing below still
 * looks Tenor-shaped.
 *
 * With no key configured the GIF tab is hidden entirely: shipping a dead tab, or
 * telling end users to add a build-time environment variable, is worse than not
 * offering GIFs at all. Emoji always work because they are bundled locally.
 */

const KLIPY_KEY = (import.meta.env.VITE_KLIPY_API_KEY as string | undefined)?.trim();
const KLIPY_BASE = 'https://api.klipy.com/api/v1';

export const isGifSearchEnabled = Boolean(KLIPY_KEY);

export interface GifResult {
  id: string;
  title: string;
  /** Small looping preview shown in the grid. */
  previewUrl: string;
  /** Full-size file that gets posted into the comment. */
  fullUrl: string;
}

type Loose = Record<string, unknown>;

function asObject(value: unknown): Loose | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : null;
}

function asArray(value: unknown): Loose[] {
  if (Array.isArray(value)) return value.filter((v): v is Loose => !!asObject(v));
  return [];
}

/** Finds the first url string on a media entry. */
function urlOf(entry: unknown): string | null {
  const obj = asObject(entry);
  if (!obj) return null;
  if (typeof obj.url === 'string') return obj.url;
  return null;
}

function pickUrls(item: Loose): { preview: string; full: string } | null {
  // Tenor / Klipy shape: media_formats.{tinygif,mediumgif,gif}.url
  const formats = asObject(item.media_formats) ?? asObject(item.mediaFormats);
  if (formats) {
    const preview =
      urlOf(formats.tinygif) ||
      urlOf(formats.tiny_gif) ||
      urlOf(formats.tinywebp) ||
      urlOf(formats.mediumgif) ||
      urlOf(formats.gif);
    const full = urlOf(formats.gif) || urlOf(formats.mediumgif) || preview;
    if (preview && full) return { preview, full };
  }

  // Giphy-ish shape: images.fixed_width / images.original
  const images = asObject(item.images);
  if (images) {
    const preview = urlOf(images.fixed_width) || urlOf(images.preview_gif) || urlOf(images.original);
    const full = urlOf(images.original) || preview;
    if (preview && full) return { preview, full };
  }

  // Already-flat entries: { url } or { gif_url } or { file: { url } }
  const flat = urlOf(item.file) || urlOf(item);
  const fallback = (item.gif_url as string) || (item.url as string);
  if (flat || fallback) {
    const url = flat || fallback;
    return url ? { preview: url, full: url } : null;
  }

  return null;
}

/** Pulls the result array out of whichever envelope the provider returns. */
function extractItems(body: unknown): Loose[] {
  const root = asObject(body);
  if (!root) return [];

  const candidates: unknown[] = [
    root.results,
    root.data,
    root.gifs,
    root.items,
    asObject(root.data)?.data,
    asObject(root.data)?.results,
  ];

  for (const candidate of candidates) {
    const arr = asArray(candidate);
    if (arr.length) return arr;
  }
  return [];
}

function normalize(items: Loose[]): GifResult[] {
  const out: GifResult[] = [];
  items.forEach((item, index) => {
    const urls = pickUrls(item);
    if (!urls) return;
    out.push({
      id: String(item.id ?? item.slug ?? index),
      title: String(item.title ?? item.content_description ?? 'GIF'),
      previewUrl: urls.preview,
      fullUrl: urls.full,
    });
  });
  return out;
}

/** Trending GIFs, or search results when a query is given. */
export async function searchGifs(query: string, signal?: AbortSignal): Promise<GifResult[]> {
  if (!KLIPY_KEY) return [];

  const trimmed = query.trim();
  const path = trimmed ? 'gifs/search' : 'gifs/trending';
  const params = new URLSearchParams({ page: '1', per_page: '24' });
  if (trimmed) params.set('q', trimmed);

  const res = await fetch(`${KLIPY_BASE}/${encodeURIComponent(KLIPY_KEY)}/${path}?${params.toString()}`, {
    signal,
  });
  if (!res.ok) throw new Error(`gif-search-${res.status}`);

  const body = await res.json();
  return normalize(extractItems(body));
}
