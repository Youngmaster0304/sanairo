import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { getSupabaseClient, jsonResponse, errorResponse } from "../_shared/supabase.ts";

const supabase = getSupabaseClient();

serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { "Access-Control-Allow-Origin": "*" } });
  }

  try {
    // Verify webhook signature (Razorpay/Stripe)
    const webhookSecret = Deno.env.get("PAYMENT_WEBHOOK_SECRET");
    const signature = req.headers.get("x-razorpay-signature") ||
                      req.headers.get("stripe-signature");

    // For Razorpay: verify signature
    // In production, use crypto.subtle to verify HMAC-SHA256

    const body = await req.json();
    const event = body.event || body.type;

    // --- Razorpay subscription events ---
    if (body.event === "subscription.activated" || body.event === "subscription.updated") {
      const subscription = body.payload?.subscription?.entity;
      if (!subscription) return errorResponse("Invalid payload");

      const userId = subscription.notes?.user_id;
      if (!userId) return errorResponse("Missing user_id in notes");

      await supabase.from("subscriptions").upsert({
        user_id: userId,
        tier: "premium",
        provider: "razorpay",
        provider_sub_id: subscription.id,
        status: "active",
        current_period_end: new Date(subscription.end_at * 1000).toISOString(),
      });

      return jsonResponse({ processed: true });
    }

    if (body.event === "subscription.cancelled" || body.event === "subscription.halted") {
      const subscription = body.payload?.subscription?.entity;
      if (!subscription) return errorResponse("Invalid payload");

      const userId = subscription.notes?.user_id;
      if (!userId) return errorResponse("Missing user_id in notes");

      await supabase
        .from("subscriptions")
        .update({ status: "cancelled" })
        .eq("user_id", userId);

      return jsonResponse({ processed: true });
    }

    if (body.event === "subscription.payment_failed") {
      const subscription = body.payload?.subscription?.entity;
      if (!subscription) return errorResponse("Invalid payload");

      const userId = subscription.notes?.user_id;
      if (!userId) return errorResponse("Missing user_id in notes");

      await supabase
        .from("subscriptions")
        .update({ status: "past_due" })
        .eq("user_id", userId);

      return jsonResponse({ processed: true });
    }

    // --- Stripe subscription events ---
    if (body.type === "customer.subscription.updated" || body.type === "customer.subscription.created") {
      const subscription = body.data?.object;
      if (!subscription) return errorResponse("Invalid payload");

      const userId = subscription.metadata?.user_id;
      if (!userId) return errorResponse("Missing user_id in metadata");

      const status = subscription.status === "active" ? "active" :
                     subscription.status === "past_due" ? "past_due" : "cancelled";

      await supabase.from("subscriptions").upsert({
        user_id: userId,
        tier: status === "active" ? "premium" : "free",
        provider: "stripe",
        provider_sub_id: subscription.id,
        status,
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
      });

      return jsonResponse({ processed: true });
    }

    if (body.type === "customer.subscription.deleted") {
      const subscription = body.data?.object;
      if (!subscription) return errorResponse("Invalid payload");

      const userId = subscription.metadata?.user_id;
      if (!userId) return errorResponse("Missing user_id in metadata");

      await supabase
        .from("subscriptions")
        .update({ status: "cancelled", tier: "free" })
        .eq("user_id", userId);

      return jsonResponse({ processed: true });
    }

    return jsonResponse({ unhandled_event: event });
  } catch (err) {
    console.error("subscription-webhook error:", err);
    return errorResponse("Internal error", 500);
  }
});
