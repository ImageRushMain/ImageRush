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
