import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { checkoutCollectionOptions } from "./collectionOptions.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const CheckoutSchema = z.object({
  price_id: z.string().regex(/^price_[a-zA-Z0-9]+$/, "Invalid Stripe price ID format"),
  // true: payment form shown on the TalloTags subscription page; otherwise Stripe's hosted page
  embedded: z.boolean().optional(),
});

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization")!;
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated or email not available");

    // Get price_id from request body with validation
    const requestBody = await req.json();
    const { price_id, embedded } = CheckoutSchema.parse(requestBody);

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", { 
      apiVersion: "2025-08-27.basil" 
    });

    // Check if customer already exists
    const customers = await stripe.customers.list({ email: user.email, limit: 1 });
    let customerId: string | undefined;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    // Trial eligibility: only first-time subscribers (no prior subscriptions of any status)
    let eligibleForTrial = true;
    if (customerId) {
      const priorSubs = await stripe.subscriptions.list({
        customer: customerId,
        status: "all",
        limit: 1,
      });
      if (priorSubs.data.length > 0) {
        eligibleForTrial = false;
      }
    }

    const origin = req.headers.get("origin") || "https://nbkybwnjjzmwyiiciffm.lovableproject.com";

    const session = await stripe.checkout.sessions.create({
      ...checkoutCollectionOptions,
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      client_reference_id: user.id, // Critical: links user regardless of email
      line_items: [
        {
          price: price_id,
          quantity: 1,
        },
      ],
      mode: "subscription",
      allow_promotion_codes: true, // Enable promo code input on checkout page
      // Always collect a payment method up front; if trial-eligible, give 30 days free
      payment_method_collection: "always",
      subscription_data: eligibleForTrial
        ? {
            trial_period_days: 30,
            trial_settings: {
              end_behavior: { missing_payment_method: "cancel" },
            },
            metadata: { user_id: user.id },
          }
        : { metadata: { user_id: user.id } },
      ...(embedded
        ? {
            ui_mode: "embedded" as const,
            return_url: `${origin}/welcome?success=true&session_id={CHECKOUT_SESSION_ID}`,
          }
        : {
            success_url: `${origin}/welcome?success=true&session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${origin}/subscription?canceled=true`,
          }),
      metadata: {
        user_id: user.id,
        trial_granted: eligibleForTrial ? "true" : "false",
      },
    });

    return new Response(JSON.stringify({ url: session.url, client_secret: session.client_secret }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("Error in create-checkout:", error);
    const errorMessage = error instanceof Error ? error.message : "An error occurred";
    return new Response(JSON.stringify({ error: errorMessage }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
