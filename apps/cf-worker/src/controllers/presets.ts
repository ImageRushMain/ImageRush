import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const presetsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

presetsRouter.delete("/:id", jwtVerifyMiddleware, async (c) => {
  const id = c.req.param("id");
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return c.json({ success: false, error: "Invalid preset ID format. Must be a valid UUID." }, 400);
  }
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;
  const tenantId = c.get("tenantId");

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  try {
    // Fetch the preset first to check its tenant_id
    const { data: presetData, error: fetchError } = await supabase
      .from("text_presets")
      .select("tenant_id")
      .eq("id", id)
      .single();

    if (fetchError || !presetData) {
      return c.json({ success: false, error: "Text preset not found" }, 404);
    }

    // Enforce tenant boundary:
    // 1. If it belongs to a specific tenant, it MUST match the user's tenantId.
    if (presetData.tenant_id !== null) {
      if (presetData.tenant_id !== tenantId) {
        return c.json({ success: false, error: "Access denied. Cross-tenant deletion is not allowed." }, 403);
      }
    } else {
      // 2. If it is a global preset (tenant_id IS NULL), it can only be deleted if role is admin/super_admin.
      if (role !== "admin" && role !== "super_admin") {
        return c.json({ success: false, error: "Access denied. Admin role required to delete global presets." }, 403);
      }
    }

    const { error } = await supabase
      .from("text_presets")
      .delete()
      .eq("id", id);

    if (error) throw error;
    return c.json({ success: true, message: "Text preset removed successfully." });
  } catch (err: any) {
    return c.json({ success: false, error: err.message || "Failed to delete preset record" }, 500);
  }
});
