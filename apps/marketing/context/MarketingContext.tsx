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
  signInWithGoogle: () => Promise<void>;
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

  const signInWithGoogle = async () => {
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

      // Stash onboarding active flag
      if (typeof window !== "undefined") {
        localStorage.setItem("imagerush_onboarding_active", "true");
        sessionStorage.setItem("imagerush_onboarding_active", "true");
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

    let editorUrl = process.env.NEXT_PUBLIC_EDITOR_URL;
    if (!editorUrl && typeof window !== "undefined") {
      const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
      editorUrl = isLocal ? `http://${window.location.hostname}:3001` : window.location.origin;
    }

    const finalSlug = data.slug;

    // Redirect to the Vite Editor app