import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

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

    const { page = 1, limit = 20 } = await req.json().catch(() => ({}));
    const offset = ((page as number) - 1) * (limit as number);

    // Get user's follow graph
    const { data: following } = await supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", user.id);

    const followingIds = (following || []).map((f: any) => f.following_id);
    followingIds.push(user.id); // Include own posts

    // Get candidate posts from follow graph + communities
    const { data: followedPosts } = await supabase
      .from("posts")
      .select("*")
      .in("author_id", followingIds)
      .eq("visibility", "visible")
      .order("created_at", { ascending: false })
      .limit(100);

    // Get community posts
    const { data: memberships } = await supabase
      .from("community_members")
      .select("community_id")
      .eq("user_id", user.id);

    const communityIds = (memberships || []).map((m: any) => m.community_id);

    let communityPosts: any[] = [];
    if (communityIds.length > 0) {
      const { data: cp } = await supabase
        .from("posts")
        .select("*")
        .in("author_id", followingIds)
        .eq("visibility", "visible")
        .order("created_at", { ascending: false })
        .limit(50);
      communityPosts = cp || [];
    }

    // Merge and deduplicate
    const allPosts = [...(followedPosts || []), ...communityPosts];
    const uniquePosts = Array.from(
      new Map(allPosts.map((p: any) => [p.id, p])).values()
    );

    // Score posts
    const scoredPosts = uniquePosts.map((post: any) => {
      let score = 0;

      // Recency (decay over 24h)
      const ageHours =
        (Date.now() - new Date(post.created_at).getTime()) / (1000 * 60 * 60);
      score += Math.max(0, 100 - ageHours * 4);

      // Productive content boost
      const tags = post.content_tags || [];
      if (tags.includes("educational")) score += 30;
      if (tags.includes("productive")) score += 25;
      if (tags.includes("community")) score += 15;

      // Engagement quality (likes weighted by recency)
      score += (post.like_count || 0) * 2;
      score += (post.comment_count || 0) * 3;

      // Penalize passive entertainment
      if (tags.includes("entertainment")) score -= 10;

      return { ...post, rank_score: score };
    });

    // Sort by score
    scoredPosts.sort((a: any, b: any) => b.rank_score - a.rank_score);

    // Paginate
    const paginatedPosts = scoredPosts.slice(offset, offset + (limit as number));

    // Update feed_cache for this user
    await supabase.from("feed_cache").delete().eq("user_id", user.id);

    if (paginatedPosts.length > 0) {
      const cacheEntries = paginatedPosts.map((p: any) => ({
        user_id: user.id,
        post_id: p.id,
        rank_score: p.rank_score,
      }));
      await supabase.from("feed_cache").insert(cacheEntries);
    }

    // Inject ad slots at server-defined positions (every 7th post)
    const adInterval = 7;
    const feedWithAds: any[] = [];
    let adIndex = 0;

    // Fetch active ad campaigns
    const { data: ads } = await supabase
      .from("ad_campaigns")
      .select("*")
      .eq("active", true)
      .lte("starts_at", new Date().toISOString())
      .gte("ends_at", new Date().toISOString());

    for (let i = 0; i < paginatedPosts.length; i++) {
      feedWithAds.push({ type: "post", data: paginatedPosts[i] });

      if ((i + 1) % adInterval === 0 && ads && ads.length > 0) {
        const ad = ads[adIndex % ads.length];
        feedWithAds.push({ type: "ad", data: ad });
        adIndex++;
      }
    }

    return jsonResponse({
      posts: feedWithAds,
      page: page,
      has_more: paginatedPosts.length === (limit as number),
    });
  } catch (err) {
    console.error("feed-rank error:", err);
    return errorResponse("Internal error", 500);
  }
});
