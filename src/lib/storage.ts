import { supabase, supabaseUrl, supabaseAnonKey } from './supabase';

// ============================================================================
// Storage helpers — media uploads with three backends:
//
//   1. Cloudinary (VITE_STORAGE_BACKEND=cloudinary):
//      a. ask the `cloudinary-sign` Edge Function for a SHA-1 signature, then
//         POST the file straight to Cloudinary's upload API. CDN-served reads.
//      b. when the signing function is unconfigured/unreachable, upload with a
//         restricted **unsigned upload preset** (VITE_CLOUDINARY_CLOUD_NAME +
//         VITE_CLOUDINARY_PRESET_POST / VITE_CLOUDINARY_PRESET_AVATAR) —
//         no secrets in the client; restrictions live server-side in the preset.
//   2. Cloudflare R2 (VITE_STORAGE_BACKEND=r2):
//      ask the `r2-upload-url` Edge Function for a presigned PUT, then upload
//      directly to R2. Zero egress fees, CDN-served reads — the scale path.
//   3. Supabase Storage (default, and the fallback whenever Cloudinary/R2 is
//      not configured or an upload fails, so uploads never break).
//
// Path convention keeps every user inside their own folder:
//   post-media/{uid}/{uuid}.{ext}
//   avatars/{uid}/avatar.{ext}
// ============================================================================

const STORAGE_BACKEND = (import.meta.env.VITE_STORAGE_BACKEND || 'supabase').toLowerCase();

// Cloudinary unsigned uploads — cloud name + preset name are public by design;
// restrictions (folder, formats, size, unique filenames) are enforced in the
// preset server-side. The API secret NEVER reaches the client.
const CLOUDINARY_CLOUD_NAME = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
const CLOUDINARY_PRESET_POST = String(import.meta.env.VITE_CLOUDINARY_PRESET_POST || '').trim();
const CLOUDINARY_PRESET_AVATAR = String(import.meta.env.VITE_CLOUDINARY_PRESET_AVATAR || '').trim();

const POST_MEDIA_BUCKET = 'post-media';
const AVATARS_BUCKET = 'avatars';

type UploadPurpose = 'avatar' | 'post' | 'course';

interface R2Ticket {
  configured: boolean;
  upload_url: string;
  /** Exact Content-Type the presigned PUT was signed with — must be sent as-is */
  content_type: string;
  public_url: string;
}

/** Signature minted by the `cloudinary-sign` Edge Function (API secret stays server-side) */
interface CloudinaryTicket {
  configured: boolean;
  upload_url: string;
  api_key: string;
  timestamp: number;
  signature: string;
  /** Fields that were signed — must be posted verbatim alongside the file */
  fields: Record<string, string>;
}

/** Lowercase extension from a File/Blob name, jpg fallback */
function extOf(name: string | undefined, fallback = 'jpg'): string {
  const ext = (name || '').split('.').pop()?.toLowerCase();
  return ext && /^[a-z0-9]{1,5}$/.test(ext) ? ext : fallback;
}

/**
 * Upload to Cloudflare R2 via a presigned PUT from the `r2-upload-url`
 * Edge Function. Returns the public URL, or null when R2 is unconfigured,
 * unreachable, or the transfer fails — callers fall back to Supabase Storage.
 */
async function uploadViaR2(file: File, purpose: UploadPurpose): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const contentType = (file.type || '').toLowerCase().split(';')[0].trim();

    // 1. Mint a presigned PUT URL (authenticated + server-side validated)
    const res = await fetch(`${supabaseUrl}/functions/v1/r2-upload-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ purpose, content_type: contentType, size: file.size }),
    });
    if (!res.ok) return null;

    const ticket = (await res.json()) as R2Ticket;
    if (!ticket.configured || !ticket.upload_url || !ticket.public_url) return null;

    // 2. Upload directly to R2 (bypasses the app servers entirely)
    const put = await fetch(ticket.upload_url, {
      method: 'PUT',
      headers: { 'content-type': ticket.content_type || contentType },
      body: file,
    });
    if (!put.ok) {
      console.warn(`[storage] R2 PUT failed (${put.status}) — falling back to Supabase Storage`);
      return null;
    }
    return ticket.public_url;
  } catch (err) {
    console.warn('[storage] R2 upload failed — falling back to Supabase Storage:', err);
    return null;
  }
}

/**
 * Upload to Cloudinary via a signature from the `cloudinary-sign` Edge
 * Function. Returns the canonical `secure_url`, or null when Cloudinary is
 * unconfigured, unreachable, or the transfer fails — callers then fall back
 * to Supabase Storage.
 */
async function uploadViaCloudinary(file: File, purpose: UploadPurpose): Promise<string | null> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;

    const contentType = (file.type || '').toLowerCase().split(';')[0].trim();

    // 1. Get a signature (authenticated + server-side validated & signed)
    const res = await fetch(`${supabaseUrl}/functions/v1/cloudinary-sign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ purpose, content_type: contentType, size: file.size }),
    });
    if (!res.ok) return null;

    const ticket = (await res.json()) as CloudinaryTicket;
    if (!ticket.configured || !ticket.upload_url || !ticket.signature) return null;

    // 2. POST the file + signed fields straight to Cloudinary (multipart)
    const form = new FormData();
    form.append('file', file);
    form.append('api_key', ticket.api_key);
    form.append('timestamp', String(ticket.timestamp));
    form.append('signature', ticket.signature);
    for (const [key, value] of Object.entries(ticket.fields)) form.append(key, value);

    const put = await fetch(ticket.upload_url, { method: 'POST', body: form });
    if (!put.ok) {
      console.warn(`[storage] Cloudinary upload failed (${put.status}) — falling back to Supabase Storage`);
      return null;
    }

    // Cloudinary returns `secure_url` — the canonical public CDN URL.
    const result = (await put.json()) as { secure_url?: string };
    return result.secure_url || null;
  } catch (err) {
    console.warn('[storage] Cloudinary upload failed — falling back to Supabase Storage:', err);
    return null;
  }
}

/**
 * Upload to Cloudinary using a restricted **unsigned** upload preset.
 * No secrets in the client. Used when `cloudinary-sign` is unconfigured,
 * unreachable, or errors. Returns null when unconfigured/failing so callers
 * fall back to Supabase Storage.
 */
async function uploadViaCloudinaryUnsigned(file: File, purpose: UploadPurpose): Promise<string | null> {
  try {
    if (!CLOUDINARY_CLOUD_NAME) return null;

    const preset = purpose === 'avatar' ? CLOUDINARY_PRESET_AVATAR : CLOUDINARY_PRESET_POST;
    if (!preset) return null;

    const type = (file.type || '').toLowerCase();
    const resourceType = type.startsWith('video/') ? 'video' : 'image';

    // Compress at ingest (same recipe as the signed path). Presets sometimes
    // forbid transformations — if the compressed attempt is rejected, retry
    // the plain upload instead of failing the whole post.
    const compressed: Record<string, string> =
      purpose === 'post' && resourceType === 'video'
        ? { transformation: 'w_1080,q_auto:good,a_auto', format: 'mp4' }
        : purpose === 'post' && type !== 'image/gif'
          ? { transformation: 'w_2048,q_auto:good' }
          : purpose === 'avatar'
            ? { transformation: 'w_512,q_auto:good' }
            : {};

    for (const extra of [compressed, {}]) {
      const form = new FormData();
      form.append('file', file);
      form.append('upload_preset', preset);
      if (resourceType === 'video' && extra.format) form.append('format', extra.format);
      if (extra.transformation) form.append('transformation', extra.transformation);

      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/${resourceType}/upload`, {
        method: 'POST',
        body: form,
      });
      if (res.ok) {
        const result = (await res.json()) as { secure_url?: string };
        if (result.secure_url) return result.secure_url;
      } else {
        console.warn(`[storage] Cloudinary unsigned upload failed (${res.status}) — retrying/falling back`);
        if (Object.keys(extra).length === 0) return null;
      }
    }
    return null;
  } catch (err) {
    console.warn('[storage] Cloudinary unsigned upload failed — falling back to Supabase Storage:', err);
    return null;
  }
}

/**
 * Re-encode JPEGs with their EXIF orientation baked in. Phone cameras store
 * rotated pixels + an orientation flag; some viewers (and the CDN) drop the
 * flag, so photos arrived sideways. Decoding with from-image and drawing to
 * canvas produces upright pixels (and strips location metadata). Any failure
 * falls back to the original file.
 */
async function normalizeImageOrientation(file: File): Promise<File> {
  const type = (file.type || '').toLowerCase();
  if (type !== 'image/jpeg' && type !== 'image/jpg') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    if (!bitmap || bitmap.width === 0) return file;
    const canvas = document.createElement('canvas');
    // Cap the longest edge at 2048px: phone originals are often 4000px+
    // multi-megabyte JPEGs that no feed ever displays at full size.
    const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/**
 * Upload post media (image/video, ≤ 50MiB) and return its public URL.
 * Throws with a user-safe message on failure.
 */
export async function uploadPostMedia(file: File, userId: string): Promise<string> {
  // Cloudinary accepts up to 100MB and recompresses at ingest. The Supabase
  // Storage fallback bucket is capped lower, so oversized files effectively
  // require Cloudinary (the configured backend) — which is the norm.
  if (file.size > 100 * 1024 * 1024) {
    throw new Error('File is too large. Maximum size is 100MB.');
  }
  file = await normalizeImageOrientation(file);

  if (STORAGE_BACKEND === 'cloudinary') {
    const url = (await uploadViaCloudinary(file, 'post')) || (await uploadViaCloudinaryUnsigned(file, 'post'));
    if (url) return url;
  } else if (STORAGE_BACKEND === 'r2') {
    const url = await uploadViaR2(file, 'post');
    if (url) return url;
  }

  const path = `${userId}/${crypto.randomUUID()}.${extOf(file.name)}`;
  const { error } = await supabase.storage
    .from(POST_MEDIA_BUCKET)
    .upload(path, file, { cacheControl: '31536000', upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  const { data } = supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/** Upload/replace the user's avatar and return its public URL */
export async function uploadAvatar(file: File, userId: string): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Avatar must be 5MB or smaller.');
  }
  file = await normalizeImageOrientation(file);

  if (STORAGE_BACKEND === 'cloudinary') {
    // Cloudinary avatar public_id is stable (avatar, overwritten in place), so
    // the URL never changes — bust any cached copy explicitly.
    const url = (await uploadViaCloudinary(file, 'avatar')) || (await uploadViaCloudinaryUnsigned(file, 'avatar'));
    if (url) return `${url}?v=${Date.now()}`;
  } else if (STORAGE_BACKEND === 'r2') {
    // The R2 avatar key is stable (avatar.ext, overwritten in place), so the
    // URL never changes — bust any cached copy explicitly.
    const url = await uploadViaR2(file, 'avatar');
    if (url) return `${url}?v=${Date.now()}`;
  }

  const path = `${userId}/avatar.${extOf(file.name)}`;
  const { error } = await supabase.storage
    .from(AVATARS_BUCKET)
    .upload(path, file, { cacheControl: '31536000', upsert: true });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path);
  // upsert keeps the same path, but bust any cached copy with a version param
  return `${data.publicUrl}?v=${Date.now()}`;
}
