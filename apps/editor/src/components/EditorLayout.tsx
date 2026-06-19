import { useEffect, useRef } from "react";
import { useEditorStore } from "../store/EditorStore";
import { LeftSidebar } from "./LeftSidebar";
import { TopActionBar } from "./TopActionBar";
import { RightPropertiesPanel } from "./RightPropertiesPanel";
import { CanvasViewport } from "./CanvasViewport";
import { LayersPanel } from "./LayersPanel";
import { CanvasErrorBoundary } from "./CanvasErrorBoundary";
import { supabase } from "../lib/supabase";

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

const LOCAL_TEMPLATES_CONFIG: Record<string, { width: number; height: number; title: string; category: string }> = {
  "yt-thumbnail": { width: 1280, height: 720, title: "Blank YouTube Thumbnail", category: "YouTube Thumbnail" },
  "yt-banner": { width: 2560, height: 1440, title: "Blank YouTube Banner", category: "YouTube Banner" },
  "youtube-thumbnail": { width: 1280, height: 720, title: "Blank YouTube Thumbnail", category: "YouTube Thumbnail" },
  "youtube-banner": { width: 2560, height: 1440, title: "Blank YouTube Banner", category: "YouTube Banner" },
  "discord-profile-banner": { width: 600, height: 240, title: "Blank Discord Profile Banner", category: "Discord Profile Banner" },
  "discord-server-banner": { width: 960, height: 540, title: "Blank Discord Server Banner", category: "Discord Server Banner" },
  "discord-pfp": { width: 1024, height: 1024, title: "Blank Discord PFP", category: "Discord PFP" },
  "twitter-header": { width: 1500, height: 500, title: "Blank Twitter Header", category: "Twitter Header" },
  "twitch-overlay": { width: 1920, height: 1080, title: "Blank Twitch Overlay", category: "Twitch Overlay" },
  "tiktok-bg": { width: 1080, height: 1920, title: "Blank TikTok Background", category: "TikTok Background" },
  "tiktok-background": { width: 1080, height: 1920, title: "Blank TikTok Background", category: "TikTok Background" },
  "insta-post": { width: 1080, height: 1080, title: "Blank Instagram Post", category: "Instagram Post" },
  "instagram-post": { width: 1080, height: 1080, title: "Blank Instagram Post", category: "Instagram Post" },
  "insta-story": { width: 1080, height: 1920, title: "Blank Instagram Story", category: "Instagram Story" },
  "instagram-story": { width: 1080, height: 1920, title: "Blank Instagram Story", category: "Instagram Story" }
};

const getLocalCategoryConfig = (id: string) => {
  const norm = id.toLowerCase().replace(/^(blank-)/, "").replace(/[^a-z0-9]/g, "");
  for (const [key, value] of Object.entries(LOCAL_TEMPLATES_CONFIG)) {
    const keyNorm = key.replace(/[^a-z0-9]/g, "");
    const catNorm = value.category.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (norm === keyNorm || norm === catNorm) {
      return value;
    }
  }
  return null;
};

export function EditorLayout() {
  const containerRef = useRef<HTMLDivElement>(null);
  const isPreloading = useEditorStore((state) => state.isPreloading);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);

  const setTemplateDetails = useEditorStore((state) => state.setTemplateDetails);
  const setElements = useEditorStore((state) => state.setElements);
  const setCanvasSize = useEditorStore((state) => state.setCanvasSize);

  useEffect(() => {
    async function initEditor() {
      const params = new URLSearchParams(window.location.search);
      const previewTemplate = params.get("previewTemplate");
      const templateId = params.get("template") || previewTemplate;

      let isAdminUser = false;
      let user = null;

      try {
        const { data: { session } } = await supabase.auth.getSession();
        user = session?.user ?? null;
        if (user) {
          const { data: profile } = await supabase
            .from("users_public")
            .select("role")
            .eq("id", user.id)
            .single();
          if (profile && (profile.role === "admin" || profile.role === "super_admin")) {
            isAdminUser = true;
          }
        }
      } catch (err) {
        console.warn("Failed to retrieve authentication / role status:", err);
      }

      if (templateId) {
        if (!isUuid(templateId)) {
          // Handle non-UUID template loading locally
          const match = getLocalCategoryConfig(templateId);
          if (match) {
            const { width: w, height: h, title: t, category: cat } = match;
            setCanvasSize(w, h);
            setTemplateDetails({
              id: templateId,
              title: t,
              category: cat,
              isAdmin: isAdminUser
            });
            setElements([
              {
                id: crypto.randomUUID(),
                type: "background_solid",
                name: "Background",
                x: 0,
                y: 0,
                width: w,
                height: h,
                rotation: 0,
                opacity: 1.0,
                zIndex: -999999,
                locked: true,
                visible: true,
                properties: { type: "solid", color: "#18181b" }
              },
              {
                id: crypto.randomUUID(),
                type: "text",
                name: "Heading",
                x: Math.round((w - Math.min(w * 0.8, 600)) / 2),
                y: Math.round((h - 100) / 2),
                width: Math.round(Math.min(w * 0.8, 600)),
                height: 100,
                rotation: 0,
                opacity: 1.0,
                zIndex: 0,
                locked: false,
                visible: true,
                properties: {
                  textContent: t,
                  textFont: "Outfit",
                  fontSize: 64,
                  fontColor: "#ffffff",
                  fontWeight: "bold",
                  align: "center",
                  textEffect: "none",
                  textAnimation: "none"
                }
              }
            ]);
          } else {
            // General non-UUID fallback
            const w = 1920;
            const h = 1080;
            setCanvasSize(w, h);
            setTemplateDetails({
              id: templateId,
              title: "Custom Design",
              category: "display",
              isAdmin: isAdminUser
            });
            setElements([
              {
                id: crypto.randomUUID(),
                type: "background_solid",
                name: "Background",
                x: 0,
                y: 0,
                width: w,
                height: h,
                rotation: 0,
                opacity: 1.0,
                zIndex: -999999,
                locked: true,
                visible: true,
                properties: { type: "solid", color: "#18181b" }
              },
              {
                id: crypto.randomUUID(),
                type: "text",
                name: "Heading",
                x: Math.round((w - Math.min(w * 0.8, 600)) / 2),
                y: Math.round((h - 100) / 2),
                width: Math.round(Math.min(w * 0.8, 600)),
                height: 100,
                rotation: 0,
                opacity: 1.0,
                zIndex: 0,
                locked: false,
                visible: true,
                properties: {
                  textContent: "Custom Design",
                  textFont: "Outfit",
                  fontSize: 64,
                  fontColor: "#ffffff",
                  fontWeight: "bold",
                  align: "center",
                  textEffect: "none",
                  textAnimation: "none"
                }
              }
            ]);
          }
        } else {
          // Fetch UUID template from Supabase
          try {
            const { data: template, error } = await supabase
              .from("templates")
              .select("*")
              .eq("id", templateId)
              .single();

            if (error) throw error;
            if (template) {
              setTemplateDetails({
                id: template.id,
                title: template.title,
                category: template.category || "display",
                isAdmin: isAdminUser
              });

              const canvas = template.canvas_json;
              if (canvas) {
                let layers = canvas.layers ? [...canvas.layers] : [];
                if (canvas.background) {
                  // Legacy migration
                  layers.unshift({
                    id: crypto.randomUUID(),
                    type: canvas.background.type === "shader" ? "background_shader" : 
                          canvas.background.type === "image" ? "background_image" :
                          canvas.background.type === "pattern" ? "background_pattern" : "background_solid",
                    name: "Background",
                    x: 0,
                    y: 0,
                    width: template.width,
                    height: template.height,
                    rotation: 0,
                    opacity: canvas.background.opacity ?? 1.0,
                    zIndex: -999999,
                    locked: true,
                    visible: true,
                    properties: { ...canvas.background }
                  });
                }
                setElements(layers);
              }
              setCanvasSize(template.width, template.height);
            }
          } catch (err) {
            console.error("Failed to load template from database:", err);
            if (templateId === "8c9c0c1b-f728-4ad0-bb2e-744043b44b82") {
              const w = 1024;
              const h = 1024;
              setCanvasSize(w, h);
              setTemplateDetails({
                id: templateId,
                title: "Plasma Vortex Charge",
                category: "Discord PFP",
                isAdmin: isAdminUser
              });
              setElements([
                {
                  id: "bg-0",
                  type: "background_solid",
                  name: "Background",
                  x: 0,
                  y: 0,
                  width: w,
                  height: h,
                  rotation: 0,
                  opacity: 1.0,
                  zIndex: -999999,
                  locked: true,
                  visible: true,
                  properties: { type: "solid", color: "#18181b" }
                },
                {
                  id: "bg-1",
                  type: "image",
                  name: "Vortex Backdrop",
                  x: 0,
                  y: 0,
                  width: 1024,
                  height: 1024,
                  rotation: 0,
                  opacity: 1.0,
                  zIndex: 0,
                  locked: false,
                  visible: true,
                  properties: { url: "/assets/dark_sky_background.png" }
                },
                {
                  id: "text-1",
                  type: "text",
                  name: "Plasma Vortex",
                  x: 112,
                  y: 462,
                  width: 800,
                  height: 100,
                  rotation: 0,
                  opacity: 1.0,
                  zIndex: 1,
                  locked: false,
                  visible: true,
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
            } else {
              setTemplateDetails({
                id: templateId,
                title: "Template Load Failed",
                category: "display",
                isAdmin: isAdminUser
              });
            }
          }
        }
      } else if (params.get("width") && params.get("height")) {
        const w = parseInt(params.get("width") || "", 10);
        const h = parseInt(params.get("height") || "", 10);
        const cat = params.get("category") || "display";
        const t = params.get("title") || `Blank ${cat}`;
        
        if (!isNaN(w) && !isNaN(h)) {
          setCanvasSize(w, h);
          setTemplateDetails({
            id: null,
            title: t,
            category: cat,
            isAdmin: isAdminUser
          });
          
          setElements([
            {
              id: crypto.randomUUID(),
              type: "background_solid",
              name: "Background",
              x: 0,
              y: 0,
              width: w,
              height: h,
              rotation: 0,
              opacity: 1.0,
              zIndex: -999999,
              locked: true,
              visible: true,
              properties: { type: "solid", color: "#18181b" }
            },
            {
              id: crypto.randomUUID(),
              type: "text",
              name: "Heading",
              x: Math.round((w - Math.min(w * 0.8, 600)) / 2),
              y: Math.round((h - 100) / 2),
              width: Math.round(Math.min(w * 0.8, 600)),
              height: 100,
              rotation: 0,
              opacity: 1.0,
              zIndex: 0,
              locked: false,
              visible: true,
              properties: {
                textContent: t,
                textFont: "Outfit",
                fontSize: 64,
                fontColor: "#ffffff",
                fontWeight: "bold",
                align: "center",
                textEffect: "none",
                textAnimation: "none"
              }
            }
          ]);
        } else {
          setTemplateDetails({
            id: null,
            title: "New Design",
            category: "display",
            isAdmin: isAdminUser
          });
        }
      } else {
        setTemplateDetails({
          id: null,
          title: "New Design",
          category: "display",
          isAdmin: isAdminUser
        });
      }
    }

    initEditor();
  }, [setTemplateDetails, setElements, setCanvasSize]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // Cmd+Z / Ctrl+Z
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [undo, redo]);

  const params = new URLSearchParams(window.location.search);
  const isPreview = !!params.get("previewTemplate");

  if (isPreview) {
    return (
      <div className="w-screen h-screen absolute inset-0 bg-black overflow-hidden z-[9999]">
        <CanvasErrorBoundary>
          <CanvasViewport />
        </CanvasErrorBoundary>
        {isPreloading && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
            <div className="flex flex-col items-center gap-4">
              <div className="w-12 h-12 border-4 border-t-white border-zinc-700 rounded-full animate-spin" />
              <span className="text-white text-xs font-mono tracking-widest uppercase">
                Loading Preview...
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex flex-col w-screen h-screen overflow-hidden bg-neutral-50 dark:bg-zinc-950 text-neutral-900 dark:text-zinc-100"
    >
      {/* Top Navigation Control bar */}
      <TopActionBar />

      {/* Main workspace splits */}
      <div className="flex flex-1 w-full overflow-hidden relative">
        <LeftSidebar />

        <div className="flex-1 flex flex-col relative h-full bg-zinc-100 dark:bg-zinc-900 overflow-hidden">
          {/* Main PixiJS rendering context container */}
          <CanvasErrorBoundary>
            <CanvasViewport />
          </CanvasErrorBoundary>

          {/* Lower dock housing Layer items lists */}
          <LayersPanel />
        </div>

        <RightPropertiesPanel />
      </div>

      {/* Loading Overlay */}
      {isPreloading && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="flex flex-col items-center gap-4">
            <div className="w-12 h-12 border-4 border-t-white border-zinc-700 rounded-full animate-spin" />
            <span className="text-white text-xs font-mono tracking-widest uppercase">
              Caching Graphics Engine Assets...
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
