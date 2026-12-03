import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

const LATE_NIGHT_HOUR_START = 23;
const LATE_NIGHT_HOUR_END = 5;

async function checkHabits(userId: string): Promise<void> {
  const now = new Date();
  const hour = now.getHours();

  if (hour >= LATE_NIGHT_HOUR_START || hour < LATE_NIGHT_HOUR_END) {
    const { data: recentIntervention } = await supabase
      .from("habit_interventions")
      .select("id")
      .eq("user_id", userId)
      .eq("trigger_type", "late_night_usage")
      .gte("triggered_at", new Date(now.getTime() - 60 * 60 * 1000).toISOString())
      .single();

    if (!recentIntervention) {
      await supabase.from("habit_interventions").insert({
        user_id: userId,
        trigger_type: "late_night_usage",
        action_taken: "nudged",
      });

      await supabase.from("notifications").insert({
        user_id: userId,
        type: "habit_nudge",
        payload: {
          message: "It's getting late. Consider winding down for better rest.",
          nudge_type: "late_night",
        },
      });
    }
  }
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  try {
    // GET — habit stats (authenticated: always scoped to the caller)
    if (req.method === "GET") {
      const getAuthHeader = req.headers.get("Authorization");
      if (!getAuthHeader) return errorResponse("Missing authorization", 401);
      const getToken = getAuthHeader.replace("Bearer ", "");
      const { data: { user: get_user }, error: getAuthError } =
        await supabase.auth.getUser(getToken);
      if (getAuthError || !get_user) return errorResponse("Unauthorized", 401);
      const userId = get_user.id;

      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

      const { data: sessions } = await supabase
        .from("focus_sessions")
        .select("duration_seconds, session_type, completed, started_at")
        .eq("user_id", userId)
        .gte("started_at", weekAgo)
        .order("started_at", { ascending: false });

      const { data: interventions } = await supabase
        .from("habit_interventions")
        .select("trigger_type, action_taken, triggered_at, responded")
        .eq("user_id", userId)
        .gte("triggered_at", weekAgo);

      const totalFocusMinutes = (sessions || []).reduce(
        (sum: number, s: any) => sum + (s.duration_seconds || 0) / 60, 0
      );
      const completedSessions = (sessions || []).filter((s: any) => s.completed).length;
      const nudgesReceived = interventions.length;
      const nudgesAccepted = interventions.filter((i: any) => i.responded).length;

      return jsonResponse({
        total_focus_minutes: Math.round(totalFocusMinutes),
        completed_sessions: completedSessions,
        nudges_received: nudgesReceived,
        nudges_accepted: nudgesAccepted,
        acceptance_rate: nudgesReceived > 0
          ? Math.round((nudgesAccepted / nudgesReceived) * 100) : 0,
      });
    }

    // POST — actions
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return errorResponse("Missing authorization", 401);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return errorResponse("Unauthorized", 401);

    const body = await req.json();
    const { action, session_id } = body;

    if (action === "start_session") {
      const { session_type = "pomodoro" } = body;

      const { data: activeSession } = await supabase
        .from("focus_sessions")
        .select("id")
        .eq("user_id", user.id)
        .is("ended_at", null)
        .single();

      if (activeSession) return errorResponse("Already have an active session", 409);

      const { data, error } = await supabase
        .from("focus_sessions")
        .insert({
          user_id: user.id,
          started_at: new Date().toISOString(),
          session_type,
        })
        .select()
        .single();

      if (error) return errorResponse("Failed to start session", 500);
      return jsonResponse({ session: data });
    }

    if (action === "end_session") {
      if (!session_id) return errorResponse("session_id required");

      const { data: session, error: fetchError } = await supabase
        .from("focus_sessions")
        .select("*")
        .eq("id", session_id)
        .eq("user_id", user.id)
        .single();

      if (fetchError || !session) return errorResponse("Session not found", 404);
      if (session.ended_at) return errorResponse("Session already ended", 409);

      const endedAt = new Date();
      const startedAt = new Date(session.started_at);
      const durationSeconds = Math.floor((endedAt.getTime() - startedAt.getTime()) / 1000);
      const completed = durationSeconds >= 60 * 15;

      const { data, error } = await supabase
        .from("focus_sessions")
        .update({
          ended_at: endedAt.toISOString(),
          duration_seconds: durationSeconds,
          completed,
        })
        .eq("id", session_id)
        .select()
        .single();

      if (error) return errorResponse("Failed to end session", 500);
      await checkHabits(user.id);
      return jsonResponse({ session: data });
    }

    if (action === "check_habits") {
      await checkHabits(user.id);
      return jsonResponse({ checked: true });
    }

    if (action === "record_nudge") {
      // Client reports a nudge it just displayed. We create the intervention
      // row here (service role) so the client can later respond to it —
      // habit_interventions has no client INSERT policy by design.
      const { trigger_type = "scroll_time_exceeded" } = body;
      const allowed = ["scroll_time_exceeded", "late_night_usage", "break_reminder"];
      if (!allowed.includes(trigger_type)) return errorResponse("Invalid trigger_type");

      // At most one unanswered nudge per trigger type in the last 30 minutes
      const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data: recent } = await supabase
        .from("habit_interventions")
        .select("id")
        .eq("user_id", user.id)
        .eq("trigger_type", trigger_type)
        .eq("responded", false)
        .gte("triggered_at", since)
        .order("triggered_at", { ascending: false })
        .limit(1);

      if (recent && recent.length > 0) {
        return jsonResponse({ intervention_id: recent[0].id, existing: true });
      }

      const { data, error } = await supabase
        .from("habit_interventions")
        .insert({
          user_id: user.id,
          trigger_type,
          action_taken: "nudged",
        })
        .select("id")
        .single();

      if (error) return errorResponse("Failed to record nudge", 500);
      return jsonResponse({ intervention_id: data.id });
    }

    if (action === "respond_nudge") {
      const { intervention_id, response: nudgeResponse } = body;
      if (!intervention_id || !nudgeResponse) {
        return errorResponse("intervention_id and response required");
      }

      const { error } = await supabase
        .from("habit_interventions")
        .update({ responded: true, action_taken: nudgeResponse })
        .eq("id", intervention_id)
        .eq("user_id", user.id);

      if (error) return errorResponse("Failed to respond", 500);
      return jsonResponse({ responded: true });
    }

    return errorResponse("Invalid action");
  } catch (err) {
    console.error("habit-engine error:", err);
    return errorResponse("Internal error", 500);
  }
});
