import { createClient } from "@supabase/supabase-js";

/**
 * Supabase browser client.
 *
 * The previous version silently swallowed misconfiguration: when the env vars
 * held placeholder values (`sk_test_...`) `createClient` still succeeded, and
 * `signInWithOAuth` then tried to navigate the browser to an invalid URL
 * (`sk_test_.../auth/v1/authorize`) — surfacing as a hard error with no hint
 * about the real cause. We now resolve the values once, expose an
 * `isSupabaseConfigured()` guard, and let callers fail loudly with an
 * actionable message instead of navigating to a broken URL.
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

const PLACEHOLDER_URL = "https://your-supabase-url.supabase.co";

/** True only when real (non-placeholder) Supabase credentials are present. */
export function isSupabaseConfigured(): boolean {
  if (!supabaseUrl || !supabaseAnonKey) return false;
  if (supabaseUrl === PLACEHOLDER_URL) return false;
  if (supabaseUrl.startsWith("sk_") || supabaseAnonKey.startsWith("sk_test")) {
    return false;
  }
  // Must look like a Supabase project URL.
  return /^https?:\/\/[a-z0-9.\-]+\.supabase\.co/i.test(supabaseUrl);
}

/** Human-readable reason Supabase auth will fail, or null when configured. */
export function supabaseConfigError(): string | null {
  if (isSupabaseConfigured()) return null;
  return (
    "Supabase isn't configured yet. Open apps/marketing/.env.local and set " +
    "NEXT_PUBLIC_SUPABASE_URL to your project URL (https://<project>.supabase.co) " +
    "and NEXT_PUBLIC_SUPABASE_ANON_KEY to your project's anon public key. " +
    "Then add this site's URL to Supabase → Authentication → URL Configuration → Redirect URLs."
  );
}

export const supabase = createClient(supabaseUrl || PLACEHOLDER_URL, supabaseAnonKey || "missing-anon-key", {
  auth: {
    // Implicit flow: tokens return in the URL hash and are auto-detected on
    // load by `detectSessionInUrl`, which is the zero-server-dependency path
    // for a client-rendered Next.js app (no /auth/callback route required).
    flowType: "implicit",
    detectSessionInUrl: true,
    autoRefreshToken: true,
    persistSession: true,
  },
});
