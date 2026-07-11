import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const creditsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

creditsRouter.get("/balance", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  const tenantId = c.get("tenantId");
  const payload = c.get("jwtPayload");
  const jwtRole = payload?.role || payload?.app_metadata?.role;

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    // 1. Fetch private profile details for last_login check
    const { data: privateData, error: privateError } = await supabase
      .from("users_private")
      .select("last_login, role")
      .eq("id", userId)
      .single();

    if (privateError && privateError.code !== "PGRST116") {
      throw privateError;
    }

    const userRole = (privateData?.role || "free").toLowerCase();
    const isAdmin = (jwtRole === "admin" || jwtRole === "super_admin" || userRole === "admin" || userRole === "super_admin");

    const now = new Date();
    const todayUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

    let lastLoginUTC = null;
    if (privateData?.last_login) {
      const lastLoginDate = new Date(privateData.last_login);
      lastLoginUTC = new Date(Date.UTC(lastLoginDate.getUTCFullYear(), lastLoginDate.getUTCMonth(), lastLoginDate.getUTCDate()));
    }

    let currentBalance: number | null = null;

    if (!lastLoginUTC || todayUTC.getTime() !== lastLoginUTC.getTime()) {
      // Calendar day changed
      let resetAmount = 50;
      if (userRole === "pro") {
        resetAmount = 125;
      } else if (userRole === "ultra") {
        resetAmount = 400;
      } else if (userRole === "admin" || userRole === "super_admin") {
        resetAmount = 99999999;
      }

      // Update last_login in users_private.
      // This will trigger public.tr_allocate_daily_credits trigger function
      // public.fn_allocate_daily_credits(), which updates balance in billing_credits.
      const { error: updateError } = await supabase
        .from("users_private")
        .update({
          last_login: now.toISOString(),
          updated_at: now.toISOString()
        })
        .eq("id", userId);

      if (updateError) throw updateError;

      // Select the balance from billing_credits table
      const { data: balanceData, error: balanceError } = await supabase
        .from("billing_credits")
        .select("balance")
        .eq("tenant_id", tenantId)
        .single();

      if (balanceError && balanceError.code !== "PGRST116") {
        throw balanceError;
      }

      if (!balanceData) {
        // Reset/Insert balance in billing_credits only if the row doesn't exist
        const { error: upsertError } = await supabase
          .from("billing_credits")
          .upsert({
            tenant_id: tenantId,
            user_id: userId,
            balance: resetAmount,
            allocated: resetAmount,
            used: 0,
            recurring_allowance: resetAmount,
            one_time_allowance: 0,
            last_reset_at: now.toISOString(),
            updated_at: now.toISOString()
          }, {
            onConflict: "tenant_id"
          });
        if (upsertError) throw upsertError;
        currentBalance = resetAmount;
      } else {
        currentBalance = Number(balanceData.balance);
      }
    }

    if (currentBalance === null) {
      const { data: balanceData, error: balanceError } = await supabase
        .from("billing_credits")
        .select("balance")
        .eq("tenant_id", tenantId)
        .single();

      if (balanceError && balanceError.code !== "PGRST116") {
        throw balanceError;
      }

      currentBalance = balanceData ? Number(balanceData.balance) : 0;
    }

    const { data: subData } = await supabase
      .from("subscriptions")
      .select("status")
      .eq("tenant_id", tenantId)
      .single();

    const isPremium = isAdmin || 
                      (subData ? (subData.status === "active" || subData.status === "trialing") : false);

    return c.json({
      success: true,
      balance: isAdmin ? 99999999 : currentBalance,
      isPremium
    }, 200);
  } catch (err: any) {
    console.error("Failed to fetch balance:", err);
    return c.json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: err.message || "Failed to fetch user credit balance"
      }
    }, 500);
  }
});

creditsRouter.post("/deduct", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  const tenantId = c.get("tenantId");
  const { amount, actionDescription } = await c.req.json();

  if (amount === undefined || typeof amount !== "number" || Number.isNaN(amount) || amount <= 0) {
    return c.json({ success: false, error: "Invalid deduction credit amount" }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    // Check if user has admin privileges in the database
    const { data: privateData } = await supabase
      .from("users_private")
      .select("role")
      .eq("id", userId)
      .single();
    
    const userRole = (privateData?.role || "").toLowerCase();
    const isAdmin = (userRole === "admin" || userRole === "super_admin");

    if (isAdmin) {
      // Admins have infinite credits: bypass deduction logic and return success immediately
      return c.json({
        success: true,
        remainingBalance: 99999999,
        deducted: 0,
        transactionId: `tx-admin-${crypto.randomUUID()}`
      }, 200);
    }

    // Call stored atomic credits deduction PL/pgSQL function to prevent race conditions
    const { data: nextBalance, error: rpcError } = await supabase.rpc("deduct_credits_atomic", {
      p_tenant_id: tenantId,
      p_user_id: userId,
      p_amount: amount,
      p_description: actionDescription || "Render compile deduction"
    });

    if (rpcError) {
      if (rpcError.message.includes("Insufficient rendering credits balance")) {
        return c.json({
          success: false,
          error: {
            code: "INSUFFICIENT_CREDITS",
            message: "Operation failed. Current credit balance is lower than transaction cost requirements."
          }
        }, 402);
      }
      return c.json({
        success: false,
        error: {
          code: "DEDUCTION_FAILED",
          message: rpcError.message || "Credit deduction transaction failed"
        }
      }, 400);
    }

    return c.json({
      success: true,
      remainingBalance: Number(nextBalance),
      deducted: Number(amount),
      transactionId: `tx-${crypto.randomUUID()}`
    }, 200);
  } catch (err: any) {
    console.error("Credit deduction failed:", err);
    return c.json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: err.message || "Transactional database write failure"
      }
    }, 500);
  }
});
