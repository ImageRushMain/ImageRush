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

  const MARKETING_URL = import.meta.env.VITE_MARKETING_URL || (import.meta.env.DEV ? "http://localhost:3000" : "https://imagerush.com");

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
        } else {
          setCredits(0);
          setPremium(false);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch balance:", err);
        setCredits(0);
        setPremium(false);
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
        window.location.href = `${MARKETING_URL}/marketplace`;
      } catch (err: any) {
        console.error(err);
        alert("Failed to delete template: " + err.message);
      } finally {
        setIsPublishing(false);
      }
    }
  };

  return (
    <div className="w-full h-16 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between px-6 z-30 relative">
      <div className="flex items-center gap-4">
        <button
          aria-label="Back to Marketing"
          onClick={() => window.location.href = MARKETING_URL}
          className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold tracking-tight text-neutral-primary dark:text-zinc-100">
              {templateTitle || "Untitled Design"}
            </span>
            <span className="text-[9px] bg-indigo-50 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-600 dark:text-indigo-400 font-semibold font-mono uppercase tracking-wider">
              {templateCategory || "display"}
            </span>
          </div>
          <span className="text-[9px] text-zinc-400 font-mono">
            Canvas: {canvasWidth} x {canvasHeight}px
          </span>
        </div>
      </div>

      {/* History and Zoom Controls */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-1 border-r border-zinc-200 dark:border-zinc-800 pr-6">
          <button
            aria-label="Undo"
            onClick={undo}
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500"
          >
            <ArrowCounterClockwise size={18} />
          </button>
          <button
            aria-label="Redo"
            onClick={redo}
            className="p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500"
          >
            <ArrowClockwise size={18} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            aria-label="Zoom Out"
            onClick={() => setZoom(zoom - 0.1)}
            className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500"
          >
            <MagnifyingGlassMinus size={16} />
          </button>
          <div className="flex items-center gap-0.5">
            <input
              type="number"
              value={localZoom}
              onChange={handleZoomChange}
              onBlur={handleZoomBlur}
              onKeyDown={handleKeyDown}
              aria-label="Zoom Level"
              className="w-12 text-center bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded px-1 py-0.5 text-xs font-mono font-semibold text-zinc-700 dark:text-zinc-200 focus:outline-none focus:border-indigo-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span className="text-xs font-mono font-semibold text-zinc-500">%</span>
          </div>
          <button
            aria-label="Zoom In"
            onClick={() => setZoom(zoom + 0.1)}
            className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg text-zinc-500"
          >
            <MagnifyingGlassPlus size={16} />
          </button>
        </div>
      </div>

      {/* Control Actions & Exporter */}
      <div className="flex items-center gap-4">
        {/* Live Preview Selection */}
        <div className="flex items-center bg-zinc-100 dark:bg-zinc-800/60 p-0.5 rounded-xl border border-zinc-250 dark:border-zinc-700/80">
          {(["png", "gif", "video"] as const).map((format) => (
            <button
              key={format}
              onClick={() => setPreviewFormat(format)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-all ${
                previewFormat === format
                  ? "bg-white dark:bg-zinc-700 text-indigo-600 dark:text-white shadow-sm"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300"
              }`}
            >
              Preview {format}
            </button>
          ))}
        </div>

        <span className="text-[10px] font-mono text-emerald-500 flex items-center gap-1.5">
          <CloudCheck size={16} /> Auto-saved
        </span>

        {/* Daily Credit Balance display */}
        <div className="flex flex-col items-end bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800 px-3 py-1 rounded-xl">
          <span className="text-[9px] text-zinc-400 font-mono uppercase tracking-wider">Credits</span>
          <span className="text-xs font-bold text-indigo-500 dark:text-indigo-400 font-mono animate-pulse">
            {credits.toFixed(2)} CR
          </span>
        </div>

        {/* Export Dropdown with Tiered Cost + Session Fee Info */}
        <div className="relative">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            disabled={isExporting}
            className="bg-indigo-650 hover:bg-indigo-600 disabled:bg-zinc-400 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/10 cursor-pointer"
          >
            <Download size={14} />
            <span>{isExporting ? "Rendering..." : "Export"}</span>
            <CaretDown size={12} />
          </button>

          {exportOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-2.5 flex flex-col gap-1.5 z-[99]">
              <div className="px-2 py-1 border-b border-zinc-100 dark:border-zinc-900 pb-1.5 mb-1 flex flex-col">
                <span className="text-[10px] font-bold text-zinc-500 uppercase font-mono tracking-wider">Select Export Format</span>
              </div>

              <button
                onClick={() => handleExport("png", "standard")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export PNG (Standard)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("png", "standard").toFixed(1)} CR
                </span>
              </button>

              <button
                onClick={() => handleExport("png", "high-res")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export PNG (High-Res)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("png", "high-res").toFixed(1)} CR
                </span>
              </button>

              <button
                onClick={() => handleExport("gif", "standard")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export GIF (Standard)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("gif", "standard").toFixed(1)} CR
                </span>
              </button>

              <button
                onClick={() => handleExport("gif", "high-res")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export GIF (High-Res)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("gif", "high-res").toFixed(1)} CR
                </span>
              </button>

              <button
                onClick={() => handleExport("video", "standard")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export Video (Standard)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("video", "standard").toFixed(1)} CR
                </span>
              </button>

              <button
                onClick={() => handleExport("video", "high-res")}
                className="w-full flex justify-between items-center px-3 py-2 text-left rounded-xl hover:bg-zinc-50 dark:hover:bg-zinc-900 text-xs text-neutral-primary dark:text-zinc-200 transition-all font-semibold"
              >
                <span>Export Video (High-Res)</span>
                <span className="font-mono text-indigo-500 dark:text-indigo-400 text-[10px]">
                  {getFinalCost("video", "high-res").toFixed(1)} CR
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Publish Button shown ONLY for Admins */}
        {isAdmin && (
          <button
            onClick={() => setPublishModalOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-550/10 cursor-pointer"
          >
            <CloudCheck size={14} />
            <span>Publish Template</span>
          </button>
        )}
      </div>

      {/* Insufficient Credits warning modal */}
      {showWarningModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-[9999]">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl flex flex-col items-center gap-4 text-center">
            <div className="w-12 h-12 rounded-full bg-red-950/40 border border-red-500/20 flex items-center justify-center text-red-500">
              <Warning size={24} />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold tracking-tight text-white uppercase font-mono">
                Insufficient Credits
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                You do not have enough credits to run this export. Upgrade your plan for more allowances.
              </p>
            </div>
            <div className="flex w-full gap-3 mt-2">
              <button
                onClick={() => setShowWarningModal(false)}
                className="flex-1 py-2 rounded-xl border border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-white transition-all text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowWarningModal(false);
                  window.location.href = `${MARKETING_URL}/premium`;
                }}
                className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all text-xs font-semibold shadow-md shadow-indigo-500/20"
              >
                Upgrade Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Publish/Delete Modal */}
      {publishModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center z-[9999]">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 max-w-md w-full mx-4 shadow-2xl flex flex-col gap-4 text-left">
            <h3 className="text-sm font-semibold tracking-tight text-white uppercase font-mono">
              {templateId ? "Edit & Publish Template" : "Publish New Template"}
            </h3>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-zinc-400 font-mono uppercase">Template Title</label>
              <input
                type="text"
                value={publishTitle}
                onChange={(e) => setPublishTitle(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                placeholder="Enter template title..."
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-zinc-400 font-mono uppercase">Category</label>
              <select
                value={publishCategory}
                onChange={(e) => setPublishCategory(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] text-zinc-400 font-mono uppercase">Visibility Tier</label>
              <select
                value={publishVisibility}
                onChange={(e) => setPublishVisibility(e.target.value as "all" | "premium")}
                className="w-full bg-zinc-900 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="all">All Users (Free)</option>
                <option value="premium">Premium Only (Pro/Ultra)</option>
              </select>
            </div>

            <div className="flex flex-col gap-2 mt-2">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPublishModalOpen(false)}
                  className="flex-1 py-2 rounded-xl border border-zinc-850 hover:border-zinc-700 text-zinc-400 hover:text-white transition-all text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePublishSubmit}
                  disabled={isPublishing}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition-all text-xs font-semibold shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {isPublishing ? "Publishing..." : "Publish"}
                </button>
              </div>

              {templateId && (
                <button
                  type="button"
                  onClick={handleDeleteTemplate}
                  disabled={isPublishing}
                  className="w-full py-2 rounded-xl bg-red-950/40 border border-red-500/20 hover:bg-red-900/40 text-red-400 transition-all text-xs font-semibold mt-1"
                >
                  Delete Template
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
