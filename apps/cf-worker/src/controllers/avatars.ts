import { Hono } from "hono";
import { Env, Variables } from "../index";
import { jwtVerifyMiddleware } from "../middleware/auth";
import { createClient } from "@supabase/supabase-js";

export const avatarsRouter = new Hono<{ Bindings: Env; Variables: Variables }>();

const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp"] as const;
const ALLOWED_EXT  = [".png", ".jpg", ".jpeg", ".webp"];
const MAX_BYTES    = 256 * 1024; // 256 KB
// UUID-keyed avatar path pattern — prevents deletion of arbitrary keys
const AVATAR_KEY_PATTERN = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|jpeg|webp)$/;

// Magic-byte signatures for server-side content verification
const MAGIC_BYTES: Record<string, number[][]> = {
  "image/png":  [[0x89, 0x50, 0x4E, 0x47]],
  "image/jpeg": [[0xFF, 0xD8, 0xFF]],
  "image/webp": [[0x52, 0x49, 0x46, 0x46]],
};
async function validateMagicBytes(file: File, allowedMime: readonly string[]): Promise<boolean> {
  const slice = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(slice);
  return (allowedMime as string[]).some(mime => {
    const sigs = MAGIC_BYTES[mime] ?? [];
    return sigs.some(sig => sig.every((b, i) => bytes[i] === b));
  });
}

// POST /api/v1/avatars/upload — authenticated, any user
avatarsRouter.post("/upload", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  if (!userId) return c.json({ success: false, error: "Unauthorized" }, 401);

  const form = await c.req.formData();
  const file = form.get("file") as File | null;
  if (!file) return c.json({ success: false, error: "Missing file" }, 400);

  if (!(file instanceof File)) {
    return c.json({ success: false, error: "Invalid file upload structure." }, 400);
  }

  // Layer 1: MIME type allowlist
  if (!ALLOWED_MIME.includes(file.type as typeof ALLOWED_MIME[number]))
    return c.json({ success: false, error: "Only PNG, JPEG, or WebP images are accepted." }, 400);

  // Layer 2: File extension allowlist (prevents MIME spoofing)
  const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXT.includes(ext))
    return c.json({ success: false, error: "Invalid file extension." }, 400);

  // Layer 3: Hard size limit
  if (file.size > MAX_BYTES)
    return c.json({ success: false, error: "Avatar must be under 256 KB. Please compress the image first." }, 400);

  // Layer 4: Magic-byte verification — ensures actual content matches declared MIME
  const magicValid = await validateMagicBytes(file, ALLOWED_MIME);
  if (!magicValid)
    return c.json({ success: false, error: "File content does not match its declared type." }, 400);

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);

  // Read existing avatar key to delete it after successful upload
  const { data: existing } = await supabase
    .from("users_public")
    .select("avatar_url")
    .eq("id", userId)
    .single();

  // Upload new avatar. Key is UUID-based so it's unique and cache-safe.
  const newKey = `${userId}/${crypto.randomUUID()}${ext}`;
  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(newKey, await file.arrayBuffer(), {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
  if (uploadError) return c.json({ success: false, error: "Storage upload failed." }, 500);

  // Generate a 1-hour signed URL for the new avatar (shorter TTL = less abuse window)
  const { data: signedData, error: signError } = await supabase.storage
    .from("avatars")
    .createSignedUrl(newKey, 3600);
  if (signError || !signedData)
    return c.json({ success: false, error: "Failed to generate signed URL." }, 500);

  // Persist the storage key (not the signed URL) in the DB
  const { data: updatedData, error: dbError } = await supabase
    .from("users_public")
    .update({ avatar_url: newKey })
    .eq("id", userId)
    .select();
  if (dbError || !updatedData || updatedData.length === 0) {
    // Rollback: delete the just-uploaded file to avoid orphan
    await supabase.storage.from("avatars").remove([newKey]);
    return c.json({ success: false, error: dbError?.message || "User profile not found." }, 500);
  }

  // Delete old avatar from storage after successful DB write (ownership-scoped)
  if (existing?.avatar_url && existing.avatar_url !== newKey) {
    // Validate full key pattern before deletion to prevent arbitrary path deletion
    if (AVATAR_KEY_PATTERN.test(existing.avatar_url) && existing.avatar_url.startsWith(`${userId}/`)) {
      const { error: removeError } = await supabase.storage.from("avatars").remove([existing.avatar_url]);
      if (removeError) {
        console.warn(`[avatars] Failed to remove old avatar ${existing.avatar_url}: ${removeError.message}`);
      }
    }
  }

  return c.json({ success: true, signedUrl: signedData.signedUrl }, 201);
});

// GET /api/v1/avatars/signed?key=<storageKey> — authenticated, ownership-enforced
avatarsRouter.get("/signed", jwtVerifyMiddleware, async (c) => {
  const userId = c.get("userId");
  const key = c.req.query("key");
  if (!key) return c.json({ success: false, error: "Missing key" }, 400);

  // IDOR prevention: key must belong to the authenticated user's namespace
  if (!AVATAR_KEY_PATTERN.test(key) || !key.startsWith(`${userId}/`)) {
    return c.json({ success: false, error: "Forbidden" }, 403);
  }

  const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await supabase.storage.from("avatars").createSignedUrl(key, 3600);
  if (error || !data) return c.json({ success: false, error: "Failed to generate URL." }, 500);

  return c.json({ success: true, signedUrl: data.signedUrl });
});
