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