"use client";

import React, { useState, useEffect, useRef } from "react";
import { MarketingProvider, useMarketing } from "../../context/MarketingContext";
import { supabase } from "../../lib/supabase";
import {
  Lock,
  Trash,
  Plus,
  TextT,
  FolderSimple,
  Palette,
  User,
  Warning,
  Gear,
  UploadSimple,
  PencilSimple
} from "@phosphor-icons/react";
import { Button, Input } from "@imagerush/ui";

function AdminInner() {
  const { user, authLoading } = useMarketing();
  const [activeTab, setActiveTab] = useState<"fonts" | "presets" | "templates">("templates");
  const [isAdmin, setIsAdmin] = useState(false);
  const [roleChecking, setRoleChecking] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // States for lists
  const [fonts, setFonts] = useState<any[]>([]);
  const [presets, setPresets] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);

  // File upload indicator states
  const [uploadingFont, setUploadingFont] = useState(false);

  // Form states
  const [fontForm, setFontForm] = useState({
    name: "",
    family: "",
    url: "",
    weight: "400",
    style: "normal",
    source: "google" as "google" | "custom"
  });

  // id of the preset currently being edited; null = create mode
  const [editingPresetId, setEditingPresetId] = useState<string | null>(null);

  const [presetForm, setPresetForm] = useState({
    name: "",
    fontFamily: "Inter",
    fontSize: 32,
    fontWeight: "normal",
    fontStyle: "normal",
    fillColor: "#ffffff",
    align: "center",
    effectsJson: "{}"
  });

  const [templateForm, setTemplateForm] = useState({
    title: "",
    description: "",
    category: "YouTube Thumbnail",
    aspectRatio: "16:9",
    width: 1280,
    height: 720,
    // Stored in the DB column `visibility_tier` (enum: 'all' | 'premium').
    // The old code wrote `is_premium`, which is not a real column, so every
    // insert failed silently. visibilityTier mirrors the enum exactly.
    visibilityTier: "all" as "all" | "premium",
    settingsJson: '{"roughness":0.1,"metalness":0.5,"opacity":0.8,"ior":1.2}'
  });

  const fontFileInputRef = useRef<HTMLInputElement>(null);

  // Check admin role
  useEffect(() => {
    async function checkRole() {
      if (!user) {
        setIsAdmin(false);
        setRoleChecking(false);
        return;
      }
      try {
        const { data, error } = await supabase
          .from("users_public")
          .select("role")
          .eq("id", user.id)
          .single();

        if (error) throw error;
        if (data && (data.role === "admin" || data.role === "super_admin")) {
          setIsAdmin(true);
        } else {
          setIsAdmin(false);
        }
      } catch (err) {
        console.error("Error checking role", err);
        setIsAdmin(false);
      } finally {
        setRoleChecking(false);
      }
    }
    if (!authLoading) {
      checkRole();
    }
  }, [user, authLoading]);

  // Fetch data
  useEffect(() => {
    if (!isAdmin) return;

    if (activeTab === "fonts") {
      fetchFonts();
    } else if (activeTab === "presets") {
      fetchPresets();
    } else if (activeTab === "templates") {
      fetchTemplates();
    }
  }, [isAdmin, activeTab]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchFonts = async () => {
    const { data } = await supabase
      .from("fonts")
      .select("*")
      .is("tenant_id", null);
    if (data) setFonts(data);
  };

  const fetchPresets = async () => {
    const { data } = await supabase
      .from("text_presets")
      .select("*")
      .is("tenant_id", null);
    if (data) setPresets(data);
  };

  const fetchTemplates = async () => {
    const { data } = await supabase
      .from("templates")
      .select("*");
    if (data) setTemplates(data);
  };

  // Upload custom font file.
  //
  // Single font pipeline: upload goes through the Hono `/fonts/upload` endpoint,
  // which stores the file in Cloudflare R2 AND inserts the `fonts` DB row
  // server-side (admin-gated via JWT). The previous code uploaded to Supabase
  // Storage and left a parallel, unused `/fonts/upload` (R2) path — two
  // divergent pipelines. We now use only the R2-backed worker.
  const handleFontFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate client-side first so the admin gets instant feedback.
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!["ttf", "woff", "woff2", "otf"].includes(ext || "")) {
      alert("Invalid font format. Please upload .ttf, .woff, .woff2, or .otf files.");
      return;
    }

    try {
      setUploadingFont(true);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        alert("Your session has expired. Please sign in again.");
        return;
      }

      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(`${apiBase}/fonts/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const resData = await res.json() as any;

      if (!res.ok || !resData.success) {
        throw new Error(resData.error || "Font upload was rejected by the server.");
      }

      // The worker returns a relative URL (served by the same API origin) so the
      // font is resolvable from the browser regardless of R2 public config.
      const returnedUrl = resData.url as string;
      const fontUrl = returnedUrl.startsWith("http") || returnedUrl.startsWith("/")
        ? (returnedUrl.startsWith("/") ? `${apiBase.replace("/api/v1", "")}${returnedUrl}` : returnedUrl)
        : `${apiBase}/${returnedUrl}`;

      const baseName = file.name.replace(/\.[^/.]+$/, "");
      setFontForm(prev => ({
        ...prev,
        url: fontUrl,
        name: baseName,
        family: baseName.replace(/\s+/g, ""),
        source: "custom"
      }));
      showToast("Custom font uploaded to R2 storage successfully!");
      // The worker already inserted the DB row; refresh the list.
      fetchFonts();
    } catch (err: any) {
      alert("Font upload failed: " + (err?.message || ""));
    } finally {
      setUploadingFont(false);
    }
  };

  // Add Font (Google Fonts URL path only).
  // For custom uploads, the Hono `/fonts/upload` endpoint already inserts the
  // DB row server-side, so we skip the manual insert when source === "custom".
  // For Google Fonts (a URL the admin pastes), there is no file to upload, so
  // we register the row directly here.
  const handleAddFont = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fontForm.name || !fontForm.family || !fontForm.url) return;

    // Custom uploads are already persisted by the worker; just clear the form.
    if (fontForm.source === "custom") {
      setFontForm({ name: "", family: "", url: "", weight: "400", style: "normal", source: "google" });
      showToast("Custom font registered via R2 upload.");
      return;
    }

    try {
      const { error } = await supabase.from("fonts").insert({
        tenant_id: null,
        name: fontForm.name,
        family: fontForm.family,
        url: fontForm.url,
        weight: fontForm.weight,
        style: fontForm.style,
        source: fontForm.source,
        is_active: true
      });
      if (error) throw error;
      setFontForm({ name: "", family: "", url: "", weight: "400", style: "normal", source: "google" });
      fetchFonts();
      showToast("Global font registered successfully!");
    } catch (err) {
      alert("Failed to add global font");
    }
  };

  // Delete Font
  const handleDeleteFont = async (id: string) => {
    if (!confirm("Are you sure you want to delete this font?")) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
      const res = await fetch(`${apiBase}/fonts/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const resData = await res.json() as any;
      if (res.ok && resData.success) {
        fetchFonts();
        showToast("Font deleted.");
      } else {
        alert("Failed to delete font: " + (resData.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Create OR Update Preset. When editingPresetId is set we UPDATE the existing
  // row; otherwise we INSERT. Previously only create + delete existed (PRD
  // requires Create/Edit/Delete), so this closes the missing edit path.
  const handleAddPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetForm.name) return;

    try {
      let effects = {};
      try {
        effects = JSON.parse(presetForm.effectsJson);
      } catch (err) {
        alert("Invalid effects JSON format");
        return;
      }

      const payload = {
        name: presetForm.name,
        font_family: presetForm.fontFamily,
        font_size: Number(presetForm.fontSize),
        font_weight: presetForm.fontWeight,
        font_style: presetForm.fontStyle,
        fill_color: presetForm.fillColor,
        align: presetForm.align,
        effects_json: { ...effects, visibility_tier: "all" },
        visibility_tier: "all"
      };

      let error;
      if (editingPresetId) {
        // Update the existing preset (RLS allows update on tenant-owned rows).
        ({ error } = await supabase
          .from("text_presets")
          .update(payload)
          .eq("id", editingPresetId));
      } else {
        ({ error } = await supabase.from("text_presets").insert({
          tenant_id: null,
          ...payload
        }));
      }
      if (error) throw error;

      resetPresetForm();
      fetchPresets();
      showToast(editingPresetId ? "Text preset updated successfully!" : "Text preset created successfully!");
    } catch (err: any) {
      alert("Failed to save text preset: " + (err?.message || ""));
    }
  };

  const resetPresetForm = () => {
    setEditingPresetId(null);
    setPresetForm({
      name: "",
      fontFamily: "Inter",
      fontSize: 32,
      fontWeight: "normal",
      fontStyle: "normal",
      fillColor: "#ffffff",
      align: "center",
      effectsJson: "{}"
    });
  };

  // Populate the form with an existing preset so the admin can edit it.
  // effects_json also stores shader/effect/animation config; surface it raw
  // (minus the injected visibility_tier marker) so it round-trips cleanly.
  const handleEditPreset = (preset: any) => {
    setEditingPresetId(preset.id);
    const rawEffects = preset.effects_json && typeof preset.effects_json === "object" ? preset.effects_json : {};
    const { visibility_tier: _omit, ...editableEffects } = rawEffects as any;
    setPresetForm({
      name: preset.name || "",
      fontFamily: preset.font_family || "Inter",
      fontSize: preset.font_size ?? 32,
      fontWeight: preset.font_weight || "normal",
      fontStyle: preset.font_style || "normal",
      fillColor: preset.fill_color || "#ffffff",
      align: preset.align || "center",
      effectsJson: JSON.stringify(editableEffects, null, 2)
    });
    // Scroll the form into view so the admin sees the populated fields.
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Delete Preset
  const handleDeletePreset = async (id: string) => {
    if (!confirm("Are you sure you want to delete this preset?")) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
      const res = await fetch(`${apiBase}/presets/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const resData = await res.json() as any;
      if (res.ok && resData.success) {
        fetchPresets();
        showToast("Text preset deleted.");
      } else {
        alert("Failed to delete preset: " + (resData.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Add Template
  const handleAddTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateForm.title || !templateForm.category) return;

    try {
      let settings = {};
      try {
        settings = JSON.parse(templateForm.settingsJson);
      } catch (err) {
        alert("Invalid settings JSON format");
        return;
      }

      const { error } = await supabase.from("templates").insert({
        title: templateForm.title,
        description: templateForm.description,
        category: templateForm.category,
        aspect_ratio: templateForm.aspectRatio,
        width: Number(templateForm.width),
        height: Number(templateForm.height),
        // visibility_tier is the real enum column. is_premium never existed.
        visibility_tier: templateForm.visibilityTier,
        is_public: true,
        settings: settings
      });

      if (error) throw error;

      setTemplateForm({
        title: "",
        description: "",
        category: "YouTube Thumbnail",
        aspectRatio: "16:9",
        width: 1280,
        height: 720,
        visibilityTier: "all",
        settingsJson: '{"roughness":0.1,"metalness":0.5,"opacity":0.8,"ior":1.2}'
      });
      fetchTemplates();
      showToast("Bento template registered successfully!");
    } catch (err: any) {
      alert("Failed to create template: " + err.message);
    }
  };

  // Delete Template
  const handleDeleteTemplate = async (id: string) => {
    if (!confirm("Are you sure you want to delete this template?")) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
      const res = await fetch(`${apiBase}/templates/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      const resData = await res.json() as any;
      if (res.ok && resData.success) {
        fetchTemplates();
        showToast("Template deleted.");
      } else {
        alert("Failed to delete template: " + (resData.error || "Unknown error"));
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Toggle Showcase status
  const handleToggleShowcase = async (id: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    const { error } = await supabase
      .from("templates")
      .update({ showcase_on_landing: nextStatus })
      .eq("id", id);
      
    if (!error) {
      fetchTemplates();
      showToast(nextStatus ? "Showcase enabled" : "Showcase disabled");
    } else {
      alert("Failed to update showcase status: " + error.message);
    }
  };

  if (authLoading || roleChecking) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-zinc-950 text-white gap-4">
        <div className="w-12 h-12 border-4 border-t-[#3B82F6] border-zinc-800 rounded-full animate-spin" />
        <span className="font-mono text-xs uppercase tracking-widest text-zinc-400">Verifying Admin Credentials...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-zinc-950 text-white p-6">
        <div className="max-w-md w-full bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 text-center flex flex-col items-center gap-6">
          <div className="w-16 h-16 rounded-full bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400">
            <Lock size={28} />
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Authentication Required</h2>
          <p className="text-sm text-zinc-400">
            Please return to the home page or open onboarding to authenticate with your Google admin account.
          </p>
          <Button variant="secondary" onClick={() => window.location.href = "/"}>
            Return Home
          </Button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-zinc-950 text-white p-6">
        <div className="max-w-md w-full bg-[#111113] border border-[#1d1d20] rounded-[2rem] p-8 text-center flex flex-col items-center gap-6">
          <div className="w-16 h-16 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500">
            <Warning size={28} />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white font-display">Access Denied</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Your authenticated user account does not possess admin or super_admin privileges.
          </p>
          <div className="text-[10px] text-zinc-500 font-mono select-all">
            Authorized UID: {user.id}
          </div>
          <Button variant="secondary" onClick={() => window.location.href = "/marketplace"}>
            Return to Marketplace
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-[100dvh] bg-[#09090b] text-[#f5f5f5] pb-24 pt-32 px-6 md:px-12 relative">
      
      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-xl bg-cyan-900 border border-cyan-400 text-cyan-100 text-xs font-mono shadow-neon z-[100] animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Header */}
      <header className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12 border-b border-[#1d1d20] pb-6">
        <div>
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#3B82F6] flex items-center gap-2 font-bold">
            <Gear size={14} className="animate-spin text-[#3B82F6]" /> System Control Dashboard
          </span>
          <h1 className="text-4xl md:text-5xl font-black tracking-tight mt-1 font-display text-white">
            ImageRush Admin Panel
          </h1>
        </div>
        <div className="flex items-center gap-3 bg-[#111113] border border-[#1d1d20] rounded-full py-1.5 px-4 text-xs font-mono text-zinc-400">
          <User size={14} />
          <span>{user.email} (Administrator)</span>
        </div>
      </header>

      {/* Tabs Selector */}
      <div className="max-w-6xl mx-auto mb-10 flex border-b border-[#1d1d20] gap-6">
        <button
          onClick={() => setActiveTab("templates")}
          className={`pb-4 px-2 text-sm font-semibold transition-all relative ${
            activeTab === "templates" ? "text-[#3B82F6]" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <span>Templates Directory</span>
          {activeTab === "templates" && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#3B82F6]" />
          )}
        </button>
        <button
          onClick={() => setActiveTab("fonts")}
          className={`pb-4 px-2 text-sm font-semibold transition-all relative ${
            activeTab === "fonts" ? "text-[#3B82F6]" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <span>Global Fonts</span>
          {activeTab === "fonts" && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#3B82F6]" />
          )}
        </button>
        <button
          onClick={() => setActiveTab("presets")}
          className={`pb-4 px-2 text-sm font-semibold transition-all relative ${
            activeTab === "presets" ? "text-[#3B82F6]" : "text-zinc-500 hover:text-zinc-300"
          }`}
        >
          <span>Text Presets</span>
          {activeTab === "presets" && (
            <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#3B82F6]" />
          )}
        </button>
      </div>

      {/* Content body */}
      <main className="max-w-6xl mx-auto">
        
        {/* Templates directory view */}
        {activeTab === "templates" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Create Template Form */}
            <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl p-6 h-fit flex flex-col gap-4">
              <h3 className="text-base font-bold tracking-tight flex items-center gap-2 text-[#3B82F6]">
                <Plus size={16} /> Register New Template
              </h3>
              <form onSubmit={handleAddTemplate} className="flex flex-col gap-4 text-xs">
                
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Template Title</label>
                  <Input
                    placeholder="Vaporwave Grid Shift"
                    required
                    value={templateForm.title}
                    onChange={(e) => setTemplateForm({ ...templateForm, title: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                  />
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Description</label>
                  <textarea
                    placeholder="Describe rendering characteristics..."
                    value={templateForm.description}
                    onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })}
                    className="w-full bg-zinc-950 border border-[#1d1d20] rounded-xl p-2.5 text-zinc-200 mt-1 focus:border-[#3B82F6] focus:outline-none placeholder-zinc-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Category</label>
                    <select
                      value={templateForm.category}
                      onChange={(e) => {
                        const cat = e.target.value;
                        const configs: Record<string, { w: number, h: number, aspect: string }> = {
                          "YouTube Thumbnail": { w: 1280, h: 720, aspect: "16:9" },
                          "YouTube Banner": { w: 2560, h: 1440, aspect: "16:9" },
                          "Discord Profile Banner": { w: 600, h: 240, aspect: "5:2" },
                          "Discord Server Banner": { w: 960, h: 540, aspect: "16:9" },
                          "Discord PFP": { w: 1024, h: 1024, aspect: "1:1" },
                          "Twitter Header": { w: 1500, h: 500, aspect: "3:1" },
                          "Twitch Overlay": { w: 1920, h: 1080, aspect: "16:9" },
                          "TikTok Background": { w: 1080, h: 1920, aspect: "9:16" },
                          "Instagram Post": { w: 1080, h: 1080, aspect: "1:1" },
                          "Instagram Story": { w: 1080, h: 1920, aspect: "9:16" }
                        };
                        const conf = configs[cat];
                        setTemplateForm({
                          ...templateForm,
                          category: cat,
                          width: conf ? conf.w : templateForm.width,
                          height: conf ? conf.h : templateForm.height,
                          aspectRatio: conf ? conf.aspect : templateForm.aspectRatio
                        });
                      }}
                      className="w-full bg-zinc-950 border border-[#1d1d20] rounded-xl p-2 text-zinc-200 mt-1 font-semibold focus:outline-none"
                    >
                      <option value="YouTube Thumbnail">YouTube Thumbnail</option>
                      <option value="YouTube Banner">YouTube Banner</option>
                      <option value="Discord Profile Banner">Discord Profile Banner</option>
                      <option value="Discord Server Banner">Discord Server Banner</option>
                      <option value="Discord PFP">Discord PFP</option>
                      <option value="Twitter Header">Twitter Header</option>
                      <option value="Twitch Overlay">Twitch Overlay</option>
                      <option value="TikTok Background">TikTok Background</option>
                      <option value="Instagram Post">Instagram Post</option>
                      <option value="Instagram Story">Instagram Story</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Aspect Ratio</label>
                    <Input
                      placeholder="16:9"
                      value={templateForm.aspectRatio}
                      onChange={(e) => setTemplateForm({ ...templateForm, aspectRatio: e.target.value })}
                      className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Width (px)</label>
                    <Input
                      type="number"
                      value={templateForm.width}
                      onChange={(e) => setTemplateForm({ ...templateForm, width: Number(e.target.value) })}
                      className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Height (px)</label>
                    <Input
                      type="number"
                      value={templateForm.height}
                      onChange={(e) => setTemplateForm({ ...templateForm, height: Number(e.target.value) })}
                      className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Pricing Tier</label>
                  <select
                    value={templateForm.visibilityTier}
                    onChange={(e) => setTemplateForm({ ...templateForm, visibilityTier: e.target.value as "all" | "premium" })}
                    className="w-full bg-zinc-950 border border-[#1d1d20] rounded-xl p-2 text-zinc-200 mt-1 font-semibold focus:outline-none"
                  >
                    <option value="all">Free Tier Template</option>
                    <option value="premium">Premium Pro Template</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Render Variables settings JSON</label>
                  <textarea
                    placeholder='{"roughness":0.1}'
                    value={templateForm.settingsJson}
                    onChange={(e) => setTemplateForm({ ...templateForm, settingsJson: e.target.value })}
                    className="w-full h-16 bg-zinc-950 border border-[#1d1d20] rounded-xl p-2 text-zinc-200 mt-1 font-mono focus:border-[#3B82F6] focus:outline-none text-[10px]"
                  />
                </div>

                <Button variant="primary" type="submit" className="rounded-xl w-full bg-[#3B82F6] hover:bg-blue-600 text-white py-2.5 font-bold mt-2">
                  Add Bento Template
                </Button>
              </form>
            </div>

            {/* List templates */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2 text-white font-display">
                <FolderSimple size={20} /> Templates Database ({templates.length})
              </h2>
              <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl overflow-hidden shadow-lg">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1d1d20] bg-black/40 font-mono uppercase tracking-widest text-zinc-500">
                      <th className="p-4">Title</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Dimensions</th>
                      <th className="p-4">Tier Status</th>
                      <th className="p-4">Showcase</th>
                      <th className="p-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((tpl) => (
                      <tr key={tpl.id} className="border-b border-[#1d1d20] hover:bg-zinc-900/30 transition-colors">
                        <td className="p-4 font-semibold text-zinc-200">
                          <div>{tpl.title}</div>
                          <div className="text-[10px] text-zinc-500 font-mono mt-0.5">{tpl.id}</div>
                        </td>
                        <td className="p-4">
                          <span className="bg-zinc-950 border border-[#1d1d20] py-0.5 px-2 rounded-full font-mono uppercase text-[9px] text-[#3B82F6] font-bold">
                            {tpl.category || "display"}
                          </span>
                        </td>
                        <td className="p-4 text-zinc-400 font-mono">
                          {tpl.width}x{tpl.height} ({tpl.aspect_ratio || "16:9"})
                        </td>
                        <td className="p-4">
                          {tpl.visibility_tier === "premium" ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[9px] font-mono uppercase font-bold">
                              Pro Plan
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-[#1d1d20] text-zinc-500 text-[9px] font-mono uppercase">
                              Free Tier
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => handleToggleShowcase(tpl.id, tpl.showcase_on_landing)}
                            className={`px-3 py-1.5 rounded-xl font-mono text-[9px] font-bold border transition-all ${
                              tpl.showcase_on_landing
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                : "bg-zinc-950 text-zinc-500 border-[#1d1d20]"
                            }`}
                          >
                            {tpl.showcase_on_landing ? "Showcase ON" : "Showcase OFF"}
                          </button>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => handleDeleteTemplate(tpl.id)}
                            className="p-2 bg-rose-500/10 hover:bg-rose-500 hover:text-white rounded-lg text-rose-500 transition-all cursor-pointer"
                          >
                            <Trash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {templates.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-8 text-center text-zinc-500 font-mono">
                          No templates present in database.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Global fonts tab */}
        {activeTab === "fonts" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Font creation form */}
            <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl p-6 h-fit flex flex-col gap-4">
              <h3 className="text-base font-bold tracking-tight flex items-center gap-2 text-[#3B82F6]">
                <Plus size={16} /> Register Global Font
              </h3>
              
              {/* Check Custom Font File Upload form */}
              <div className="border border-dashed border-[#1d1d20] bg-zinc-950 rounded-2xl p-4 text-center">
                <input
                  ref={fontFileInputRef}
                  type="file"
                  accept=".ttf,.woff,.woff2,.otf"
                  onChange={handleFontFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingFont}
                  onClick={() => fontFileInputRef.current?.click()}
                  className="mx-auto flex flex-col items-center gap-2 text-zinc-400 hover:text-[#3B82F6] transition-all cursor-pointer"
                >
                  <UploadSimple size={24} className={uploadingFont ? "animate-bounce text-[#3B82F6]" : ""} />
                  <span className="text-[10px] font-mono leading-normal">
                    {uploadingFont ? "Uploading File..." : "Click to Upload Custom Font File"}
                  </span>
                  <span className="text-[8px] text-zinc-600 block">.ttf, .woff, .woff2, or .otf formats supported</span>
                </button>
              </div>

              <form onSubmit={handleAddFont} className="flex flex-col gap-4 text-xs">
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Font Name</label>
                  <Input
                    placeholder="Outfit"
                    required
                    value={fontForm.name}
                    onChange={(e) => setFontForm({ ...fontForm, name: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Font Family</label>
                  <Input
                    placeholder="Outfit, sans-serif"
                    required
                    value={fontForm.family}
                    onChange={(e) => setFontForm({ ...fontForm, family: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Font URL Address</label>
                  <Input
                    placeholder="https://fonts.gstatic.com/..."
                    required
                    value={fontForm.url}
                    onChange={(e) => setFontForm({ ...fontForm, url: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1 font-mono text-[10px]"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Source Type</label>
                  <select
                    value={fontForm.source}
                    onChange={(e: any) => setFontForm({ ...fontForm, source: e.target.value })}
                    className="w-full bg-zinc-950 border border-[#1d1d20] rounded-xl p-2 text-zinc-200 mt-1 font-semibold focus:outline-none"
                  >
                    <option value="google">Google Fonts API</option>
                    <option value="custom">Custom CDN Upload</option>
                  </select>
                </div>
                <Button variant="primary" type="submit" className="rounded-xl w-full bg-[#3B82F6] hover:bg-blue-600 text-white py-2.5 font-bold mt-2">
                  Register Global Font
                </Button>
              </form>
            </div>

            {/* Fonts list */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2 text-white font-display">
                <TextT size={20} /> System Font Files ({fonts.length})
              </h2>
              <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl overflow-hidden shadow-lg">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1d1d20] bg-black/40 font-mono uppercase tracking-widest text-zinc-500">
                      <th className="p-4">Font Name</th>
                      <th className="p-4">Family</th>
                      <th className="p-4">Source</th>
                      <th className="p-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fonts.map((f) => (
                      <tr key={f.id} className="border-b border-[#1d1d20] hover:bg-zinc-900/30 transition-colors">
                        <td className="p-4 font-semibold text-zinc-200">
                          {f.name}
                        </td>
                        <td className="p-4 font-mono text-zinc-400">
                          {f.family}
                        </td>
                        <td className="p-4 font-mono uppercase text-[#3B82F6] text-[10px] font-bold">
                          {f.source}
                        </td>
                        <td className="p-4">
                          <button
                            onClick={() => handleDeleteFont(f.id)}
                            className="p-2 bg-rose-500/10 hover:bg-rose-500 hover:text-white rounded-lg text-rose-500 transition-all cursor-pointer"
                          >
                            <Trash size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {fonts.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-zinc-500 font-mono">
                          No global system fonts loaded.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Global text presets tab */}
        {activeTab === "presets" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Preset creation form */}
            <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl p-6 h-fit flex flex-col gap-4">
              <h3 className="text-base font-bold tracking-tight flex items-center gap-2 text-[#3B82F6]">
                {editingPresetId ? <PencilSimple size={16} /> : <Plus size={16} />} {editingPresetId ? "Edit Text Preset" : "Create Text Preset"}
              </h3>
              <form onSubmit={handleAddPreset} className="flex flex-col gap-4 text-xs">
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Preset Display Name</label>
                  <Input
                    placeholder="Neon Cyber Highlight"
                    required
                    value={presetForm.name}
                    onChange={(e) => setPresetForm({ ...presetForm, name: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Font Family</label>
                  <Input
                    placeholder="Inter"
                    required
                    value={presetForm.fontFamily}
                    onChange={(e) => setPresetForm({ ...presetForm, fontFamily: e.target.value })}
                    className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Font Size (px)</label>
                    <Input
                      type="number"
                      required
                      value={presetForm.fontSize}
                      onChange={(e) => setPresetForm({ ...presetForm, fontSize: Number(e.target.value) })}
                      className="bg-zinc-950 border-[#1d1d20] focus:border-[#3B82F6] text-white rounded-xl mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Fill Color</label>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="color"
                        value={presetForm.fillColor}
                        onChange={(e) => setPresetForm({ ...presetForm, fillColor: e.target.value })}
                        className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border border-[#1d1d20]"
                      />
                      <span className="font-mono text-zinc-400 uppercase text-[10px]">{presetForm.fillColor}</span>
                    </div>
                  </div>
                </div>



                <div>
                  <label className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Effects Schema JSON</label>
                  <textarea
                    placeholder='{"glow": "0 0 10px rgba(59, 130, 246, 0.5)"}'
                    value={presetForm.effectsJson}
                    onChange={(e) => setPresetForm({ ...presetForm, effectsJson: e.target.value })}
                    className="w-full h-20 bg-zinc-950 border border-[#1d1d20] rounded-xl p-2.5 text-zinc-200 mt-1 font-mono focus:border-[#3B82F6] focus:outline-none text-[10px]"
                  />
                </div>
                <div className="flex gap-3 mt-2">
                  {editingPresetId && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={resetPresetForm}
                      className="rounded-xl flex-1 border border-[#1d1d20] text-zinc-300 hover:text-white py-2.5 font-bold"
                    >
                      Cancel
                    </Button>
                  )}
                  <Button variant="primary" type="submit" className="rounded-xl flex-1 bg-[#3B82F6] hover:bg-blue-600 text-white py-2.5 font-bold">
                    {editingPresetId ? "Save Changes" : "Create Text Preset"}
                  </Button>
                </div>
              </form>
            </div>

            {/* Presets list */}
            <div className="lg:col-span-2 flex flex-col gap-4">
              <h2 className="text-xl font-bold tracking-tight flex items-center gap-2 text-white font-display">
                <Palette size={20} /> System Text Presets ({presets.length})
              </h2>
              <div className="bg-[#111113] border border-[#1d1d20] rounded-3xl overflow-hidden shadow-lg">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#1d1d20] bg-black/40 font-mono uppercase tracking-widest text-zinc-500">
                      <th className="p-4">Name</th>
                      <th className="p-4">Font Family</th>
                      <th className="p-4">Font Size</th>
                      <th className="p-4">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {presets.map((p) => (
                      <tr key={p.id} className="border-b border-[#1d1d20] hover:bg-zinc-900/30 transition-colors">
                        <td className="p-4 font-semibold text-zinc-200">
                          {p.name}
                        </td>
                        <td className="p-4 font-mono text-zinc-400">
                          {p.font_family}
                        </td>
                        <td className="p-4 font-mono text-zinc-400">
                          {p.font_size}px
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditPreset(p)}
                              title="Edit preset"
                              className="p-2 bg-[#3B82F6]/10 hover:bg-[#3B82F6] hover:text-white rounded-lg text-[#3B82F6] transition-all cursor-pointer"
                            >
                              <PencilSimple size={14} />
                            </button>
                            <button
                              onClick={() => handleDeletePreset(p.id)}
                              title="Delete preset"
                              className="p-2 bg-rose-500/10 hover:bg-rose-500 hover:text-white rounded-lg text-rose-500 transition-all cursor-pointer"
                            >
                              <Trash size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {presets.length === 0 && (
                      <tr>
                        <td colSpan={4} className="p-8 text-center text-zinc-500 font-mono">
                          No global text presets configured.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <MarketingProvider>
      <AdminInner />
    </MarketingProvider>
  );
}
