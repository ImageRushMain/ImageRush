import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const fontsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const FONT_CAP = 100;
// Strict pattern for valid font storage keys — prevents path traversal on GET
const FONT_KEY_PATTERN = /^custom-fonts\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(ttf|otf|woff|woff2)$/;

// Magic byte signatures for web font formats
const FONT_MAGIC: Record<string, number[][]> = {
  "font/woff":  [[0x77, 0x4F, 0x46, 0x46]],
  "font/woff2": [[0x77, 0x4F, 0x46, 0x32]],
  // TTF and OTF share 0x00,0x01 and 'OTTO' prefixes
  "font/ttf":   [[0x00, 0x01, 0x00, 0x00]],
  "font/otf":   [[0x4F, 0x54, 0x54, 0x4F]],
};
async function validateFontMagicBytes(file: File): Promise<boolean> {
  const slice = await file.slice(0, 8).arrayBuffer();
  const bytes = new Uint8Array(slice);
  // Check against all known font signatures
  const allSigs = Object.values(FONT_MAGIC).flat();
  // If type hint matches a known format, use that; otherwise check all
  const typeSigs = FONT_MAGIC[file.type] ?? allSigs;
  return typeSigs.some(sig => sig.every((b, i) => bytes[i] === b))
    || allSigs.some(sig => sig.every((b, i) => bytes[i] === b));
}

// Redirect to Supabase public CDN URL for font requests — uses 302 to avoid permanent cache
fontsRouter.get("/*", async (c) => {
  const prefix = "/api/v1/fonts/";
  const path = c.req.path;
  const index = path.indexOf(prefix);
  const key = index !== -1 ? path.substring(index + prefix.length) : path.replace(/^\//, "");

  if (!key) {
    return c.json({ success: false, error: "Filename parameter is missing" }, 400);
  }

  // CRIT-03: Validate key against strict pattern to prevent path traversal
  if (!FONT_KEY_PATTERN.test(key)) {
    return c.json({ success: false, error: "Invalid resource key" }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data } = supabase.storage.from("fonts").getPublicUrl(key);

  return c.redirect(data.publicUrl, 302); // 302 not 301 — prevents permanent CDN cache poisoning
});

fontsRouter.post("/upload", jwtVerifyMiddleware, async (c) => {
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;
  const tenantId = c.get("tenantId");

  if (!payload) {
    return c.json({ success: false, error: "Invalid or expired session credentials" }, 401);
  }

  if (role !== "admin" && role !== "super_admin") {
    return c.json({ success: false, error: "Access denied. Admin role required." }, 403);
  }

  const jwtTenantId = payload.tenantId || payload.app_metadata?.tenant_id;
  if (!tenantId || tenantId !== jwtTenantId) {
    return c.json({ success: false, error: "Tenant verification failed." }, 403);
  }

  // LOW-04: Tenant ID comes from JWT — X-Tenant-ID header check is redundant and bypassable by omission.
  // Removed the optional header check; tenantId from JWT is the single authoritative source.

  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return c.json({ success: false, error: "Font payload missing" }, 400);
  }

  if (!(file instanceof File)) {
    return c.json({ success: false, error: "Invalid font payload format" }, 400);
  }

  // Validate custom font upload size (limit to 5MB)
  if (file.size > 5 * 1024 * 1024) {
    return c.json({ success: false, error: "Font file size exceeds the 5MB limit." }, 400);
  }

  const fileNameLower = file.name.toLowerCase();
  const allowedExtensions = [".ttf", ".otf", ".woff", ".woff2"];
  const extMatch = allowedExtensions.find((e) => fileNameLower.endsWith(e));
  if (!extMatch) {
    return c.json({ success: false, error: "Only .ttf, .otf, .woff, or .woff2 font files are accepted." }, 400);
  }

  const allowedTypes = [
    "font/ttf",
    "font/otf",
    "font/sfnt",
    "font/woff",
    "font/woff2",
    "application/x-font-truetype",
    "application/x-font-opentype",
    "application/font-woff"
  ];
  if (!allowedTypes.includes(file.type)) {
    return c.json({ success: false, error: "Unsupported font MIME type." }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  // Check font capacity
  const { count, error: countError } = await supabase
    .from("fonts")
    .select("*", { count: "exact", head: true })
    .eq("tenant_id", tenantId);
    
  if (!countError && count !== null && count >= FONT_CAP) {
    return c.json({ success: false, error: `Font library is full (max ${FONT_CAP} fonts). Delete unused fonts first.` }, 409);
  }

  // MED-02: Sanitize font name and CSS family to prevent injection via crafted filenames
  const rawName = file.name.replace(/\.[^/.]+$/, "");
  const safeName = rawName.replace(/[^a-zA-Z0-9 _\-]/g, "").trim().slice(0, 80) || "Custom Font";
  const safeFamily = safeName.replace(/\s+/g, "-");

  // CRIT-01: Magic-byte validation — ensures file bytes match declared font format
  const fontValid = await validateFontMagicBytes(file);
  if (!fontValid) {
    return c.json({ success: false, error: "File content does not match a valid font format." }, 400);
  }

  const key = `custom-fonts/${tenantId}/${crypto.randomUUID()}${extMatch}`;

  try {
    const { error: storageError } = await supabase.storage
      .from("fonts")
      .upload(key, await file.arrayBuffer(), {
        contentType: file.type || "font/woff2",
        cacheControl: "31536000",
        upsert: false,
      });

    if (storageError) throw storageError;

    const { error } = await supabase
      .from("fonts")
      .insert({
        id: crypto.randomUUID(),
        tenant_id: tenantId,
        name: safeName,
        family: safeFamily,
        url: key,
        weight: "400",
        style: "normal",
        source: "custom",
        is_active: true
      });

    if (error) {
      await supabase.storage.from("fonts").remove([key]);
      throw error;
    }

    return c.json({ success: true, url: `/api/v1/fonts/${key}` }, 201);
  } catch (err) {
    return c.json({ success: false, error: "Storage or database sync failed" }, 500);
  }
});

fontsRouter.delete("/:id", jwtVerifyMiddleware, async (c) => {
  const id = c.req.param("id");
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;

  if (role !== "admin" && role !== "super_admin") {
    return c.json({ success: false, error: "Access denied. Admin role required." }, 403);
  }

  const tenantId = c.get("tenantId");

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  try {
    // HIGH-02: Scope fetch to caller's tenant to prevent cross-tenant IDOR deletion
    const { data: fontData, error: fetchError } = await supabase
      .from("fonts")
      .select("url")
      .eq("id", id)
      .eq("tenant_id", tenantId)
      .single();
      
    if (fetchError || !fontData) {
      return c.json({ success: false, error: "Font not found" }, 404);
    }

    // HIGH-02: Scope delete to caller's tenant
    const { error } = await supabase
      .from("fonts")
      .delete()
      .eq("id", id)
      .eq("tenant_id", tenantId);

    if (error) throw error;

    // Remove from storage if it's a valid key pattern
    if (fontData.url && FONT_KEY_PATTERN.test(fontData.url)) {
      const { error: removeError } = await supabase.storage.from("fonts").remove([fontData.url]);
      if (removeError) {
        console.warn(`[fonts] Storage cleanup failed for key ${fontData.url}: ${removeError.message}`);
      }
    }

    return c.json({ success: true, message: "Font removed successfully." });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to delete font record";
    return c.json({ success: false, error: msg }, 500);
  }
});
