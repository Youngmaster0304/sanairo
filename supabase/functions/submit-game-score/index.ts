import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

// Anti-cheat: max plausible score per game type (prevents ridiculous submissions)
const MAX_SCORES: Record<string, number> = {
  memory: 10000,
  logic: 5000,
  speed: 500,
};

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return errorResponse("Missing authorization", 401);

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) return errorResponse("Unauthorized", 401);

    const { game_id, score, game_data } = await req.json();

    if (!game_id || score === undefined) {
      return errorResponse("game_id and score are required");
    }

    // Validate game exists
    const { data: game, error: gameError } = await supabase
      .from("brain_games")
      .select("*")
      .eq("id", game_id)
      .single();

    if (gameError || !game) {
      return errorResponse("Game not found", 404);
    }

    // Anti-cheat: validate score bounds
    const maxScore = MAX_SCORES[game.game_type] || 10000;
    if (score < 0 || score > maxScore) {
      return errorResponse(`Score must be between 0 and ${maxScore}`, 400);
    }

    // Anti-cheat: rate limit — max 10 submissions per minute per user per game
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString();
    const { count } = await supabase
      .from("game_scores")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("game_id", game_id)
      .gte("played_at", oneMinuteAgo);

    if (count && count >= 10) {
      return errorResponse("Rate limit exceeded. Try again later.", 429);
    }

    // Insert validated score
    const { data, error } = await supabase
      .from("game_scores")
      .insert({
        user_id: user.id,
        game_id,
        score,
      })
      .select()
      .single();

    if (error) {
      console.error("Score insert error:", error);
      return errorResponse("Failed to save score", 500);
    }

    // Get user's best score for this game
    const { data: bestScore } = await supabase
      .from("game_scores")
      .select("score")
      .eq("user_id", user.id)
      .eq("game_id", game_id)
      .order("score", { ascending: false })
      .limit(1)
      .single();

    // Get leaderboard top 10
    const { data: leaderboard } = await supabase
      .from("game_scores")
      .select("score, user_id, profiles(username, avatar_url)")
      .eq("game_id", game_id)
      .order("score", { ascending: false })
      .limit(10);

    return jsonResponse({
      saved: data,
      best_score: bestScore?.score || score,
      is_new_record: bestScore ? score >= bestScore.score : true,
      leaderboard: leaderboard || [],
    });
  } catch (err) {
    console.error("submit-game-score error:", err);
    return errorResponse("Internal error", 500);
  }
});
