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

  if (!user) {
    return (
      <div className="w-full min-h-[100dvh] bg-[#09090b] text-[#f5f5f5] flex flex-col items-center justify-center p-6 text-center">
        <Card hoverGlow className="max-w-md p-8 bg-[#111113] border-[#1d1d20] rounded-[2.5rem] flex flex-col items-center gap-6">
          <div className="w-14 h-14 rounded-full bg-zinc-900 border border-[#1d1d20] flex items-center justify-center text-xl text-zinc-500">
            <span role="img" aria-label="User avatar placeholder">👤</span>
          </div>
          <div>
            <h1 className="text-2xl font-black font-display tracking-tight text-white">Access Dashboard</h1>
            <p className="text-xs text-zinc-400 mt-2 max-w-xs">
              Please sign in using your verified tenant credentials to review profiles, credit allocations, and subscription statuses.
            </p>
          </div>
          <div className="w-full flex flex-col gap-3">
            <Button
              variant="primary"
              onClick={() => signInWithGoogle()}
              className="w-full gap-2.5 justify-center py-3 rounded-xl font-bold text-xs text-white"
            >
              <GoogleLogo size={14} weight="bold" aria-hidden="true" />
              <span>Continue with Google</span>
            </Button>
            <a href="/" className="text-xs text-zinc-500 hover:text-zinc-400 font-mono">
              Return to Homepage
            </a>
          </div>
        </Card>
      </div>
    );
  }

  // Determine auth provider details
  const authProvider: string = user.app_metadata?.provider || user.identities?.[0]?.provider || "email";
  const authLabel = AUTH_LABELS[authProvider] ?? `${authProvider} Auth`;
  
  // Subscription parameters
  const isPro = subscription?.status === "active" || profile?.role === "admin";
  const planName = isPro ? "Professional Plan" : "Starter Plan";
  const isAdmin = profile?.role === "admin";

  // Credits allocation — guard against NaN from null/undefined Supabase values
  const currentCredits = Number(credits?.balance ?? 50);
  const rawMax = Number(credits?.allocated ?? 50);
  const maxCredits = isNaN(rawMax) || rawMax === 0 ? 50 : rawMax;

  // Format Join Date
  const joinDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown Date";

  return (
    <div className="w-full min-h-[100dvh] bg-[#09090b] text-[#f5f5f5] pb-24 pt-32 px-6 md:px-12 relative overflow-hidden">
      
      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-xl bg-cyan-900 border border-cyan-400 text-cyan-100 text-xs font-mono shadow-neon z-[100] animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Background radial effects */}
      <div className="absolute top-0 left-1/4 w-[500px] h-[500px] rounded-full bg-cyan-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full bg-indigo-500/5 blur-[100px] pointer-events-none" />

      <main className="max-w-4xl mx-auto flex flex-col gap-10 relative z-10">
        
        {/* Title Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-[#1d1d20]">
          <div>
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#3B82F6]">Workspace Identity</span>
            <h1 className="text-4xl font-black tracking-tight mt-1 font-display text-white">Profile Panel.</h1>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (
              <a href="/admin">
                <Button 
                  variant="primary" 
                  className="rounded-xl text-xs font-semibold py-2 px-4 border border-cyan-400 bg-cyan-950/20 hover:bg-cyan-500/30 text-cyan-400 shadow-neon"
                >
                  <ShieldCheck size={14} className="mr-1.5 inline" aria-hidden="true" />
                  <span>Go to Admin Panel</span>
                </Button>
              </a>
            )}
            <button
              onClick={signOut}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111113] border border-[#1d1d20] hover:border-red-500/30 hover:text-red-400 transition-all text-xs font-semibold text-zinc-400 cursor-pointer"
            >
              <SignOut size={14} aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </header>

        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* Column 1: Profile card with picture and username */}
          <Card hoverGlow className="p-8 bg-[#111113] border-[#1d1d20] rounded-[2.5rem] flex flex-col items-center gap-6 md:col-span-1">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest self-start">Avatar Photo</span>
            
            {/* Profile Pic Uploadable Frame */}
            <div className="group relative w-32 h-32 rounded-full border-2 border-[#1d1d20] bg-zinc-900/60 overflow-hidden flex items-center justify-center shadow-lg">
              {uploadedAvatar ? (
                <img
                  src={uploadedAvatar}
                  alt="User Profile"
                  className="w-full h-full object-cover"
                  onError={() => setUploadedAvatar(null)}
                />
              ) : (
                <span className="text-4xl text-zinc-500 font-bold uppercase">
                  {user.email?.charAt(0)}
                </span>
              )}
              {/* Overlay edit state */}
              <label 
                htmlFor="avatar-upload"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-1.5 transition-all text-white text-[10px] font-mono font-bold cursor-pointer"
              >
                <UploadSimple size={18} aria-hidden="true" />
                <span>Upload New</span>
              </label>
              <input
                id="avatar-upload"
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="sr-only"
                aria-label="Upload profile picture"
              />
            </div>

            {/* Username edits */}
            <div className="w-full flex flex-col items-center gap-2 border-t border-[#1d1d20] pt-6">
              {isEditingName ? (
                <div className="flex items-center gap-2 w-full">
                  <label htmlFor="account-username-input" className="sr-only">Edit Username</label>
                  <input
                    id="account-username-input"
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-[#09090b] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-500"
                    placeholder="Enter username"
                  />
                  <button
                    onClick={handleSaveUsername}
                    className="px-2.5 py-1.5 rounded-lg bg-[#3B82F6] hover:bg-[#2563eb] text-white text-xs font-semibold"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 justify-center">
                  <span className="text-lg font-bold text-white tracking-tight font-display">
                    {profile?.username || "Guest Operator"}
                  </span>
                  <button
                    onClick={() => setIsEditingName(true)}
                    className="text-zinc-500 hover:text-white transition-colors"
                    title="Edit Username"
                  >
                    <PencilSimple size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              <span className="text-[10px] font-mono text-zinc-500 lowercase select-all">
                {user.email}
              </span>
            </div>
          </Card>

          {/* Column 2: Profile settings stats panel */}
          <div className="md:col-span-2 flex flex-col gap-6">
            
            {/* Account Details Box */}
            <Card hoverGlow className="p-8 bg-[#111113] border-[#1d1d20] rounded-[2.5rem] flex flex-col gap-6">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Identity Specifications</span>
              
              <div className="grid grid-cols-2 gap-6 text-xs font-mono">
                
                {/* Auth Type */}
                <div className="flex flex-col gap-1 border-l border-[#1d1d20] pl-4">
                  <span className="text-zinc-500 uppercase text-[9px] tracking-wider">Credential Method</span>
                  <span className="text-zinc-200 flex items-center gap-1.5 mt-1 font-semibold">
                    {authProvider === "google" ? <GoogleLogo size={14} className="text-[#3B82F6]" aria-hidden="true" /> : <Envelope size={14} aria-hidden="true" />}
                    <span>{authLabel}</span>
                  </span>
                </div>

                {/* Join Date */}
                <div className="flex flex-col gap-1 border-l border-[#1d1d20] pl-4">
                  <span className="text-zinc-500 uppercase text-[9px] tracking-wider">Registration Date</span>
                  <span className="text-zinc-200 mt-1 font-semibold flex items-center gap-1.5">
                    <Calendar size={14} aria-hidden="true" />
                    <span>{joinDate}</span>
                  </span>
                </div>


                {/* Tier / Role */}
                <div className="flex flex-col gap-1 border-l border-[#1d1d20] pl-4">
                  <span className="text-zinc-500 uppercase text-[9px] tracking-wider">Subscription Tier</span>
                  <span className="text-zinc-200 mt-1 font-semibold flex items-center gap-1.5">
                    <CheckCircle size={14} className="text-[#3B82F6]" aria-hidden="true" />
                    <span>{planName}</span>
                  </span>
                </div>

              </div>
            </Card>

            {/* Credits & Refill Timer Panel */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Credit Tracker */}
              <Card hoverGlow className="p-6 bg-[#111113] border-[#1d1d20] rounded-[2rem] flex flex-col justify-between min-h-[160px]">
                <div className="flex justify-between items-start">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Available Credits</span>
                  <CreditCard size={16} className="text-[#3B82F6]" aria-hidden="true" />
                </div>
                
                <div className="my-3 flex flex-col gap-1">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-black text-white font-display">
                      {currentCredits}
                    </span>
                    <span className="text-xs text-zinc-500 font-mono">
                      / {maxCredits}
                    </span>
                  </div>
                  {/* Progress bar */}
                  <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden mt-1.5">
                    <div 
                      className="h-full bg-[#3B82F6]"
                      style={{ width: `${Math.min(100, (currentCredits / maxCredits) * 100)}%` }}
                    />
                  </div>
                </div>

                <span className="text-[9px] font-mono text-zinc-500">
                  Refreshed on a monthly cycle.
                </span>
              </Card>

              {/* Countdown Clock */}
              <Card hoverGlow className="p-6 bg-[#111113] border-[#1d1d20] rounded-[2rem] flex flex-col justify-between min-h-[160px]">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">Refill Countdown (UTC)</span>
                
                <div className="my-3 text-center">
                  <span className="text-2xl font-black text-[#3B82F6] font-mono">
                    Reset in: {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
                  </span>
                </div>

                <span className="text-[9px] font-mono text-zinc-500">
                  Credits are automatically refilled daily at midnight UTC.
                </span>
              </Card>

            </div>

          </div>

        </div>

      </main>
    </div>
  );
}

export default function AccountPage() {
  return (
    <MarketingProvider>
      <AccountInner />
    </MarketingProvider>
  );
}

// Compression utility — center-crops to 256×256 WebP with proper resource cleanup
async function compressAvatar(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl); // free memory immediately after decode
      // Guard against zero-dimension images (corrupted files, unsupported codecs)
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error("Image has no valid dimensions — it may be corrupted or an unsupported format."));
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D context not available. Try a different browser."));
        return;
      }
      // Use naturalWidth/naturalHeight (actual pixels, not CSS-rendered dimensions)
      const size = Math.min(img.naturalWidth, img.naturalHeight);
      const sx = (img.naturalWidth - size) / 2;
      const sy = (img.naturalHeight - size) / 2;
      try {
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 256, 256);
      } catch (drawErr) {
        reject(drawErr);
        return;
      }
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error("WebP encoding unsupported in this browser")),
        "image/webp",
        0.75
      );
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(err instanceof Error ? err : new Error("Image failed to load"));
    };
    img.src = objectUrl;
  });
}
