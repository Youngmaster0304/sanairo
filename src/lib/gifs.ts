/**
 * GIF search.
 *
 * Tenor's public API was switched off on 30 June 2026, so this talks to Klipy,
 * the replacement built by the former Tenor team.
 *
 * Klipy's real response envelope is { result, data: { data: [...], has_next } },
 * and each item exposes `file.{xs,sm,md,hd}.{gif,webp,jpg,mp4,webm}.url`. The
 * parser below also understands Tenor (`media_formats`) and Giphy (`images`)
 * shapes, because that keeps the file honest if the provider swaps again.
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

function urlOf(value: unknown): string | null {
  const obj = asObject(value);
  return obj && typeof obj.url === 'string' ? obj.url : null;
}

/** Klipy: file.<size>.<format>.url, where size is xs | sm | md | hd. */
function klipyUrl(file: Loose | null, sizes: string[], formats: string[]): string | null {
  if (!file) return null;
  for (const size of sizes) {
    const variant = asObject(file[size]);
    if (!variant) continue;
    for (const format of formats) {
      const url = urlOf(variant[format]);
      if (url) return url;
    }
  }
  return null;
}

function pickUrls(item: Loose): { preview: string; full: string } | null {
  // Klipy shape.
  const file = asObject(item.file);
  if (file) {
    // xs keeps the grid light (10–60 KB per tile).
    const preview = klipyUrl(file, ['xs', 'sm', 'md'], ['webp', 'jpg', 'gif']);
    // Animated webp is ~4x smaller than the equivalent gif at the same width,
    // and every WebView Sanairo runs in supports it.
    const full = klipyUrl(file, ['md', 'sm', 'hd'], ['webp', 'gif', 'jpg']);
    if (preview && full) return { preview, full };
  }

  // Tenor / Klipy-legacy shape: media_formats.{tinygif,mediumgif,gif}.url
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

  // Giphy shape: images.fixed_width / images.original
  const images = asObject(item.images);
  if (images) {
    const preview = urlOf(images.fixed_width) || urlOf(images.preview_gif) || urlOf(images.original);
    const full = urlOf(images.original) || preview;
    if (preview && full) return { preview, full };
  }

  // Flat entries: { url } or { gif_url }
  const url = (item.gif_url as string) || (item.url as string) || null;
  return url ? { preview: url, full: url } : null;
}

/** Pulls the result array out of whichever envelope the provider returns. */
function extractItems(body: unknown): Loose[] {
  const root = asObject(body);
  if (!root) return [];

  const data = asObject(root.data);
  const candidates: unknown[] = [
    data?.data, // Klipy: { result, data: { data: [...] } }
    root.results, // Tenor
    root.data,
    root.gifs,
    root.items,
    data?.results,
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

/**
 * Klipy's test tier is 100 requests/hour for the whole key, and the picker
 * queries on typing. Caching per query keeps repeat taps and revisits free.
 */
const cache = new Map<string, GifResult[]>();
const CACHE_LIMIT = 40;

function remember(key: string, results: GifResult[]): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, results);
}

/** Trending GIFs, or search results when a query is given. */
export async function searchGifs(query: string, signal?: AbortSignal): Promise<GifResult[]> {
  if (!KLIPY_KEY) return [];

  const trimmed = query.trim();
  const cached = cache.get(trimmed.toLowerCase());
  if (cached) return cached;

  const path = trimmed ? 'gifs/search' : 'gifs/trending';
  const params = new URLSearchParams({ page: '1', per_page: '24' });
  if (trimmed) params.set('q', trimmed);

  let res: Response;
  try {
    res = await fetch(`${KLIPY_BASE}/${encodeURIComponent(KLIPY_KEY)}/${path}?${params.toString()}`, {
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Error('offline');
  }

  if (res.status === 429) throw new Error('rate-limited');
  if (!res.ok) throw new Error(`gif-search-${res.status}`);

  const body = await res.json();
  const results = normalize(extractItems(body));
  remember(trimmed.toLowerCase(), results);
  return results;
}
