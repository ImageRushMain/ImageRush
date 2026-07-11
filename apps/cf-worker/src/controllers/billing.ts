import { Hono } from "hono";
import { Env, Variables } from "../index";
import { createClient } from "@supabase/supabase-js";
import { jwtVerifyMiddleware } from "../middleware/auth";

export const billingRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

billingRouter.post("/mock-pay", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  const tenantId = c.get("tenantId");
  const { tier, cardDetails } = await c.req.json();

  const normalizedTier = String(tier || "").toLowerCase();
  if (!normalizedTier || !["pro", "ultra"].includes(normalizedTier)) {
    return c.json({ success: false, error: "Invalid or unsupported subscription tier request" }, 400);
  }

  if (!cardDetails || !cardDetails.cardNumber || !cardDetails.cvc) {
    return c.json({ success: false, error: "Payment credentials verification failed. Missing card details." }, 402);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    const now = new Date();
    const periodEnd = new Date();
    periodEnd.setMonth(now.getMonth() + 1); // mock 1 month subscription

    // 1. Upsert subscription record in Supabase
    const { error: subUpsertError } = await supabase
      .from("subscriptions")
      .upsert({
        tenant_id: tenantId,
        user_id: userId,
        stripe_subscription_id: `sub_mock_${crypto.randomUUID()}`,
        status: "active",
        price_id: `price_mock_${normalizedTier}`,
        quantity: 1,
        cancel_at_period_end: false,
        current_period_start: now.toISOString(),
        current_period_end: periodEnd.toISOString(),
        updated_at: now.toISOString()
      }, {
        onConflict: "tenant_id"
      });

    if (subUpsertError) throw subUpsertError;

    // 2. Update role in users_private
    const { error: privateUpdateError } = await supabase
      .from("users_private")
      .update({
        role: normalizedTier,
        updated_at: now.toISOString()
      })
      .eq("id", userId);

    if (privateUpdateError) throw privateUpdateError;

    // 3. Reset/grant credit balance immediately
    let resetAmount = 50;
    if (normalizedTier === "pro") {
      resetAmount = 125;
    } else if (normalizedTier === "ultra") {
      resetAmount = 400;
    }

    const { error: creditUpdateError } = await supabase
      .rpc("fn_update_credits_allowance", {
        p_tenant_id: tenantId,
        p_user_id: userId,
        p_allowance: resetAmount
      });

    if (creditUpdateError) throw creditUpdateError;

    return c.json({
      success: true,
      message: `Successfully upgraded subscription to ${normalizedTier.toUpperCase()} tier.`,
      tier: normalizedTier,
      creditsGranted: resetAmount
    }, 200);

  } catch (err: any) {
    console.error("Mock upgrade payment transaction failure:", err);
    return c.json({
      success: false,
      error: {
        code: "UPGRADE_FAILED",
        message: err.message || "Failed to process mock subscription payment upgrade."
      }
    }, 500);
  }
});

billingRouter.post("/webhooks", async (c) => {
  const signature = c.req.header("stripe-signature");
  const body = await c.req.text();

  if (!signature) {
    return c.json({ error: "Missing stripe signature header" }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    const event = await parseStripeEvent(body, signature, c.env.STRIPE_WEBHOOK_SECRET);

    // 1. Check if event is already processed to prevent redundant work
    const { data: existingEvent, error: checkEventError } = await supabase
      .from("processed_webhook_events")
      .select("id")
      .eq("id", event.id)
      .maybeSingle();

    if (checkEventError) throw checkEventError;
    if (existingEvent) {
      console.log(`Duplicate Stripe webhook event detected and skipped: ${event.id}`);
      return c.json({ received: true, note: "Duplicate event" }, 200);
    }

    // 2. Process subscription creation, updates, or deletions
    if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.created") {
      const subscription = event.data.object;
      const status = subscription.status;
      const priceId = subscription.items.data[0].price.id;
      const tenantId = subscription.metadata?.tenant_id;
      const userId = subscription.metadata?.user_id;

      if (!tenantId || !userId) {
        return c.json({ received: true, note: "Skipped: Missing metadata" }, 200);
      }

      // Query database to check if period or price/tier changed
      const { data: existingSub, error: fetchSubError } = await supabase
        .from("subscriptions")
        .select("current_period_start, price_id")
        .eq("stripe_subscription_id", subscription.id)
        .maybeSingle();

      if (fetchSubError) throw fetchSubError;

      let shouldUpdateCredits = false;
      const incomingStart = new Date(subscription.current_period_start * 1000).getTime();
      const incomingPrice = priceId;

      if (!existingSub) {
        shouldUpdateCredits = true;
      } else {
        const existingStart = new Date(existingSub.current_period_start).getTime();
        const existingPrice = existingSub.price_id;

        if (incomingStart !== existingStart || incomingPrice !== existingPrice) {
          shouldUpdateCredits = true;
        }
      }

      // Upsert subscription record in Supabase
      const { error: upsertError } = await supabase
        .from("subscriptions")
        .upsert({
          tenant_id: tenantId,
          user_id: userId,
          stripe_subscription_id: subscription.id,
          status: status,
          price_id: priceId,
          quantity: subscription.quantity,
          cancel_at_period_end: subscription.cancel_at_period_end,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString()
        }, {
          onConflict: "stripe_subscription_id"
        });

      if (upsertError) throw upsertError;

      if (shouldUpdateCredits) {
        // Identify the user's tier based on priceId and status
        let tier = "free";
        if (status === "active" || status === "trialing") {
          if (priceId.includes("pro")) {
            tier = "pro";
          } else if (priceId.includes("ultra")) {
            tier = "ultra";
          }
        }

        // Update role in users_private
        const now = new Date();
        const { error: privateUpdateError } = await supabase
          .from("users_private")
          .update({
            role: tier,
            updated_at: now.toISOString()
          })
          .eq("id", userId);

        if (privateUpdateError) throw privateUpdateError;

        let resetAmount = 50;
        if (tier === "pro") {
          resetAmount = 125;
        } else if (tier === "ultra") {
          resetAmount = 400;
        }

        const { error: creditUpdateError } = await supabase
          .rpc("fn_update_credits_allowance", {
            p_tenant_id: tenantId,
            p_user_id: userId,
            p_allowance: resetAmount
          });

        if (creditUpdateError) throw creditUpdateError;
      }
    } else if (event.type === "customer.subscription.deleted") {
      const subscription = event.data.object;
      const status = subscription.status;
      const priceId = subscription.items.data[0].price.id;
      const tenantId = subscription.metadata?.tenant_id;
      const userId = subscription.metadata?.user_id;

      if (!tenantId || !userId) {
        return c.json({ received: true, note: "Skipped: Missing metadata" }, 200);
      }

      // Upsert subscription record in Supabase
      const { error: upsertError } = await supabase
        .from("subscriptions")
        .upsert({
          tenant_id: tenantId,
          user_id: userId,
          stripe_subscription_id: subscription.id,
          status: status,
          price_id: priceId,
          quantity: subscription.quantity,
          cancel_at_period_end: subscription.cancel_at_period_end,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString()
        }, {
          onConflict: "stripe_subscription_id"
        });

      if (upsertError) throw upsertError;

      // Update role to free in users_private
      const now = new Date();
      const { error: privateUpdateError } = await supabase
        .from("users_private")
        .update({
          role: "free",
          updated_at: now.toISOString()
        })
        .eq("id", userId);

      if (privateUpdateError) throw privateUpdateError;

      // Call the rpc fn_update_credits_allowance
      const { error: creditUpdateError } = await supabase
        .rpc("fn_update_credits_allowance", {
          p_tenant_id: tenantId,
          p_user_id: userId,
          p_allowance: 50
        });

      if (creditUpdateError) throw creditUpdateError;
    }

    // Mark event as processed after successful business logic execution
    const { error: insertEventError } = await supabase
      .from("processed_webhook_events")
      .insert({ id: event.id });

    if (insertEventError) {
      if (insertEventError.code === "23505") { // Unique violation
        console.log(`Concurrent duplicate Stripe webhook event detected and skipped: ${event.id}`);
        return c.json({ received: true, note: "Duplicate event" }, 200);
      }
      throw insertEventError;
    }

    return c.json({ received: true }, 200);
  } catch (err: any) {
    return c.json({ error: `Webhook error: ${err.message}` }, 400);
  }
});

async function parseStripeEvent(body: string, signature: string, secret: string): Promise<any> {
  const parsedHeader = signature.split(",").reduce((acc: any, item) => {
    const [key, val] = item.split("=");
    if (key && val) {
      acc[key.trim()] = val.trim();
    }
    return acc;
  }, {});

  const timestamp = parsedHeader["t"];
  const token = parsedHeader["v1"];

  if (!timestamp || !token) {
    throw new Error("Invalid Stripe signature format");
  }

  // Verify timestamp tolerance (5 minutes / 300 seconds)
  const now = Math.floor(Date.now() / 1000);
  const diff = Math.abs(now - parseInt(timestamp, 10));
  if (isNaN(diff) || diff > 300) {
    throw new Error("Stripe webhook timestamp tolerance exceeded");
  }

  const encoder = new TextEncoder();
  const signedPayload = `${timestamp}.${body}`;
  
  // Timing-safe constant-time signature verification using Web Crypto API
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signatureBytes = hexToBytes(token);
  const isValid = await crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes,
    encoder.encode(signedPayload)
  );

  if (!isValid) {
    throw new Error("Stripe webhook verification signature mismatch");
  }

  return JSON.parse(body);
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0) {
    throw new Error("Invalid hex string length");
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}
