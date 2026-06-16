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

templatesRouter.post("/", jwtVerifyMiddleware, async (c) => {
  const body = await c.req.json();
  const { title, description, width, height, aspect_ratio, canvasJson, isPublic } = body;
  const tenantId = c.get("tenantId");
  const userId = c.get("userId");

  const headerTenantId = c.req.header("X-Tenant-ID");
  if (headerTenantId && headerTenantId !== tenantId) {
    return c.json({ success: false, error: "Tenant verification failed." }, 403);
  }

  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;

  if (!title || !width || !height || !canvasJson) {
    return c.json({ success: false, error: "Missing required template schema parameters" }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  const isPremium = (role === "admin" || role === "super_admin") || await isPremiumTenant(supabase, tenantId);

  // Enforce resolution limits for standard plan users
  const resCheck = checkResolutionLimit(width, height, canvasJson, isPremium);
  if (!resCheck.valid) {
    return c.json({
      success: false,
      error: {
        code: "RESOLUTION_LIMIT_EXCEEDED",
        message: resCheck.error || "Template resolution exceeds the permissible limits."
      }
    }, 400);
  }

  // Restrict isPublic creation to admin
  if (isPublic === true && role !== "admin" && role !== "super_admin") {
    return c.json({ success: false, error: "Access denied. Only admin users can create public templates." }, 403);
  }


  const id = crypto.randomUUID();

  try {
    const { error } = await supabase
      .from("templates")
      .insert({
        id,
        tenant_id: tenantId,
        title,
        description: description || "",
        width,
        height,
        aspect_ratio: aspect_ratio || "16:9",
        canvas_json: canvasJson,
        is_public: isPublic || false,
        created_by: userId,
        updated_by: userId
      });

    if (error) throw error;

    return c.json({ success: true, templateId: id }, 201);
  } catch (err) {
    return c.json({ success: false, error: "Failed to create template record" }, 500);
  }
});

templatesRouter.get("/:id", jwtVerifyMiddleware, async (c) => {
  const id = c.req.param("id");
  const tenantId = c.get("tenantId");
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;

  const headerTenantId = c.req.header("X-Tenant-ID");
  if (headerTenantId && headerTenantId !== tenantId) {
    return c.json({ success: false, error: "Tenant verification failed." }, 403);
  }
  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { data, error } = await supabase
      .from("templates")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !data) {
      return c.json({ success: false, error: "Template not found" }, 404);
    }

    // Admins bypass tenant checks. Other users must match tenantId or template must be public.
    if (data.tenant_id !== tenantId && !data.is_public && role !== "admin" && role !== "super_admin") {
      return c.json({ success: false, error: "Resource tenant scope does not match requests authenticated tenant ID." }, 403);
    }

    return c.json({ success: true, data });
  } catch (err) {
    return c.json({ success: false, error: "Failed to retrieve template record" }, 500);
  }
});