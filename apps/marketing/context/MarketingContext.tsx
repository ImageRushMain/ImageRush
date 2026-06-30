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