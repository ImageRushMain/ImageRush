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
