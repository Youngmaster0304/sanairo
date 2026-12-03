import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { AwsClient } from "npm:aws4fetch@1.0.20";
import { getSupabaseClient, corsHeaders, jsonResponse, errorResponse } from "../_shared/supabase.ts";

// ============================================================================
// r2-upload-url — mint short-lived presigned PUT URLs for Cloudflare R2.
//
// Flow: authenticated client asks for a URL -> this function validates the
// upload (purpose / type / size), builds a uid-scoped object key, and returns
// a SigV4 presigned PUT the client uses to upload directly to R2. Secrets live
// in supabase/.env (local) or the function's env vars (hosted). When R2 is not
// configured the function answers 503 { configured: false } so the client can
// fall back to Supabase Storage without breaking uploads.
// ============================================================================

const supabase = getSupabaseClient();

// Presigned PUT lifetime — short so a leaked URL is useless quickly.
const UPLOAD_TTL_SECONDS = 300;

// purpose -> object key folder + validation (mirrors the Supabase Storage buckets)
const PURPOSES: Record<string, { folder: string; maxBytes: number; types: string[] }> = {
  avatar: {
    folder: "avatars",
    maxBytes: 5 * 1024 * 1024,
    types: ["image/jpeg", "image/png", "image/webp"],
  },
  post: {
    folder: "post-media",
    maxBytes: 50 * 1024 * 1024,
    types: ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/quicktime"],
  },
  course: {
    folder: "course-content",
    maxBytes: 100 * 1024 * 1024,
    types: ["video/mp4", "video/quicktime", "application/pdf"],
  },
};

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "application/pdf": "pdf",
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        ...corsHeaders(),
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }

  try {
    if (req.method !== "POST") return errorResponse("Method not allowed", 405);

    // --- Auth: only signed-in users may request upload URLs
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return errorResponse("Missing authorization", 401);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return errorResponse("Unauthorized", 401);

    // --- R2 config check. 503 tells the client to use Supabase Storage instead.
    const accountId = Deno.env.get("R2_ACCOUNT_ID") ?? "";
    const accessKeyId = Deno.env.get("R2_ACCESS_KEY_ID") ?? "";
    const secretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY") ?? "";
    const bucket = Deno.env.get("R2_BUCKET") ?? "";
    const publicBase = (Deno.env.get("R2_PUBLIC_BASE") ?? "").replace(/\/+$/, "");
    if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicBase) {
      return jsonResponse({ configured: false, error: "R2 storage is not configured" }, 503);
    }

    // --- Input validation
    const body = await req.json();
    const purpose = String(body.purpose ?? "");
    const contentType = String(body.content_type ?? "").toLowerCase().split(";")[0].trim();
    const size = Number(body.size);

    const spec = PURPOSES[purpose];
    if (!spec) return errorResponse("Invalid purpose (expected avatar | post | course)");
    if (!spec.types.includes(contentType)) {
      return errorResponse(`Unsupported content type for ${purpose}: ${contentType || "none"}`);
    }
    if (!Number.isFinite(size) || size <= 0) return errorResponse("Invalid size");
    if (size > spec.maxBytes) {
      return errorResponse(
        `File exceeds the ${Math.round(spec.maxBytes / (1024 * 1024))}MB limit for ${purpose}`
      );
    }

    // --- Key: uid-scoped, same convention as Supabase Storage paths.
    // Avatars keep a stable name (overwrite = no orphaned objects); everything
    // else gets a fresh uuid per upload.
    const ext = EXT_BY_TYPE[contentType] ?? "bin";
    const filename = purpose === "avatar" ? `avatar.${ext}` : `${crypto.randomUUID()}.${ext}`;
    const key = `${spec.folder}/${user.id}/${filename}`;

    // --- Presign a PUT (SigV4; region "auto" is Cloudflare R2's convention).
    // X-Amz-Expires must be on the URL *before* signing so it is covered by
    // the signature — aws4fetch defaults it to 86400 for S3 when absent.
    const endpoint =
      `https://${accountId}.r2.cloudflarestorage.com/${bucket}/${key}` +
      `?X-Amz-Expires=${UPLOAD_TTL_SECONDS}`;
    const aws = new AwsClient({ accessKeyId, secretAccessKey, service: "s3", region: "auto" });
    const signed = await aws.sign(endpoint, {
      method: "PUT",
      headers: { "content-type": contentType },
      aws: { signQuery: true },
    });

    return jsonResponse({
      configured: true,
      method: "PUT",
      upload_url: signed.url,
      // The client must send exactly this content-type on the PUT (it is part
      // of the signature).
      content_type: contentType,
      key,
      public_url: `${publicBase}/${key}`,
      expires_in: UPLOAD_TTL_SECONDS,
    });
  } catch (err) {
    console.error("r2-upload-url error:", err);
    return errorResponse("Internal error", 500);
  }
});
