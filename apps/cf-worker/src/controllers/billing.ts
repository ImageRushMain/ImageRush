import { Hono } from "hono";
import { Env, Variables } from "../index";
import { createClient } from "@supabase/supabase-js";
import { jwtVerifyMiddleware } from "../middleware/auth";

export const billingRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

billingRouter.post("/mock-pay", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  const tenantId = c.get("tenantId");
  const { tier, cardDetails } = await c.req.json();

  const normalizedTier = (tier || "").toLowerCase();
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
