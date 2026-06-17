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
