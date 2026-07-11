import { MiddlewareHandler } from "hono";
import { Env, Variables } from "../index";
import { createClient } from "@supabase/supabase-js";

let isMockBootstrapped = false;

async function seedMockData(supabaseUrl: string, serviceRoleKey: string) {
  const mockUserId = "458787a2-1e9a-412f-9273-097d4cfbda48";
  const mockTenantId = "71e19487-17eb-44c1-924c-097d4cfbda48";

  try {
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    // 1. Check if tenant exists; if not, seed tenants
    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("id")
      .eq("id", mockTenantId)
      .maybeSingle();

    if (tenantError) throw tenantError;

    if (!tenant) {
      const { error: insertTenantError } = await supabase
        .from("tenants")
        .insert({
          id: mockTenantId,
          name: "Mock Dev Tenant",
          slug: "mock-dev-tenant"
        });
      
      if (insertTenantError && insertTenantError.code !== "23505") {
        throw insertTenantError;
      }
    }

    // 2. Check if public profile exists; if not, seed users_public
    const { data: userPublic, error: userPublicError } = await supabase
      .from("users_public")
      .select("id")
      .eq("id", mockUserId)
      .maybeSingle();

    if (userPublicError) throw userPublicError;

    if (!userPublic) {
      const { error: insertPublicError } = await supabase
        .from("users_public")
        .insert({
          id: mockUserId,
          tenant_id: mockTenantId,
          username: "mockuser",
          display_name: "Mock User",
          role: "user"
        });

      if (insertPublicError && insertPublicError.code !== "23505") {
        throw insertPublicError;
      }
    }

    // 3. Check if private profile exists; if not, seed users_private
    const { data: userPrivate, error: userPrivateError } = await supabase
      .from("users_private")
      .select("id")
      .eq("id", mockUserId)
      .maybeSingle();

    if (userPrivateError) throw userPrivateError;

    if (!userPrivate) {
      const { error: insertPrivateError } = await supabase
        .from("users_private")
        .insert({
          id: mockUserId,
          tenant_id: mockTenantId,
          email: "mockuser@example.com",
          role: "free",
          is_admin: false
        });

      if (insertPrivateError && insertPrivateError.code !== "23505") {
        throw insertPrivateError;
      }
    }

    isMockBootstrapped = true;
  } catch (err: any) {
    if (err.code === "23505") {
      isMockBootstrapped = true;
    } else {
      console.error("Failed to seed mock data:", err);
    }
  }
}

export const jwtVerifyMiddleware: MiddlewareHandler<{ Bindings: Env; Variables: Variables }> = async (c, next) => {
  const authHeader = c.req.header("Authorization");

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ success: false, error: "Missing authorization token header" }, 401);
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = await verifyJwtToken(token, c.env.JWT_SECRET);
    c.set("jwtPayload", payload);
    c.set("userId", payload.sub);
    c.set("tenantId", payload.tenantId);

    if (c.env.JWT_SECRET === "dev-jwt-secret-change-me" &&
        payload.sub === "458787a2-1e9a-412f-9273-097d4cfbda48" &&
        payload.tenantId === "71e19487-17eb-44c1-924c-097d4cfbda48" &&
        !isMockBootstrapped) {
      await seedMockData(c.env.SUPABASE_URL, c.env.SUPABASE_SERVICE_ROLE_KEY);
    }

    await next();
  } catch (err) {
    return c.json({ success: false, error: "Invalid or expired session credentials" }, 401);
  }
};

async function verifyJwtToken(token: string, secret: string): Promise<any> {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid token structure");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const encoder = new TextEncoder();
  const secretKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signature = base64UrlDecode(signatureB64);
  const data = encoder.encode(`${headerB64}.${payloadB64}`);

  const isValid = await crypto.subtle.verify("HMAC", secretKey, signature, data);
  if (!isValid) {
    throw new Error("JWT signature verification failed.");
  }

  const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(payloadB64)));
  
  // Verify expiration claim
  const currentTime = Math.floor(Date.now() / 1000);
  if (!payload.exp) {
    throw new Error("JWT expiration claim is missing.");
  }
  if (currentTime >= payload.exp) {
    throw new Error("JWT session has expired.");
  }

  return payload;
}

function base64UrlDecode(input: string): Uint8Array {
  let base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  const raw = atob(base64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}
