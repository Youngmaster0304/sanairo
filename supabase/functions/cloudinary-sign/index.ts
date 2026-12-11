import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, corsHeaders, jsonResponse, errorResponse } from "../_shared/supabase.ts";

// ============================================================================
// cloudinary-sign — mint short-lived signed upload parameters for Cloudinary.
//
// Flow: authenticated client asks for a signature -> this function validates
// the upload (purpose / type / size), builds a uid-scoped public_id, and
// returns the api_key + timestamp + SHA-1 signature the client needs to POST
// the file straight to Cloudinary's upload API. The API secret never leaves
// this function.
//
// When Cloudinary is not configured the function answers 503
// { configured: false } so the client can fall back to Supabase Storage
// without breaking uploads — same contract as `r2-upload-url`.
// ============================================================================

const supabase = getSupabaseClient();

// purpose -> folder + validation (mirrors the Supabase Storage buckets and r2-upload-url)
const PURPOSES: Record<
  string,
  { folder: string; maxBytes: number; types: string[]; stableName: boolean }
> = {
  avatar: {
    folder: "sanairo/avatars",
    maxBytes: 5 * 1024 * 1024,
    types: ["image/jpeg", "image/png", "image/webp"],
    stableName: true,
  },
  post: {
    folder: "sanairo/post-media",
    // Videos arriving from phones can be 4K HEVC/MOV at 50-100MB. The signed
    // incoming transformation below recompresses them to <=1080p MP4 at
    // ingest, so the stored asset is a fraction of the upload size.
    maxBytes: 100 * 1024 * 1024,
    types: ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/quicktime", "video/webm", "video/3gpp"],
    stableName: false,
  },
  course: {
    folder: "sanairo/course-content",
    maxBytes: 100 * 1024 * 1024,
    types: ["video/mp4", "video/quicktime", "application/pdf"],
    stableName: false,
  },
};

/** Cloudinary resource_type — raw (pdf) needs the extension kept in public_id. */
function resourceTypeFor(contentType: string): "image" | "video" | "raw" {
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("video/")) return "video";
  return "raw";
}

const EXT_BY_TYPE: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "application/pdf": "pdf",
};

/** SHA-1 hex digest — Cloudinary's signature algorithm. */
async function sha1Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: { ...corsHeaders(), "Access-Control-Allow-Methods": "POST, OPTIONS" },
    });
  }

  try {
    if (req.method !== "POST") return errorResponse("Method not allowed", 405);

    // --- Auth: only signed-in users may request an upload signature
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return errorResponse("Missing authorization", 401);
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return errorResponse("Unauthorized", 401);

    // --- Config check. 503 tells the client to use Supabase Storage instead.
    const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME") ?? "";
    const apiKey = Deno.env.get("CLOUDINARY_API_KEY") ?? "";
    const apiSecret = Deno.env.get("CLOUDINARY_API_SECRET") ?? "";
    if (!cloudName || !apiKey || !apiSecret) {
      return jsonResponse({ configured: false, error: "Cloudinary is not configured" }, 503);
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
        `File exceeds the ${Math.round(spec.maxBytes / (1024 * 1024))}MB limit for ${purpose}`,
      );
    }

    // --- public_id: uid-scoped, same convention as Supabase Storage / R2 keys.
    // Avatars keep a stable name (overwrite = no orphaned copies); everything
    // else gets a fresh uuid per upload. Raw assets (pdf) keep their extension.
    const resourceType = resourceTypeFor(contentType);
    const ext = EXT_BY_TYPE[contentType] ?? "bin";
    const base = spec.stableName ? "avatar" : crypto.randomUUID();
    const publicId = resourceType === "raw" ? `${base}.${ext}` : base;

    // --- Cloudinary signs: sha1("a=1&b=2" + api_secret) over the params being
    // sent, sorted by key. The client must POST exactly these fields.
    const timestamp = Math.floor(Date.now() / 1000);
    const fields: Record<string, string> = {
      folder: spec.folder,
      public_id: publicId,
      overwrite: spec.stableName ? "true" : "false",
      timestamp: String(timestamp),
    };

    // Incoming compression: applied by Cloudinary as the asset is stored, so
    // the kept copy is the small one (no separate original to pay storage for).
    if (purpose === "post" && contentType.startsWith("video/")) {
      fields.transformation = "w_1080,q_auto:good,a_auto";
      fields.format = "mp4";
    } else if (purpose === "post" && contentType.startsWith("image/") && contentType !== "image/gif") {
      fields.transformation = "w_2048,q_auto:good";
    } else if (purpose === "avatar") {
      fields.transformation = "w_512,q_auto:good";
    }
    const toSign =
      Object.keys(fields)
        .sort()
        .map((k) => `${k}=${fields[k]}`)
        .join("&") + apiSecret;
    const signature = await sha1Hex(toSign);

    return jsonResponse({
      configured: true,
      method: "POST",
      upload_url: `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`,
      api_key: apiKey,
      timestamp,
      signature,
      fields,
      // Client must read `secure_url` from Cloudinary's response — that is the
      // canonical public URL (this is only the folder convention).
      public_folder: `${spec.folder}/${publicId}`,
      expires_in: 600,
    });
  } catch (err) {
    console.error("cloudinary-sign error:", err);
    return errorResponse("Internal error", 500);
  }
});
