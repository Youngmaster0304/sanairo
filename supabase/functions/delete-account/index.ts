// Deletes the caller's own account (Play account-deletion requirement).
//
// The app can only delete a user with the service role, which must never ship
// in the client — so the caller proves their identity with their normal JWT
// (verify_jwt is on), we resolve the user from that token, erase their data,
// and only then remove the auth record. A user can never delete anyone else:
// the target id always comes from the verified token, never the request body.

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Not authenticated" }, 401);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  // 1) Resolve the caller from their own token.
  const asUser = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userError } = await asUser.auth.getUser();
  if (userError || !user) return json({ error: "Not authenticated" }, 401);

  const admin = createClient(url, serviceKey);

  // 2) Erase the user's rows first (best-effort per table: a missing table or
  //    an already-empty one must not strand the auth record half-deleted).
  const ownedTables: Array<[string, string]> = [
    ["post_hidden", "user_id"],
    ["post_saves", "user_id"],
    ["post_reposts", "user_id"],
    ["post_reports", "reporter_id"],
    ["event_tickets", "user_id"],
    ["event_rsvps", "user_id"],
    ["community_posts", "author_id"],
    ["community_members", "user_id"],
    ["comment_likes", "user_id"],
    ["stories", "author_id"],
    ["comments", "author_id"],
    ["likes", "user_id"],
    ["follows", "follower_id"],
    ["follows", "following_id"],
    ["notifications", "user_id"],
    ["posts", "author_id"],
    ["events", "created_by"],
    ["communities", "created_by"],
    ["profiles", "id"],
  ];
  for (const [table, column] of ownedTables) {
    try {
      await admin.from(table).delete().eq(column, user.id);
    } catch (_e) {
      // Table shapes differ per project snapshot; the auth deletion below is
      // the authoritative step and FK cascades cover the rest.
    }
  }

  // 3) Remove the auth user. This also signs out every session for the account.
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json({ error: "Could not delete the account" }, 500);

  return json({ deleted: true });
});
