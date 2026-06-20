import { useState, useEffect } from "react";
import { useEditorStore } from "../store/EditorStore";
import { supabase } from "../lib/supabase";
import {
  ArrowLeft,
  ArrowCounterClockwise,
  ArrowClockwise,
  MagnifyingGlassPlus,
  MagnifyingGlassMinus,
  Download,
  CloudCheck,
  Warning,
  CaretDown,
} from "@phosphor-icons/react";
import { GPUExportPipeline } from "../lib/export/GPUExportPipeline";
import { GifExportFallback } from "../lib/export/GifExportFallback";
import { HeadlessPixiExporter } from "../lib/export/HeadlessPixiExporter";
import { fetchBalance, deductCredits } from "../lib/api";

const CATEGORY_DIMENSIONS: Record<string, { width: number; height: number; aspectRatio: string }> = {
  "YouTube Thumbnail": { width: 1280, height: 720, aspectRatio: "16:9" },
  "YouTube Banner": { width: 2560, height: 1440, aspectRatio: "16:9" },
  "Discord Profile Banner": { width: 600, height: 240, aspectRatio: "5:2" },
  "Discord Server Banner": { width: 960, height: 540, aspectRatio: "16:9" },
  "Discord PFP": { width: 1024, height: 1024, aspectRatio: "1:1" },
  "Twitter Header": { width: 1500, height: 500, aspectRatio: "3:1" },
  "Twitch Overlay": { width: 1920, height: 1080, aspectRatio: "16:9" },
  "TikTok Background": { width: 1080, height: 1920, aspectRatio: "9:16" },
  "Instagram Post": { width: 1080, height: 1080, aspectRatio: "1:1" },
  "Instagram Story": { width: 1080, height: 1920, aspectRatio: "9:16" }
};

const CATEGORIES = [
  "YouTube Thumbnail",
  "YouTube Banner",
  "Discord Profile Banner",
  "Discord Server Banner",
  "Discord PFP",
  "Twitter Header",
  "Twitch Overlay",
  "TikTok Background",
  "Instagram Post",
  "Instagram Story"
];

export function TopActionBar() {
  const zoom = useEditorStore((state) => state.zoom);
  const setZoom = useEditorStore((state) => state.setZoom);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const isExporting = useEditorStore((state) => state.isExporting);
  const setExporting = useEditorStore((state) => state.setExporting);
  const canvasWidth = useEditorStore((state) => state.canvasWidth);
  const canvasHeight = useEditorStore((state) => state.canvasHeight);

  const credits = useEditorStore((state) => state.credits);
  const setCredits = useEditorStore((state) => state.setCredits);
  const setPremium = useEditorStore((state) => state.setPremium);

  const previewFormat = useEditorStore((state) => state.previewFormat);
  const setPreviewFormat = useEditorStore((state) => state.setPreviewFormat);

  const templateId = useEditorStore((state) => state.templateId);
  const templateTitle = useEditorStore((state) => state.templateTitle);
  const templateCategory = useEditorStore((state) => state.templateCategory);
  const isAdmin = useEditorStore((state) => state.isAdmin);

  const [exportOpen, setExportOpen] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);

  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [publishTitle, setPublishTitle] = useState(templateTitle || "");
  const [publishCategory, setPublishCategory] = useState(templateCategory || "YouTube Thumbnail");
  const [publishVisibility, setPublishVisibility] = useState<"all" | "premium">("all");

  // Zoom number input field handlers with local state buffering to prevent cursor jump/immediate clamping
  const [localZoom, setLocalZoom] = useState(String(Math.round(zoom * 100)));

  useEffect(() => {
    setLocalZoom(String(Math.round(zoom * 100)));
  }, [zoom]);

  const handleZoomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valStr = e.target.value;
    setLocalZoom(valStr);
    const val = parseFloat(valStr);
    if (!isNaN(val) && val >= 10 && val <= 500) {
      setZoom(val / 100);
    }
  };

  const handleZoomBlur = () => {
    let val = parseFloat(localZoom);
    if (isNaN(val)) {
      val = Math.round(zoom * 100);
    } else {
      val = Math.max(10, Math.min(500, val));
    }
    setZoom(val / 100);
    setLocalZoom(String(val));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleZoomBlur();
      (e.target as HTMLInputElement).blur();
    }
  };

  useEffect(() => {
    if (publishModalOpen && templateId) {
      supabase
        .from("templates")
        .select("title, category, visibility_tier")
        .eq("id", templateId)
        .single()
        .then(({ data }) => {
          if (data) {
            setPublishTitle(data.title || "");
            setPublishCategory(data.category || "YouTube Thumbnail");
            setPublishVisibility(data.visibility_tier || "all");
          }
        });
    } else if (publishModalOpen) {
      setPublishTitle(templateTitle || "");
      setPublishCategory(templateCategory || "YouTube Thumbnail");
      setPublishVisibility("all");
    }
  }, [publishModalOpen, templateId, templateTitle, templateCategory]);

  useEffect(() => {
    fetchBalance()
      .then((res) => {
        if (res.success) {
          setCredits(res.balance);
          setPremium(res.isPremium);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch balance:", err);
      });
  }, [setCredits, setPremium]);

  const getCost = (format: "png" | "gif" | "video", resolution: "standard" | "high-res") => {
    if (format === "png") return resolution === "high-res" ? 2.5 : 1.0;
    if (format === "gif") return resolution === "high-res" ? 10.0 : 5.0;
    return resolution === "high-res" ? 20.0 : 10.0;
  };

  const getFinalCost = (format: "png" | "gif" | "video", resolution: "standard" | "high-res") => {
    return getCost(format, resolution);
  };

  const getScaledElements = (elements: any[], scale: number): any[] => {
    if (scale === 1.0) return elements;
    return elements.map((el) => ({
      ...el,
      x: el.x * scale,
      y: el.y * scale,
      width: el.width * scale,
      height: el.height * scale,
      properties: el.properties ? {
        ...el.properties,
        fontSize: el.properties.fontSize !== undefined ? el.properties.fontSize * scale : undefined,
        letterSpacing: el.properties.letterSpacing !== undefined ? el.properties.letterSpacing * scale : undefined,
        extrusionDepth: el.properties.extrusionDepth !== undefined ? el.properties.extrusionDepth * scale : undefined,
        strokeThickness: el.properties.strokeThickness !== undefined ? el.properties.strokeThickness * scale : undefined,
        borderRadius: el.properties.borderRadius !== undefined ? el.properties.borderRadius * scale : undefined,
      } : undefined
    }));
  };

  const exportPNG = async (resolution: "standard" | "high-res"): Promise<Blob> => {
    const scale = resolution === "high-res" ? 2.0 : 1.0;
    const rawExportWidth = Math.round(canvasWidth * scale);
    const rawExportHeight = Math.round(canvasHeight * scale);
    const exportWidth = rawExportWidth - (rawExportWidth % 2);
    const exportHeight = rawExportHeight - (rawExportHeight % 2);
    
    const bg = useEditorStore.getState().background;
    const elements = getScaledElements(useEditorStore.getState().elements, scale);
    
    const headlessPixi = new HeadlessPixiExporter(exportWidth, exportHeight);
    try {
      await headlessPixi.preloadAssets(elements, bg);
      headlessPixi.loadScene(elements, bg);
      headlessPixi.setTime(0, bg);
      const canvasView = headlessPixi.renderFrame();
      return new Promise<Blob>((resolve, reject) => {
        try {
          canvasView.toBlob((blob) => {
            try {
              if (blob) resolve(blob);
              else reject(new Error("Failed to create PNG blob"));
            } catch (e) {
              reject(e);
            } finally {
              headlessPixi.destroy();
            }
          }, "image/png");
        } catch (err) {
          headlessPixi.destroy();
          reject(err);
        }
      });
    } catch (err) {
      headlessPixi.destroy();
      throw err;
    }
  };

  const handleExport = async (format: "png" | "gif" | "video", resolution: "standard" | "high-res") => {
    const cost = getFinalCost(format, resolution);
    if (credits < cost) {
      setShowWarningModal(true);
      return;
    }

    setExporting(true);
    setExportOpen(false);
    try {
      const elements = useEditorStore.getState().elements;
      const scale = resolution === "high-res" ? 2.0 : 1.0;
      const scaledElements = getScaledElements(elements, scale);
      const rawExportWidth = Math.round(canvasWidth * scale);
      const rawExportHeight = Math.round(canvasHeight * scale);
      const exportWidth = rawExportWidth - (rawExportWidth % 2);
      const exportHeight = rawExportHeight - (rawExportHeight % 2);

      let outputBlob: Blob;

      try {
        if (format === "png") {
          outputBlob = await exportPNG(resolution);
        } else if (format === "gif") {
          const fallback = new GifExportFallback(exportWidth, exportHeight, {
            fps: 10,
            durationSeconds: 3,
          });
          outputBlob = await fallback.compile(scaledElements);
        } else {
          const pipeline = new GPUExportPipeline(scaledElements, exportWidth, exportHeight);
          outputBlob = await pipeline.exportVideo({
            fps: 60,
            bitrate: 8000000,
            durationSeconds: 5,
          });
        }
      } catch (compileErr: any) {
        console.error("Local GPU compilation failed:", compileErr);
        alert("Compilation failed: " + (compileErr?.message || "Please check your design and try again."));
        return;
      }

      let deductRes;
      try {
        deductRes = await deductCredits(cost, `Render export ${format.toUpperCase()} (${resolution.toUpperCase()})`);
      } catch (deductErr: any) {
        console.error("Credit deduction failed:", deductErr);
        alert("Credit deduction failed: " + (deductErr?.message || "Connection error."));
        return;
      }

      if (!deductRes.success) {
        setShowWarningModal(true);
        alert("Credit deduction failed. Insufficient credits or transaction error.");
        return;
      }
      
      if (deductRes.remainingBalance !== undefined) {
        setCredits(deductRes.remainingBalance);
      }

      const ext = format === "png" ? "png" : format === "gif" ? "gif" : "mp4";
      
      const url = URL.createObjectURL(outputBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `imagerush-render.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Local GPU compilation or export process failed:", err);
      alert("Export failed: " + (err?.message || "Unknown error"));
    } finally {
      setExporting(false);
    }
  };

  /**
   * If the active background is a session-only blob: URL (the admin uploaded it
   * in the sidebar but hasn't published yet) AND the user is an admin, upload
   * that one file to R2 via /backgrounds/upload and return a stable public URL.
   * That URL is what gets written into canvas_json.background.url, so every
   * marketplace/landing visitor can load the bg.
   *
   * - Non-admins never publish (no Publish button), so this is admin-only.
   * - Only the SELECTED bg (background.url) is persisted; sidebar uploads the
   *   admin didn't pick stay session blobs and vanish on reload — zero wasted
   *   storage, exactly as specced.
   * - Already-published bgs (https://... R2 URLs) are returned unchanged so
   *   re-publishing an unchanged template doesn't re-upload.
   * - Fetching the blob: URL works because it lives in this same tab.
   */
  const persistBackgroundToR2 = async (bgUrl: string): Promise<string> => {
    if (!bgUrl || !bgUrl.startsWith("blob:")) return bgUrl; // already persisted or empty
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) {
        throw new Error("Your session has expired. Sign in again before publishing.");
      }
      const blob = await fetch(bgUrl).then((r) => r.blob());
      const formData = new FormData();
      formData.append("file", blob, "background.png");
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8787/api/v1";
      const res = await fetch(`${apiBase}/backgrounds/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Background upload was rejected by the server.");
      }
      const returnedUrl = data.url as string;
      // Resolve relative API URL to an absolute one the canvas/marketplace can load.
      return returnedUrl.startsWith("http") ? returnedUrl : `${apiBase.replace("/api/v1", "")}${returnedUrl}`;
    } catch (err: any) {
      throw new Error("Could not persist the selected background: " + (err?.message || ""));
    }
  };

  const handlePublishSubmit = async () => {
    if (!publishTitle.trim()) {
      alert("Please enter a title.");
      return;
    }
    setIsPublishing(true);
    try {
      const elements = useEditorStore.getState().elements;
      const bg = useEditorStore.getState().background;

      const dims = CATEGORY_DIMENSIONS[publishCategory] || { width: 1920, height: 1080, aspectRatio: "16:9" };

      // Admin only: persist the selected background to R2 if it's still a
      // session blob, then swap in the public URL so canvas_json references a
      // loadable asset. Also sync the store so the live canvas keeps rendering.
      const persistedBgUrl = await persistBackgroundToR2(bg.url);
      const persistedBg = persistedBgUrl !== bg.url ? { ...bg, url: persistedBgUrl } : bg;
      if (persistedBgUrl !== bg.url) {
        useEditorStore.getState().updateBackground({ url: persistedBgUrl });
      }

      if (templateId) {
        // Edit existing template
        const { error } = await supabase
          .from("templates")
          .update({
            title: publishTitle,
            category: publishCategory,
            visibility_tier: publishVisibility,
            width: dims.width,
            height: dims.height,
            aspect_ratio: dims.aspectRatio,
            canvas_json: { layers: elements, background: persistedBg }
          })
          .eq("id", templateId);

        if (error) throw error;
        alert("Template updated successfully!");

        useEditorStore.getState().updateTemplateDetails({
          title: publishTitle,
          category: publishCategory
        });
        useEditorStore.getState().setCanvasSize(dims.width, dims.height);
      } else {
        // Create new template
        const { data: { session } } = await supabase.auth.getSession();
        const userId = session?.user?.id;

        const { data, error } = await supabase
          .from("templates")
          .insert({
            title: publishTitle,
            category: publishCategory,
            visibility_tier: publishVisibility,
            width: dims.width,
            height: dims.height,
            aspect_ratio: dims.aspectRatio,
            canvas_json: { layers: elements, background: persistedBg },
            is_public: true,
            created_by: userId,
            updated_by: userId
          })
          .select()
          .single();

        if (error) throw error;
        alert("Template created successfully!");
        if (data?.id) {
          useEditorStore.getState().setTemplateDetails({
            id: data.id,
            title: data.title,
            category: data.category || "display",
            isAdmin: true
          });
          useEditorStore.getState().setCanvasSize(data.width, data.height);
        }
      }
      setPublishModalOpen(false);
    } catch (err: any) {
      console.error(err);
      alert("Failed to publish template: " + err.message);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDeleteTemplate = async () => {
    if (!templateId) return;
    if (window.confirm("Are you sure you want to delete this template? This action cannot be undone.")) {
      setIsPublishing(true);
      try {
        const { error } = await supabase
          .from("templates")
          .delete()
          .eq("id", templateId);
        if (error) throw error;
        alert("Template deleted successfully!");
        setPublishModalOpen(false);
        window.location.href = "http://localhost:3000/marketplace";
      } catch (err: any) {
        console.error(err);
        alert("Failed to delete template: " + err.message);
      } finally {
        setIsPublishing(false);
      }
    }
  };
