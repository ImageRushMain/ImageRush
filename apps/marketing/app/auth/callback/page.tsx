"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "../../../lib/supabase";

/**
 * OAuth landing page.
 *
 * Supabase's implicit OAuth flow returns the session in the URL hash to this
 * route. The client detects it automatically (detectSessionInUrl: true); this
 * component just waits for the session to land, then forwards the user:
 *   - to the onboarding wizard if a slug was claimed before signing in, or
 *   - back to the page they started from (default: the landing page).
 *
 * If credentials are misconfigured there's no hash to read, so we show an
 * actionable error rather than spinning forever.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function finish() {
      if (!isSupabaseConfigured()) {
        setError(
          "Supabase isn't configured. Set NEXT_PUBLIC_SUPABASE_URL and " +
            "NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/marketing/.env.local, then " +
            "add this site's URL to Supabase → Authentication → URL Configuration → Redirect URLs."
        );
        return;
      }

      // Resolve the OAuth session that just landed (from the hash for implicit
      // flow, or via exchange for PKCE). If it isn't ready yet, fall back to
      // getSession().
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (!active) return;

      if (sessionError || !session) {
        setError("We couldn't complete sign-in. Please try again.");
        return;
      }

      // Resume onboarding if the user had stashed onboarding active flag.
      const hasOnboardingActive =
        typeof window !== "undefined" &&
        (localStorage.getItem("imagerush_onboarding_active") ||
          sessionStorage.getItem("imagerush_onboarding_active"));

      const returnTo = (typeof window !== "undefined" && sessionStorage.getItem("imagerush_auth_return_to")) || "/";
      if (typeof window !== "undefined") sessionStorage.removeItem("imagerush_auth_return_to");

      router.replace(hasOnboardingActive ? "/?onboarding=1" : returnTo);
    }

    finish();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-[#09090b] text-center px-6">
      {error ? (
        <div className="max-w-md text-sm text-red-400 font-mono">{error}</div>
      ) : (
        <>
          <div className="w-10 h-10 border-4 border-t-[#3B82F6] border-zinc-800 rounded-full animate-spin" />
          <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
            Finishing sign-in…
          </span>
        </>
      )}
    </div>
  );
}
