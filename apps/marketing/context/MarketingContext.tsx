"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { OnboardingModal, OnboardingData } from "../components/onboarding/OnboardingModal";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkle } from "@phosphor-icons/react";
import { LenisScrollWrapper } from "../components/scroll/LenisScrollWrapper";
import { PreloaderUI } from "../components/3d/PreloaderUI";
import { DynamicIslandNav } from "../components/layout/DynamicIslandNav";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

export interface AuthError {
  message: string;
  /** True when the error is configuration (no real Supabase credentials). */
  isConfigError: boolean;
}

interface MarketingContextType {
  assetsLoaded: boolean;
  openOnboarding: () => void;
  closeOnboarding: () => void;
  user: any;
  profile: any;
  credits: any;
  subscription: any;
  authLoading: boolean;
  /**
   * Initiates Google OAuth. Resolves on success. Throws an Error whose message
   * is user-facing (e.g. misconfigured credentials, blocked popup, network).
   */
  signInWithGoogle: (isOnboarding?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
}

const MarketingContext = createContext<MarketingContextType | undefined>(undefined);

export function MarketingProvider({ children }: { children: React.ReactNode }) {
  const [assetsLoaded, setAssetsLoaded] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [redirectingData, setRedirectingData] = useState<OnboardingData | null>(null);

  // Authentication & billing states
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [credits, setCredits] = useState<any>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Helper to fetch details from Supabase with safety fallbacks
  const fetchUserData = async (userId: string) => {
    try {
      // 1. Fetch public profile
      const { data: profileData } = await supabase
        .from("users_public")
        .select("*, tenants(slug)")
        .eq("id", userId)
        .single();
      if (profileData) {
        setProfile({
          ...profileData,
          subdomain_slug: profileData.tenants?.slug || ""
        });
      }

      // 2. Fetch credits
      const { data: creditsData } = await supabase
        .from("billing_credits")
        .select("*")
        .eq("user_id", userId)
        .single();
      if (creditsData) {
        setCredits(creditsData);
      }

      // 3. Fetch subscription
      const { data: subData } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", userId)
        .single();
      if (subData) {
        setSubscription(subData);
      }
    } catch (err) {
      console.warn("Failed to fetch custom database profile elements:", err);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    // Retrieve onboarding state on mount
    if (typeof window !== "undefined") {
      const isOnboardingActive = localStorage.getItem("imagerush_onboarding_active") || sessionStorage.getItem("imagerush_onboarding_active");
      if (isOnboardingActive) {
        setIsOnboardingOpen(true);
      }
    }

    // Check initial active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      const activeUser = session?.user ?? null;
      setUser(activeUser);
      if (activeUser) {
        fetchUserData(activeUser.id);
      } else {
        setAuthLoading(false);
      }
    });

    // Listen to changes in auth states
    const { data: { subscription: authListener } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const activeUser = session?.user ?? null;
        setUser(activeUser);
        if (activeUser) {
          await fetchUserData(activeUser.id);
        } else {
          setProfile(null);
          setCredits(null);
          setSubscription(null);
          setAuthLoading(false);
        }
      }
    );

    return () => {
      authListener.unsubscribe();
    };
  }, []);

  const signInWithGoogle = async (isOnboarding = false) => {
    try {
      // Guard against misconfigured credentials — otherwise signInWithOAuth
      // navigates the browser to an invalid URL (e.g. "sk_test_.../auth/...")
      // and the user sees a raw navigation error with no useful cause.
      if (!isSupabaseConfigured()) {
        throw new Error(
          "Supabase isn't configured. Set NEXT_PUBLIC_SUPABASE_URL and " +
            "NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/marketing/.env.local, then " +
            "add this site to Supabase → Authentication → URL Configuration → Redirect URLs."
        );
      }

      // Stash onboarding active flag if signing in from onboarding, or clean it up if not
      if (typeof window !== "undefined") {
        if (isOnboarding) {
          localStorage.setItem("imagerush_onboarding_active", "true");
          sessionStorage.setItem("imagerush_onboarding_active", "true");
        } else {
          localStorage.removeItem("imagerush_onboarding_active");
          sessionStorage.removeItem("imagerush_onboarding_active");
        }
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          // After Google redirects back, Supabase exchanges the code and lands
          // here with the session in the URL hash. detectSessionInUrl (set on
          // the client) parses it automatically.
          redirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback`
              : undefined,
        },
      });
      if (error) throw error;
    } catch (err: any) {
      // Re-throw so the caller (nav button / onboarding modal) can surface a
      // visible error instead of silently logging to the console.
      console.error("Google login initiation error:", err);
      throw err;
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (err) {
      console.error("Sign-out error:", err);
    }
  };

  const handleLaunchStudio = async (data: OnboardingData) => {
    setIsOnboardingOpen(false);
    // Snapshot for the splash before any async mutation.
    const splashData = { ...data };
    setRedirectingData(splashData);

    if (typeof window !== "undefined") {
      localStorage.removeItem("imagerush_onboarding_active");
      sessionStorage.removeItem("imagerush_onboarding_active");
    }

    const editorUrl = process.env.NEXT_PUBLIC_EDITOR_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "https://editor.imagerush.com");

    const finalSlug = data.slug;

    // Redirect to the Vite Editor app
    setTimeout(() => {
      if (typeof window !== "undefined" && editorUrl) {
        if (data.isBlank) {
          window.location.href = `${editorUrl}?slug=${finalSlug}&width=${data.width}&height=${data.height}&category=${encodeURIComponent(data.category || "")}&title=${encodeURIComponent("Blank " + (data.category || "Design"))}`;
        } else {
          window.location.href = `${editorUrl}?slug=${finalSlug}&template=${data.templateId}`;
        }
      }
    }, 2500);
  };

  return (
    <MarketingContext.Provider
      value={{
        assetsLoaded,
        openOnboarding: () => setIsOnboardingOpen(true),
        closeOnboarding: () => setIsOnboardingOpen(false),
        user,
        profile,
        credits,
        subscription,
        authLoading,
        signInWithGoogle,
        signOut,
      }}
    >
      <LenisScrollWrapper>
        {/* 1. Global Preloader UI */}
        <PreloaderUI onLoadComplete={() => setAssetsLoaded(true)} />

        {/* 2. Floating Navigation Island */}
        {assetsLoaded && (
          <DynamicIslandNav onEnterStudio={() => setIsOnboardingOpen(true)} />
        )}

        {children}

        {/* 4. Onboarding Modal Overlay */}
        <OnboardingModal
          isOpen={isOnboardingOpen}
          onLaunch={handleLaunchStudio}
          onClose={() => {
            setIsOnboardingOpen(false);
            if (typeof window !== "undefined") {
              localStorage.removeItem("imagerush_onboarding_active");
              sessionStorage.removeItem("imagerush_onboarding_active");
            }
          }}
        />

        {/* 5. Redirecting Overlay splash screen */}
        <AnimatePresence>
          {redirectingData && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              aria-live="polite"
              className="fixed inset-0 bg-[#09090b] text-white flex flex-col items-center justify-center z-[100] p-6 text-center"
            >
              <div className="flex flex-col items-center gap-6 max-w-sm">
                <Sparkle size={40} className="text-cyan-400 animate-spin" aria-hidden="true" />
                <h2 className="text-2xl font-bold tracking-tight">Creating Studio</h2>
                <p className="text-sm text-zinc-400">
                  Registering subdomain <code className="text-white">imagerush.com/{redirectingData.slug}</code> using isolated Supabase RLS schemas...
                </p>
                <div 
                  role="progressbar" 
                  aria-label="Loading workspace"
                  className="w-32 h-[2px] bg-zinc-800 rounded-full overflow-hidden relative mt-2"
                >
                  <div className="h-full bg-cyan-400 w-full animate-shimmer" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </LenisScrollWrapper>
    </MarketingContext.Provider>
  );
}

export function useMarketing() {
  const context = useContext(MarketingContext);
  if (!context) {
    throw new Error("useMarketing must be used within a MarketingProvider");
  }
  return context;
}
