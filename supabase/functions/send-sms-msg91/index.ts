// ============================================================================
// send-sms-msg91 — Supabase Auth "Send SMS Hook" -> MSG91 delivery
//
// Supabase generates + verifies OTP; this hook only delivers it. Supabase
// signs hook requests with Standard Webhooks. Request shape:
//   { "user": { "phone": "+91...", ... }, "sms": { "otp": "123456" } }
// Response: empty 200 on success, or { "error": { "http_code", "message" } }.
//
// Deploy with verify_jwt = FALSE (Supabase Auth calls it, not a user JWT).
// The request is authenticated by the Standard Webhooks signature instead.
//
// Secrets (supabase secrets set ...):
//   SEND_SMS_HOOK_SECRET   - hook secret from Supabase dashboard, "v1,whsec_…"
//   MSG91_AUTH_KEY         - MSG91 authkey from the MSG91 dashboard
//   MSG91_TEMPLATE_ID      - approved OTP template id from MSG91 OTP section;
//                            template message must contain ##OTP##; avoid extra
//                            required Param1/2/3 variables (we inject OTP only).
//                            In India, DLT-approved + matching senderId.
//   MSG91_API_URL          - optional override (default MSG91 SendOTP); also
//                            used to point at a mock in tests
//
// Official API (docs.msg91.com/otp/sendotp.openapi.yml):
//   POST https://control.msg91.com/api/v5/otp
//   query: mobile, template_id, otp (caller-supplied code), otp_length
//   header: authkey, content-type
// We send our own `otp` (Supabase's generated code); Supabase verifies it.
// ============================================================================

import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const HOOK_SECRET = Deno.env.get("SEND_SMS_HOOK_SECRET") ?? "";
const MSG91_API_URL = Deno.env.get("MSG91_API_URL") || "https://control.msg91.com/api/v5/otp";
const MSG91_AUTH_KEY = Deno.env.get("MSG91_AUTH_KEY") ?? Deno.env.get("MSG91_AUTHKEY") ?? "";
const MSG91_TEMPLATE_ID = Deno.env.get("MSG91_TEMPLATE_ID") ?? "";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function hookError(status: number, message: string): Response {
  // GoTrue reads `{ error: { http_code, message } }` only from HTTP 200/202
  // responses. An HTTP error status would surface a generic
  // "Service currently unavailable due to hook" instead of `message`.
  return json(200, { error: { http_code: status, message } });
}

/** Strip Standard-Webhooks prefixes ("v1,whsec_" / "whsec_") leaving raw base64 key */
function hookKey(secret: string): string {
  return secret.replace(/^v1,whsec_/, "").replace(/^whsec_/, "");
}

/** Best-effort phone normalization; MSG91 wants country code + number, no "+". */
function normalizePhone(raw: string): string {
  let cleaned = raw.replace(/[^\d+]/g, "");
  if (cleaned.startsWith("+")) cleaned = cleaned.slice(1);
  // India conveniences
  if (/^\d{10}$/.test(cleaned)) return "91" + cleaned;
  if (/^0\d{10}$/.test(cleaned)) return "91" + cleaned.slice(1);
  if (/^91\d{10}$/.test(cleaned)) return cleaned;
  return cleaned;
}

interface HookEvent {
  user?: { phone?: string; phone_change?: string } & Record<string, unknown>;
  sms?: { otp?: string } & Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return hookError(405, "Method not allowed");

  try {
    const payload = await req.text();
    const headers = Object.fromEntries(req.headers);

    if (!HOOK_SECRET) return hookError(503, "Send SMS hook secret is not configured");

    let event: HookEvent;
    try {
      const wh = new Webhook(hookKey(HOOK_SECRET));
      event = wh.verify(payload, headers) as HookEvent;
    } catch (err) {
      console.warn("[send-sms-msg91] webhook verification failed", err);
      return hookError(401, "Invalid webhook signature");
    }

    const phoneRaw = event.user?.phone || event.user?.phone_change || "";
    const otp = event.sms?.otp || "";
    if (!phoneRaw) return hookError(400, "Missing user phone number");
    if (!otp) return hookError(400, "Missing OTP");

    if (!MSG91_AUTH_KEY || !MSG91_TEMPLATE_ID) {
      return hookError(503, "MSG91 is not configured (MSG91_AUTH_KEY, MSG91_TEMPLATE_ID required)");
    }

    const mobile = normalizePhone(phoneRaw);

    const url = new URL(MSG91_API_URL);
    url.searchParams.set("mobile", mobile);            // international format, country code, no "+"
    url.searchParams.set("template_id", MSG91_TEMPLATE_ID);
    url.searchParams.set("otp", otp);                  // caller-supplied code (Supabase's OTP)
    url.searchParams.set("otp_length", String(otp.length));  // Supabase sms_otp_length (6); allowed 4-9

    const r = await fetch(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json", authkey: MSG91_AUTH_KEY },
      body: JSON.stringify({}),                        // no extra Param1/2/3; OTP var in template is ##OTP##
    });

    const respText = await r.text();
    if (!r.ok) {
      console.error("[send-sms-msg91] MSG91 HTTP error", r.status, respText.slice(0, 300));
      return hookError(502, `MSG91 error (${r.status}): ${respText.slice(0, 300)}`);
    }

    let respJson: { type?: string; status?: string; message?: string } | null = null;
    try { respJson = JSON.parse(respText); } catch { /* non-JSON body */ }
    if (respJson && (respJson.type === "error" || respJson.status === "error")) {
      console.error("[send-sms-msg91] MSG91 rejected", respText.slice(0, 300));
      return hookError(502, `MSG91 rejected: ${respText.slice(0, 300)}`);
    }

    console.log("[send-sms-msg91] OTP sent to", mobile.slice(0, 4) + "…");
    return json(200, {});
  } catch (err) {
    console.error("[send-sms-msg91] unexpected error", err);
    return hookError(500, String((err as Error)?.message || err).slice(0, 300));
  }
});
