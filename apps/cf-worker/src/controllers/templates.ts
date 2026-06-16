import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const templatesRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

async function isPremiumTenant(supabase: any, tenantId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("status")
    .eq("tenant_id", tenantId)
    .single();

  if (error || !data) {
    return false;
  }
  return data.status === "active" || data.status === "trialing";
}

function checkResolutionLimit(width: any, height: any, canvasJson: any, isPremium: boolean): { valid: boolean; error?: string } {
  if (isPremium) {
    return { valid: true };
  }

  if (width && typeof width === "number" && width > 1920) {
    return { valid: false, error: "Template width exceeds the 1920px low-res limit for standard plan users." };
  }
  if (height && typeof height === "number" && height > 1080) {
    return { valid: false, error: "Template height exceeds the 1080px low-res limit for standard plan users." };
  }

  if (canvasJson && typeof canvasJson === "object") {
    const layers = canvasJson.layers;
    if (Array.isArray(layers)) {
      for (const layer of layers) {
        if (layer && typeof layer === "object" && layer.type === "image" && layer.properties) {
          const w = layer.properties.width;
          const h = layer.properties.height;
          if (w && typeof w === "number" && w > 1920) {
            return { valid: false, error: "Custom background image width exceeds the 1920px low-res limit for standard plan users." };
          }
          if (h && typeof h === "number" && h > 1080) {
            return { valid: false, error: "Custom background image height exceeds the 1080px low-res limit for standard plan users." };
          }
        }
      }
    }
  }

  return { valid: true };
}

templatesRouter.get("/", async (c) => {
  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  const showcase = c.req.query("showcase") === "true";
  try {
    let query = supabase
      .from("templates")
      .select("id, title, description, aspect_ratio, is_public, width, height, category, visibility_tier, canvas_json, showcase_on_landing")
      .eq("is_public", true);

    if (showcase) {
      query = query.eq("showcase_on_landing", true);
    }

    const { data, error } = await query;

    if (error) throw error;

    return c.json({ success: true, data });
  } catch (err) {
    return c.json({ success: false, error: "Database read failure" }, 500);
  }
});

// Admin-only template listing route
templatesRouter.get("/admin/list", jwtVerifyMiddleware, async (c) => {
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;

  if (role !== "admin" && role !== "super_admin") {
    return c.json({ success: false, error: "Access denied. Admin role required." }, 403);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  try {
    const { data, error } = await supabase
      .from("templates")
      .select("*");

    if (error) throw error;

    return c.json({ success: true, data });
  } catch (err) {
    return c.json({ success: false, error: "Database read failure" }, 500);
  }
});