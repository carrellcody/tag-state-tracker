import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status,
  });

const toIso = (seconds?: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);

// Ends the signed-in member's own subscription at the end of the period already paid for
// (or at the end of the free trial), so they keep access until then and are not charged again.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error("STRIPE_SECRET_KEY is not set");

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return json({ error: "Not signed in" }, 401);
    const { data: userData, error: userError } = await supabaseClient.auth.getUser(token);
    const user = userData?.user;
    if (userError || !user?.email) return json({ error: "Not signed in" }, 401);

    const { data: profile } = await supabaseClient
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", user.id)
      .single();

    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    // Prefer the customer saved on the profile; fall back to the account email.
    let customerId = profile?.stripe_customer_id as string | null | undefined;
    if (!customerId) {
      const customers = await stripe.customers.list({ email: user.email, limit: 1 });
      customerId = customers.data[0]?.id;
    }
    if (!customerId) return json({ cancelled: false, reason: "no_subscription" });

    const subscriptions = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 10 });
    const current = subscriptions.data.filter((s) => s.status === "active" || s.status === "trialing");
    if (current.length === 0) return json({ cancelled: false, reason: "no_subscription" });

    let accessUntil: string | null = null;
    for (const subscription of current) {
      const updated = subscription.cancel_at_period_end
        ? subscription
        : await stripe.subscriptions.update(subscription.id, { cancel_at_period_end: true });
      const end = toIso(updated.cancel_at ?? updated.items.data[0]?.current_period_end ?? updated.trial_end);
      if (end && (!accessUntil || end > accessUntil)) accessUntil = end;
      console.log(`[CANCEL-SUBSCRIPTION] Set to end at period end - ${JSON.stringify({ userId: user.id, subscriptionId: subscription.id, accessUntil: end })}`);
    }

    return json({ cancelled: true, access_until: accessUntil });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[CANCEL-SUBSCRIPTION] ERROR", message);
    return json({ error: message }, 500);
  }
});
