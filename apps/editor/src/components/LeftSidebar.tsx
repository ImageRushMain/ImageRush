import { useState, useEffect, useRef } from "react";
import { useEditorStore } from "../store/EditorStore";
import { supabase } from "../lib/supabase";
import {
  TextT,
  CloudArrowUp,
  FolderSimple,
} from "@phosphor-icons/react";
import { motion, AnimatePresence } from "framer-motion";
import { deductCredits } from "../lib/api";

const SIDEBAR_ITEMS = [
  { id: "templates", label: "Templates", icon: FolderSimple },
  { id: "assets", label: "Assets", icon: TextT },
  { id: "upload", label: "Upload", icon: CloudArrowUp },
];



export function LeftSidebar() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const addElement = useEditorStore((state) => state.addElement);
  const isPremiumUser = useEditorStore((state) => state.isPremium);
  const isAdminUser = useEditorStore((state) => state.isAdmin);
  
  const addUploadedBackground = useEditorStore((state) => state.addUploadedBackground);
  const updateElement = useEditorStore((state) => state.updateElement);
  const uploadedBackgrounds = useEditorStore((state) => state.uploadedBackgrounds);

  const [panelOpen, setPanelOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  
  
  const [textPresets, setTextPresets] = useState<any[]>([]);
  const [loadingTextPresets, setLoadingTextPresets] = useState(false);
  const [isUploadingBackground, setIsUploadingBackground] = useState(false);

  useEffect(() => {
    async function loadTextPresets() {
      if (activeTool === "assets") {
        setLoadingTextPresets(true);
        try {
          const { data, error } = await supabase
            .from("text_presets")
            .select("*");

          if (error) throw error;
          if (data && data.length > 0) {
            setTextPresets(
              data.map((p: any) => ({
                id: p.id,
                label: p.name,
                description: p.effects_json?.description || "Text Preset",
                properties: {
                  textContent: p.name,
                  textFont: p.font_family,
                  fontSize: p.font_size,
                  fontColor: p.fill_color,
                  fontWeight: p.font_weight,
                  ...(typeof p.effects_json === 'string' ? JSON.parse(p.effects_json) : p.effects_json)
                }
              }))
            );
          } else {
            setTextPresets([
  {
    id: "heading",
    label: "Standard Heading",
    description: "Large bold typography",
    properties: {
      textContent: "Heading Text Here",
      textFont: "Outfit",
      fontSize: 64,
      fontColor: "#ffffff",
      fontWeight: "bold",
    }
  },
  {
    id: "tpl-plasma-vortex",
    label: "Plasma Vortex",
    description: "Cinematic 4-stage plasma burst sequence",
    properties: {
      textContent: "PLASMA VORTEX",
      textFont: "Outfit",
      fontSize: 100,
      fontColor: "#ffffff",
      fontWeight: "bold",
      letterSpacing: 2,
      align: "center",
      textEffect: "cinematic_glow",
      effectColor: "#ff0000",
      effectConfig: { glowIntensity: 1.5, edgeFringing: 0.2 },
      textAnimation: "vortex_cinematic_sequence",
      animationConfig: {
        speed: 1.0,
        loop: true,
        scenes: {
          trails: { enabled: true, duration: 1.0, color: "#ff0000" },
          shatter: { enabled: true, duration: 1.0, color: "#ff3333" },
          vortex: { enabled: true, duration: 0.5, color: "#ff0000" },
          reveal: { enabled: true, duration: 0.5, color: "#ff0000" }
        }
      }
    }
  }
]);
          }
        } catch (err) {
          console.error("Failed to load text presets:", err);
          setTextPresets([
  {
    id: "heading",
    label: "Standard Heading",
    description: "Large bold typography",
    properties: {
      textContent: "Heading Text Here",
      textFont: "Outfit",
      fontSize: 64,
      fontColor: "#ffffff",
      fontWeight: "bold",
    }
  },
  {
    id: "tpl-plasma-vortex",
    label: "Plasma Vortex",
    description: "Cinematic 4-stage plasma burst sequence",
    properties: {
      textContent: "PLASMA VORTEX",
      textFont: "Outfit",
      fontSize: 100,
      fontColor: "#ffffff",
      fontWeight: "bold",
      letterSpacing: 2,
      align: "center",
      textEffect: "cinematic_glow",
      effectColor: "#ff0000",
      effectConfig: { glowIntensity: 1.5, edgeFringing: 0.2 },
      textAnimation: "vortex_cinematic_sequence",
      animationConfig: {
        speed: 1.0,
        loop: true,
        scenes: {
          trails: { enabled: true, duration: 1.0, color: "#ff0000" },
          shatter: { enabled: true, duration: 1.0, color: "#ff3333" },
          vortex: { enabled: true, duration: 0.5, color: "#ff0000" },
          reveal: { enabled: true, duration: 0.5, color: "#ff0000" }
        }
      }
    }
  }
]);
        } finally {
          setLoadingTextPresets(false);
        }
      }
    }
    loadTextPresets();
  }, [activeTool]);

  const [templates, setTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    async function loadTemplates() {
      if (activeTool === "templates") {
        setLoadingTemplates(true);
        try {
          const { data, error } = await supabase
            .from("templates")
            .select("id, title, canvas_json, visibility_tier")
            .eq("is_public", true);

          if (error) throw error;
          if (data) {
            setTemplates(
              data.map((t: any) => ({
                id: t.id,
                title: t.title,
                visibility_tier: t.visibility_tier || "all",
                url: t.canvas_json?.background?.url || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150"
              }))
            );
          }
        } catch (err: any) {
          console.error("Failed to load templates:", err);
          setTemplates([
            {
              id: "8c9c0c1b-f728-4ad0-bb2e-744043b44b82",
              title: "Plasma Vortex Charge",
              visibility_tier: "all",
              url: "/assets/dark_sky_background.png"
            },
            {
              id: "blank-yt-thumbnail",
              title: "Blank YouTube Thumbnail",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1618005198143-e528346d9a59?w=150"
            },
            {
              id: "blank-insta-post",
              title: "Blank Instagram Post",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=150"
            },
            {
              id: "blank-tiktok-bg",
              title: "Blank TikTok Background",
              visibility_tier: "all",
              url: "https://images.unsplash.com/photo-1618005198143-e528346d9a59?w=150"
            }
          ]);
        } finally {
          setLoadingTemplates(false);
        }
      }
    }
    loadTemplates();
  }, [activeTool]);

  const handleToolSelect = (toolId: string) => {
    if (activeTool === toolId && panelOpen) {
      setPanelOpen(false);
      setActiveTool("select");
    } else {
      setActiveTool(toolId);
      setPanelOpen(true);
    }
  };