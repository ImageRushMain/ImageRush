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
            )}

            {islandState === "expanded" && (
              <motion.div
                key="expanded-menu"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 sm:gap-6 text-sm"
              >
                <a href="/#features" className="hidden sm:inline hover:text-[#3B82F6] focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 focus-visible:outline-none transition-colors rounded px-1.5 py-0.5">Features</a>
                <a href="/marketplace" className="hover:text-[#3B82F6] focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 focus-visible:outline-none transition-colors rounded px-1.5 py-0.5">Marketplace</a>
                
                {/* 3. Account / Profile Tab Indicator or Sign-In button */}
                {user ? (
                  <a href="/account" className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#09090b] border border-[#1d1d20] hover:border-[#3B82F6] text-xs transition-colors">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="User Avatar" className="w-5 h-5 rounded-full" />
                    ) : (
                      <div 
                        role="img" 
                        aria-label={`Avatar placeholder showing ${emailInitial}`}
                        className="w-5 h-5 rounded-full bg-[#3B82F6]/20 text-[#3B82F6] flex items-center justify-center font-black text-[9px]"
                      >
                        {emailInitial}
                      </div>
                    )}
                    <div className="flex flex-col text-[9px] leading-tight select-none">
                      <span className="font-semibold text-white">{planName}</span>
                      <span className="text-[#a1a1aa] font-mono">{creditsDisplay} credits</span>
                    </div>
                  </a>
                ) : (
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      setAuthError(null);
                      try {
                        await signInWithGoogle();
                      } catch (err: any) {
                        // signInWithGoogle throws on misconfigured credentials
                        // or blocked popups so the user sees the real cause.
                        setAuthError(err?.message || "Google sign-in failed. Please try again.");
                      }
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#09090b] border border-[#1d1d20] hover:bg-[#1d1d20] transition-all text-xs font-semibold text-white cursor-pointer"
                  >
                    <GoogleLogo size={12} weight="bold" className="text-[#3B82F6]" aria-hidden="true" />
                    <span>Sign In</span>
                  </button>
                )}

                {/* Inline auth error so a broken OAuth doesn't fail silently. */}
                {authError && (
                  <button
                    type="button"
                    role="alert"
                    aria-label={`Authentication error: ${authError}. Click to dismiss.`}
                    title={authError}
                    className="text-[9px] font-mono text-red-400 max-w-[160px] leading-tight truncate bg-transparent border-0 p-0 text-left cursor-pointer focus:outline-none focus:ring-1 focus:ring-red-400"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAuthError(null);
                    }}
                  >
                    ⚠️ {authError}
                  </button>
                )}

                {/* Button-in-Button Trailing Icon pattern */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onEnterStudio) onEnterStudio();
                  }}
                  className="flex items-center gap-2 pl-4 pr-1 py-1 rounded-full bg-white text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none transition-all font-medium text-xs cursor-pointer"
                >
                  <span>Enter Studio</span>
                  <div className="w-6 h-6 rounded-full bg-black/5 flex items-center justify-center">
                    <ArrowRight size={12} aria-hidden="true" />
                  </div>
                </button>
              </motion.div>
            )}

            {islandState === "notification" && (
              <motion.div
                key="notification-alert"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="flex items-center gap-4 text-xs pr-4"
              >
                <span className="text-rose-400 font-semibold">LIMIT ALERT:</span>
                <span>Workspace credits successfully refilled (+250)</span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </div>
  );
}
