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

                {user ? (
                  <div className="p-5 rounded-2xl bg-[#09090b] border border-[#1d1d20] flex flex-col gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/20 flex items-center justify-center text-[#3B82F6]">
                        <ShieldCheck size={20} aria-hidden="true" />
                      </div>
                      <div className="flex flex-col text-xs leading-normal">
                        <span className="text-zinc-400">Identity successfully verified:</span>
                        <strong className="text-white font-mono">{user.email}</strong>
                      </div>
                    </div>
                    
                    <div className="flex justify-between items-center border-t border-[#1d1d20] pt-3 text-[10px]">
                      <button onClick={signOut} className="text-red-400 hover:text-red-300 transition-colors font-mono">
                        Disconnect Session
                      </button>
                      <span className="text-emerald-400 flex items-center gap-1">
                        ● Authorized
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    {/* Left side: Google OAuth */}
                    <div className="flex flex-col gap-4 h-full justify-center">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Fast track setup</span>
                      <button
                        onClick={async () => {
                          setError("");
                          try {
                            // Record where to return after the OAuth round-trip
                            // so /auth/callback can send the user back here.
                            if (typeof window !== "undefined") {
                              sessionStorage.setItem("imagerush_auth_return_to", window.location.pathname + window.location.search);
                            }
                            await signInWithGoogle(true);
                          } catch (err: any) {
                            // Throws on misconfigured credentials / blocked popup.
                            setError(err?.message || "Google sign-in failed. Please try again.");
                          }
                        }}
                        className="flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-[#09090b] border border-[#1d1d20] hover:bg-[#1d1d20] hover:border-zinc-700 transition-all text-xs font-semibold text-white"
                      >
                        <GoogleLogo size={16} weight="bold" className="text-[#3B82F6]" aria-hidden="true" />
                        <span>Sign In with Google</span>
                      </button>
                    </div>

                    {/* Right side: Email/Password */}
                    <form onSubmit={handleEmailAuthSubmit} className="flex flex-col gap-3 border-l border-[#1d1d20] pl-6">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                        {isSignUp ? "Register with Email" : "Sign In with Email"}
                      </span>
                      
                      <div className="flex flex-col gap-1">
                        <label htmlFor="onboarding-email-input" className="sr-only">Email Address</label>
                        <input
                          id="onboarding-email-input"
                          type="email"
                          placeholder="name@company.com"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-xs bg-[#09090b] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <label htmlFor="onboarding-password-input" className="sr-only">Password</label>
                        <input
                          id="onboarding-password-input"
                          type="password"
                          placeholder="Password (min 6 chars)"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-xs bg-[#09090b] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full py-2.5 rounded-xl bg-zinc-800 text-xs font-semibold hover:bg-zinc-700 transition-all disabled:opacity-50 text-white flex items-center justify-center gap-2"
                      >
                        {authLoading ? "Verifying..." : isSignUp ? "Create Account" : "Access Account"}
                      </button>

                      <div className="text-center mt-1">
                        <button
                          type="button"
                          onClick={() => setIsSignUp(!isSignUp)}
                          className="text-[10px] font-mono text-[#3B82F6] hover:underline"
                        >
                          {isSignUp ? "Already have account? Sign In" : "Need workspace account? Register"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}

                {error && (
                  <span role="alert" className="text-xs text-red-400 flex items-center gap-1.5 mt-1 font-mono">
                    <Warning size={14} aria-hidden="true" /> {error}
                  </span>
                )}

                <div className="flex justify-between items-center pt-4 border-t border-[#1d1d20] mt-2">
                  <div />
                  <Button 
                    variant="primary" 
                    onClick={handleNextStep}
                    disabled={!user}
                    className={`gap-2 rounded-xl text-white py-2.5 px-4 font-semibold text-xs ${!user ? "bg-zinc-800 opacity-40 cursor-not-allowed" : "bg-[#3B82F6] hover:bg-[#2563eb]"}`}
                  >
                    <span>Authenticate Tenant</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Step 2: Keyboard shortcuts orientation */}
            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="flex flex-col gap-6"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#3B82F6] font-bold">Step 2 of 3: Shortcut Configuration</span>
                  <h2 id="onboarding-title-2" className="text-3xl font-black tracking-tight text-white mt-1 font-display">Learn editor shortcuts</h2>
                  <p className="text-xs text-zinc-400 mt-1">Configure layout telemetry bounds using high speed key command modifiers.</p>
                </div>

                <div className="flex justify-center bg-[#09090b] border border-[#1d1d20] rounded-2xl p-4">
                  <KeyboardShortcuts />
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-[#1d1d20]">
                  <Button 
                    variant="ghost" 
                    onClick={() => {
                      if (!user) {
                        setStep(1);
                      }
                    }} 
                    className={`text-zinc-500 hover:text-white text-xs ${user ? "invisible" : ""}`}
                  >
                    Back
                  </Button>
                  <Button variant="primary" onClick={handleNextStep} className="gap-2 rounded-xl bg-[#3B82F6] hover:bg-[#2563eb] text-white py-2.5 px-4 font-semibold text-xs">
                    <span>Acknowledge</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Category Selection */}
            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="flex flex-col gap-6"
              >
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#3B82F6] font-bold">Step 3 of 3: Template Category</span>
                  <h2 id="onboarding-title-3" className="text-3xl font-black tracking-tight text-white mt-1 font-display">Select default category</h2>
                  <p className="text-xs text-zinc-400 mt-1">Specify your target format to prepare the WebGL compositor.</p>
                </div>

                <div className="grid grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1" role="radiogroup" aria-label="Target Categories">
                  {ONBOARDING_CATEGORIES.map((cat) => (
                    <div
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedCategory(cat.id);
                        }
                      }}
                      tabIndex={0}
                      role="radio"
                      aria-checked={selectedCategory === cat.id}
                      className={`border p-3.5 rounded-2xl cursor-pointer transition-all flex flex-col justify-between focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
                        selectedCategory === cat.id
                          ? "border-[#3B82F6] bg-[#09090b] shadow-[0_0_12px_rgba(59,130,246,0.25)]"
                          : "border-[#1d1d20] bg-[#111113] hover:border-zinc-700"
                      }`}
                    >
                      <span className="text-xs font-bold text-white block">{cat.id}</span>
                      <span className="text-[9px] font-mono text-zinc-500 mt-1 block">
                        {cat.width} x {cat.height} ({cat.aspect})
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-[#1d1d20] mt-2">
                  <Button variant="ghost" onClick={() => setStep(2)} className="text-zinc-500 hover:text-white text-xs">Back</Button>
                  <Button variant="primary" onClick={handleComplete} className="gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-[#3B82F6] hover:from-blue-500 hover:to-sky-500 text-white py-2.5 px-4 font-semibold text-xs shadow-neon">
                    <span>Launch Editor Canvas</span>
                    <CheckCircle size={14} aria-hidden="true" />
                  </Button>
                </div>
              </motion.div>
            )}

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
