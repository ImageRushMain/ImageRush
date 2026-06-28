"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Sparkle, Stack, CreditCard, GoogleLogo } from "@phosphor-icons/react";
import { useMarketing } from "../../context/MarketingContext";

interface DynamicIslandNavProps {
  onEnterStudio?: () => void;
}

export function DynamicIslandNav({ onEnterStudio }: DynamicIslandNavProps) {
  const [islandState, setIslandState] = useState<"compact" | "expanded" | "notification">("compact");
  const [authError, setAuthError] = useState<string | null>(null);
  const { user, profile, credits, subscription, signInWithGoogle } = useMarketing();

  // Using spring coefficients from Calibration Table (Stiffness: 140, Damping: 18)
  const springConfig = { type: "spring", stiffness: 140, damping: 18 };

  const handleFocus = () => {
    setIslandState("expanded");
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIslandState("compact");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      setIslandState("expanded");
      e.preventDefault();
    }
    if (e.key === "Escape") {
      setIslandState("compact");
      e.preventDefault();
    }
  };

  // Determine user information
  const emailInitial = user?.email?.charAt(0).toUpperCase() || "U";
  const avatarUrl = user?.user_metadata?.avatar_url || profile?.avatar_url;
  
  // Custom display parameters for plan name
  const isPro = subscription?.status === "active" || profile?.role === "admin";
  const planName = isPro ? "Pro Plan" : "Starter Plan";

  // Custom display parameters for credits
  // Balance defaults to 50 for registered users if credits is not yet loaded, or 0 for guest.
  const currentCredits = credits ? parseFloat(credits.balance) : (user ? 50 : 0);
  const allocatedCredits = credits ? parseFloat(credits.allocated) : (user ? 50 : 0);
  const creditsDisplay = `${currentCredits}/${allocatedCredits}`;

  return (
    <div className="fixed top-6 left-0 right-0 flex justify-center items-center z-50 pointer-events-none">
      <motion.div
        layout
        transition={springConfig}
        className="pointer-events-auto bg-[#111113] text-white rounded-full flex items-center overflow-hidden border border-[#1d1d20] shadow-diffuse-lg cursor-pointer focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none"
        onMouseEnter={() => setIslandState("expanded")}
        onMouseLeave={() => setIslandState("compact")}
        onClick={() => {
          if (islandState === "compact") setIslandState("expanded");
        }}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="navigation"
        aria-label="Primary Navigation"
        aria-expanded={islandState === "expanded"}
      >
        <motion.div layout className="flex items-center px-4 py-2 gap-3">
          {/* Visually hidden toggle button for keyboard navigation when compact */}
          {islandState === "compact" && (
            <button
              type="button"
              onClick={() => setIslandState("expanded")}
              className="sr-only focus:not-sr-only focus:absolute focus:inset-0 focus:z-10 focus:bg-[#111113] focus:text-white focus:rounded-full focus:flex focus:items-center focus:justify-center focus:px-4 focus:py-2 focus:outline-none"
              aria-label="Expand navigation menu"
            >
              Expand Menu
            </button>
          )}
          {/* 1. Icon slot matching state */}
          <motion.div layout className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
            {islandState === "compact" && <Sparkle size={16} className="text-[#3B82F6]" aria-hidden="true" />}
            {islandState === "expanded" && <Stack size={16} className="text-white" aria-hidden="true" />}
            {islandState === "notification" && <CreditCard size={16} className="text-rose-400" aria-hidden="true" />}
          </motion.div>

          {/* 2. Transition content maps */}
          <AnimatePresence mode="wait">
            {islandState === "compact" && (
              <motion.div
                key="compact-txt"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="flex items-center gap-2 pr-2 text-xs font-medium uppercase tracking-[0.15em]"
              >
                <span>ImageRush</span>
                {user && (
                  <span className="text-[10px] font-mono tracking-normal lowercase text-[#3B82F6]">
                    ({planName})
                  </span>
                )}
              </motion.div>