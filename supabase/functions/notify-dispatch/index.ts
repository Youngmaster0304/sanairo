import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  try {
    const { user_id, notification_type, payload } = await req.json();

    if (!user_id || !notification_type) {
      return errorResponse("user_id and notification_type are required");
    }

    // Validate notification type
    const validTypes = [
      "like", "comment", "follow", "habit_nudge",
      "event_reminder", "course_update", "community_invite",
    ];

    if (!validTypes.includes(notification_type)) {
      return errorResponse(`Invalid notification type: ${notification_type}`);
    }

    // Insert notification
    const { data, error } = await supabase
      .from("notifications")
      .insert({
        user_id,
        type: notification_type,
        payload: payload || {},
        read: false,
      })
      .select()
      .single();

    if (error) {
      console.error("Notification insert error:", error);
      return errorResponse("Failed to create notification", 500);
    }

    // TODO: Push notification dispatch via OneSignal/FCM
    // Check user's push notification preferences and send if enabled
    // This would integrate with OneSignal API or Firebase Cloud Messaging

    return jsonResponse({ notification: data });
  } catch (err) {
    console.error("notify-dispatch error:", err);
    return errorResponse("Internal error", 500);
  }
});
