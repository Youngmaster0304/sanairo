import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  try {
    const { content_type, content_id, content_text, media_url } = await req.json();

    if (!content_type || !content_id) {
      return errorResponse("content_type and content_id are required");
    }

    let moderationResult = { flagged: false, reason: "" };

    // Text moderation via OpenAI Moderation API
    if (content_text) {
      try {
        const openaiKey = Deno.env.get("OPENAI_API_KEY");
        if (openaiKey) {
          const response = await fetch("https://api.openai.com/v1/moderations", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({ input: content_text }),
          });

          const data = await response.json();
          const results = data?.data?.[0]?.categories;

          if (results) {
            const flaggedCategories = Object.entries(results)
              .filter(([, v]) => v === true)
              .map(([k]) => k);

            if (flaggedCategories.length > 0) {
              moderationResult = {
                flagged: true,
                reason: `Flagged categories: ${flaggedCategories.join(", ")}`,
              };
            }
          }
        }
      } catch (e) {
        console.error("OpenAI moderation error:", e);
        // Fail open — don't block content if moderation API is down
      }
    }

    // If flagged, add to moderation queue and hide post
    if (moderationResult.flagged) {
      await supabase.from("moderation_queue").insert({
        content_type,
        content_id,
        reason: moderationResult.reason,
        status: "pending",
      });

      // Update visibility to flagged
      if (content_type === "post") {
        await supabase
          .from("posts")
          .update({ visibility: "flagged" })
          .eq("id", content_id);
      }
    }

    return jsonResponse({
      flagged: moderationResult.flagged,
      reason: moderationResult.reason,
    });
  } catch (err) {
    console.error("moderate-post error:", err);
    return errorResponse("Internal error", 500);
  }
});
