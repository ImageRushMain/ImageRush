"use client";

import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@imagerush/ui";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { ArrowRight, CheckCircle, Warning, GoogleLogo, ShieldCheck } from "@phosphor-icons/react";
import { KeyboardFocusManager } from "../../lib/accessibility/KeyboardFocusManager";
import { useMarketing } from "../../context/MarketingContext";
import { supabase } from "../../lib/supabase";

export interface OnboardingData {
  slug: string;
  templateId: string;
  category?: string;
  width?: number;
  height?: number;
  isBlank?: boolean;
}

interface OnboardingModalProps {
  isOpen: boolean;
  onLaunch: (data: OnboardingData) => void;
  onClose?: () => void;
}

const ONBOARDING_CATEGORIES = [
  { id: "YouTube Thumbnail", width: 1280, height: 720, aspect: "16:9" },
  { id: "YouTube Banner", width: 2560, height: 1440, aspect: "16:9" },
  { id: "Discord Profile Banner", width: 600, height: 240, aspect: "5:2" },
  { id: "Discord Server Banner", width: 960, height: 540, aspect: "16:9" },
  { id: "Discord PFP", width: 1024, height: 1024, aspect: "1:1" },
  { id: "Twitter Header", width: 1500, height: 500, aspect: "3:1" },
  { id: "Twitch Overlay", width: 1920, height: 1080, aspect: "16:9" },
  { id: "TikTok Background", width: 1080, height: 1920, aspect: "9:16" },
  { id: "Instagram Post", width: 1080, height: 1080, aspect: "1:1" },
  { id: "Instagram Story", width: 1080, height: 1920, aspect: "9:16" }
];

export function OnboardingModal({ isOpen, onLaunch, onClose }: OnboardingModalProps) {
  const { user, profile, signInWithGoogle, signOut } = useMarketing();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  
  // Auth Form State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // Category selection state
  const [selectedCategory, setSelectedCategory] = useState("YouTube Thumbnail");

  const springTransition = { type: "spring", stiffness: 150, damping: 20 };
  const containerRef = useRef<HTMLDivElement>(null);
  const lastActiveElementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      lastActiveElementRef.current = document.activeElement as HTMLElement;
      setError("");

      if (user) {
        setStep(2);
      } else {
        setStep(1);
      }
    } else {
      if (lastActiveElementRef.current) {
        lastActiveElementRef.current.focus();
        lastActiveElementRef.current = null;
      }
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (!isOpen || !containerRef.current) return;

    const focusManager = new KeyboardFocusManager(containerRef.current);
    focusManager.setInitialFocus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        focusManager.handleTabKey(e);
      }
      if (e.key === "Escape") {
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose, step]);

  const handleNextStep = () => {
    setError("");

    if (step === 1) {
      if (user) {
        setStep(2);
      } else {
        setError("Please sign in or register to secure your workspace before continuing.");
      }
    } 
    else if (step === 2) {
      setStep(3);
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setAuthLoading(true);

    try {
      if (isSignUp) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        
        // Inform user about email check if confirmation is required
        if (data?.user && data.session === null) {
          setError("Confirmation link sent! Please check your email inbox to activate.");
          setAuthLoading(false);
          return;
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
      }

      setError("");
      setStep(2); // Advance to shortcuts
    } catch (err: any) {
      setError(err.message || "Authentication failed. Check inputs.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleComplete = () => {
    const config = ONBOARDING_CATEGORIES.find(c => c.id === selectedCategory) || { width: 1920, height: 1080 };
    onLaunch({
      slug: profile?.subdomain_slug || "workspace",
      templateId: "",
      category: selectedCategory,
      width: config.width,
      height: config.height,
      isBlank: true
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 w-full h-full flex items-center justify-center z-50 p-4">
          {/* Frosted Glass overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
            aria-hidden="true"
          />

          <motion.div
            ref={containerRef}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={springTransition}
            tabIndex={-1}
            className="relative bg-[#111113] border border-[#1d1d20] rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl p-8 z-10 text-[#f5f5f5]"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`onboarding-title-${step}`}
          >
            {/* Step 1: Auth step (Google OAuth or Email-Password) */}
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="flex flex-col gap-5"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#3B82F6] font-bold">Step 1 of 3: Tenant Security</span>
                  <h2 id="onboarding-title-1" className="text-3xl font-black tracking-tight text-white mt-1 font-display">Secure your workspace</h2>
                  <p className="text-xs text-zinc-400 mt-1">Sign in using OAuth or create a custom email account to secure your workspace.</p>
                </div>
