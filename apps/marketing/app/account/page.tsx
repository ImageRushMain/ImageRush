"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";

// Module-level constant — single source of truth, safe against localhost leaking in prod
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
if (typeof window !== "undefined" && process.env.NODE_ENV === "production" && API_BASE.startsWith("http://")) {
  console.error("[ImageRush] NEXT_PUBLIC_API_URL uses HTTP in production — auth tokens will transmit insecurely.");
}

// Allowlist for client-side MIME validation (explicitly excludes image/svg+xml)
const ALLOWED_AVATAR_MIME = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"] as const;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB pre-compression

// Auth provider label map — safe for future providers
const AUTH_LABELS: Record<string, string> = {
  google: "Google OAuth",
  email: "Email & Password",
  github: "GitHub OAuth",
  discord: "Discord OAuth",
};
import { MarketingProvider, useMarketing } from "../../context/MarketingContext";
import { 
  CreditCard, 
  SignOut, 
  Calendar, 
  ShieldCheck, 
  CheckCircle, 
  UploadSimple, 
  Envelope, 
  PencilSimple, 
  GoogleLogo
} from "@phosphor-icons/react";
import { Button, Card } from "@imagerush/ui";
import { supabase } from "../../lib/supabase";

function AccountInner() {
  const { user, profile, credits, subscription, signOut, signInWithGoogle } = useMarketing();
  
  // Dashboard Edit States
  const [isEditingName, setIsEditingName] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [uploadedAvatar, setUploadedAvatar] = useState<string | null>(null);
  
  // Countdown Timer State
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync state with profile once loaded — uses AbortController to prevent stale setState on unmount
  useEffect(() => {
    if (!profile?.username && !profile?.avatar_url) return;
    if (profile?.username) setNewUsername(profile.username);

    let cancelled = false;
    const controller = new AbortController();

    async function resolveAvatar() {
      if (!profile?.avatar_url) return;
      if (!profile.avatar_url.startsWith("http") && !profile.avatar_url.startsWith("data:")) {
        const { data: { session } } = await supabase.auth.getSession();
        if (cancelled || !session) return;
        const r = await fetch(
          `${API_BASE}/avatars/signed?key=${encodeURIComponent(profile.avatar_url)}`,
          { headers: { Authorization: `Bearer ${session.access_token}` }, signal: controller.signal }
        );
        if (cancelled || !r.ok) return;
        const d = await r.json();
        if (!cancelled && d.success) setUploadedAvatar(d.signedUrl);
      } else {
        if (!cancelled) setUploadedAvatar(profile.avatar_url);
      }
    }

    resolveAvatar().catch((err: unknown) => {
      if (err instanceof Error && err.name !== "AbortError") {
        console.error("[account] Failed to refresh avatar URL:", err.message);
      }
    });

    return () => { cancelled = true; controller.abort(); };
  }, [profile]);

  // UTC Countdown Timer Calculation
  useEffect(() => {
    // Calculate countdown to the next midnight UTC
    const calculateTimeLeft = () => {
      const now = new Date();
      const nextMidnightUTC = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
      const difference = nextMidnightUTC.getTime() - now.getTime();

      if (difference > 0) {
        setTimeLeft({
          days: 0,
          hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
          minutes: Math.floor((difference / 1000 / 60) % 60),
          seconds: Math.floor((difference / 1000) % 60)
        });
      }
    };

    calculateTimeLeft();
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, []);

  // useCallback + ref-tracked timer prevents stale closures and unmount leaks
  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 4000);
  }, []);

  // Clear any pending toast timer on unmount
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.files?.[0];
    if (!raw) return;

    // Client-side MIME allowlist — explicitly excludes image/svg+xml and other unsafe types
    if (!ALLOWED_AVATAR_MIME.includes(raw.type as typeof ALLOWED_AVATAR_MIME[number])) {
      showToast("Invalid file type. Please upload a JPEG, PNG, GIF, or WebP image.");
      return;
    }
    if (raw.size > MAX_AVATAR_BYTES) {
      showToast("File too large. Maximum size before compression is 5 MB.");
      return;
    }

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { showToast("Sign in first"); return; }
      
      // Client-side compression: resize to 256×256 WebP, quality 0.75
      const compressed = await compressAvatar(raw);
      
      const fd = new FormData();
      fd.append("file", compressed, "avatar.webp");
      const res = await fetch(`${API_BASE}/avatars/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: fd,
      });
      let data: { success: boolean; signedUrl?: string; error?: string };
      try {
        data = await res.json();
      } catch {
        throw new Error("Server returned an invalid response");
      }
      if (!res.ok || !data.success) throw new Error(data.error || "Upload failed");
      setUploadedAvatar(data.signedUrl!);
      showToast("Profile picture updated!");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error occurred";
      showToast("Upload failed: " + (msg.length < 200 ? msg : "Server error"));
    }
  };

  const handleSaveUsername = async () => {
    if (!user || !newUsername.trim()) return;

    try {
      const { error } = await supabase
        .from("users_public")
        .update({ username: newUsername })
        .eq("id", user.id);

      if (error) throw error;
      setIsEditingName(false);
      showToast("Username updated successfully!");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error occurred";
      showToast("Failed to save: " + msg);
    }
  };