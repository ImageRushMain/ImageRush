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
