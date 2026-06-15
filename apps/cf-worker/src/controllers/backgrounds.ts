import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const backgroundsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
const ALLOWED_EXT = [".png", ".jpg", ".jpeg", ".webp", ".gif"];
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB per background image
// Strict key pattern for template backgrounds — prevents path traversal on GET
const BG_KEY_PATTERN = /^template-bg\/[0-9a-f-]{36}\.(png|jpg|jpeg|webp|gif)$/;

// Magic-byte signatures for server-side content verification
const IMAGE_MAGIC: Record<string, number[][]> = {
  "image/png":  [[0x89, 0x50, 0x4E, 0x47]],
  "image/jpeg": [[0xFF, 0xD8, 0xFF]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
  "image/gif":  [[0x47, 0x49, 0x46, 0x38]],
};
async function validateImageMagicBytes(file: File, allowedMime: readonly string[]): Promise<boolean> {
  const slice = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(slice);
  return (allowedMime as string[]).some(mime => {
    const sigs = IMAGE_MAGIC[mime] ?? [];
    return sigs.some(sig => sig.every((b, i) => bytes[i] === b));
  });
}

backgroundsRouter.get("/*", async (c) => {
  const prefix = "/api/v1/backgrounds/";
  const path = c.req.path;
  const index = path.indexOf(prefix);
  const key = index !== -1 ? path.substring(index + prefix.length) : path.replace(/^\//, "");

  if (!key) {
    return c.json({ success: false, error: "Filename parameter is missing" }, 400);
  }

  // CRIT-03: Validate key against strict pattern to prevent path traversal
  if (!BG_KEY_PATTERN.test(key)) {
    return c.json({ success: false, error: "Invalid resource key" }, 400);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data } = supabase.storage.from("backgrounds").getPublicUrl(key);

  return c.redirect(data.publicUrl, 302); // 302 not 301 — prevents permanent CDN cache poisoning
});

backgroundsRouter.post("/upload", jwtVerifyMiddleware, async (c) => {
  const payload = c.get("jwtPayload");
  const role = payload?.role || payload?.app_metadata?.role;

  if (!payload) {
    return c.json({ success: false, error: "Invalid or expired session credentials" }, 401);
  }
  if (role !== "admin" && role !== "super_admin") {
    return c.json({ success: false, error: "Access denied. Admin role required." }, 403);
  }

  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;
  
  if (!file) {
    return c.json({ success: false, error: "Background payload missing" }, 400);
  }
  
  if (file.size > MAX_BYTES) {
    return c.json({ success: false, error: "Background image exceeds the 3MB limit." }, 400);
  }
  
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as typeof ALLOWED_IMAGE_TYPES[number])) {
    return c.json({ success: false, error: "Only PNG, JPEG, WebP, or GIF images are accepted." }, 400);
  }

  const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) {
    return c.json({ success: false, error: "Invalid file extension." }, 400);
  }

  // CRIT-01: Magic-byte verification — ensures actual content matches declared MIME
  const magicValid = await validateImageMagicBytes(file, ALLOWED_IMAGE_TYPES);
  if (!magicValid) {
    return c.json({ success: false, error: "File content does not match its declared type." }, 400);
  }

  const key = `template-bg/${crypto.randomUUID()}${ext}`;
  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { error: storageError } = await supabase.storage
      .from("backgrounds")
      .upload(key, await file.arrayBuffer(), {
        contentType: file.type,
        cacheControl: "31536000",
        upsert: false,
      });

    if (storageError) throw storageError;

    return c.json({ success: true, url: `/api/v1/backgrounds/${key}` }, 201);
  } catch (err) {
    return c.json({ success: false, error: "Storage sync failed" }, 500);
  }
});
