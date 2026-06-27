"use client";
import { CINEMATIC_GLOW_GLSL, VORTEX_SEQUENCE_GLSL, CINEMATIC_GLOW_DEFAULT_UNIFORMS, VORTEX_SEQUENCE_DEFAULT_UNIFORMS } from "@imagerush/ui";

import React, { useState, useRef, useEffect } from "react";
import { MarketingProvider, useMarketing } from "../../context/MarketingContext";
import { 
  Eye, 
  X, 
  GoogleLogo
} from "@phosphor-icons/react";
import { Button } from "@imagerush/ui";
import { KeyboardFocusManager } from "../../lib/accessibility/KeyboardFocusManager";
import { supabase } from "../../lib/supabase";

interface TemplateItem {
  id: string;
  title: string;
  description: string;
  category: string;
  aspectRatio: string;
  sizeDesc: string;
  className: string;
  previewBg: string;
  isPremium: boolean;
  width: number;
  height: number;
  visibilityTier?: string;
  canvasJson: any;
  settings: {
    roughness: number;
    metalness: number;
    opacity: number;
    ior: number;
  };
}

const CATEGORIES = [
  { id: "all", label: "All Templates" },
  { id: "YouTube Thumbnail", label: "YouTube Thumbnail", width: 1280, height: 720, aspectRatio: "16:9" },
  { id: "YouTube Banner", label: "YouTube Banner", width: 2560, height: 1440, aspectRatio: "16:9" },
  { id: "Discord Profile Banner", label: "Discord Profile Banner", width: 600, height: 240, aspectRatio: "5:2" },
  { id: "Discord Server Banner", label: "Discord Server Banner", width: 960, height: 540, aspectRatio: "16:9" },
  { id: "Discord PFP", label: "Discord PFP", width: 1024, height: 1024, aspectRatio: "1:1" },
  { id: "Twitter Header", label: "Twitter Header", width: 1500, height: 500, aspectRatio: "3:1" },
  { id: "Twitch Overlay", label: "Twitch Overlay", width: 1920, height: 1080, aspectRatio: "16:9" },
  { id: "TikTok Background", label: "TikTok Background", width: 1080, height: 1920, aspectRatio: "9:16" },
  { id: "Instagram Post", label: "Instagram Post", width: 1080, height: 1080, aspectRatio: "1:1" },
  { id: "Instagram Story", label: "Instagram Story", width: 1080, height: 1920, aspectRatio: "9:16" }
];

const CATEGORY_CONFIG: Record<string, { width: number; height: number; aspectRatio: string }> = {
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

const FALLBACK_TEMPLATES: TemplateItem[] = [
  {
    id: "8c9c0c1b-f728-4ad0-bb2e-744043b44b82",
    title: "Plasma Vortex Charge",
    description: "High energy animated plasma vortex banner.",
    category: "Discord PFP",
    width: 1024,
    height: 1024,
    aspectRatio: "1/1",
    sizeDesc: "1024 x 1024 (1:1)",
    className: "md:col-span-1 md:row-span-1",
    previewBg: "bg-zinc-950",
    isPremium: false,
    visibilityTier: "all",
    settings: {
      roughness: 0.1,
      metalness: 0.5,
      opacity: 0.8,
      ior: 1.2
    },
    canvasJson: {
      layers: [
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
      ],
      version: "1.0.0"
    }
  }
];

// Standalone dynamic PixiJS Preview Card component
// Standalone dynamic PixiJS Preview Card component
const PixiPreviewCard = ({ canvasJson, width, height, title: _title, capResolution = true }: { canvasJson: any; width: number; height: number; title: string; capResolution?: boolean }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  const originalWidth = width || 1280;
  const originalHeight = height || 720;
  const renderWidth = capResolution ? Math.min(originalWidth, 480) : originalWidth;
  const renderHeight = capResolution ? renderWidth * (originalHeight / originalWidth) : originalHeight;
  const scale = renderWidth / originalWidth;

  useEffect(() => {
    if (!containerRef.current) return;
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      setIsVisible(entry.isIntersecting);
    }, { rootMargin: "400px" });
    visibilityObserver.observe(containerRef.current);
    return () => visibilityObserver.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || typeof window === "undefined" || !containerRef.current) return;

    let app: any;
    let observer: IntersectionObserver;
    
    const runPixi = async () => {
      const PIXI = await import("pixi.js");
      
      // Removed unused hexToRgbArray

          class CinematicGlowFilter extends PIXI.Filter {
            constructor() {
              super(undefined, CINEMATIC_GLOW_GLSL, { ...CINEMATIC_GLOW_DEFAULT_UNIFORMS });
              this.padding = 600;
            }
          }

          class VortexSequenceFilter extends PIXI.Filter {
            constructor() {
              super(undefined, VORTEX_SEQUENCE_GLSL, { ...VORTEX_SEQUENCE_DEFAULT_UNIFORMS });
              this.padding = 600;
            }
          }

      try {
        app = new PIXI.Application({
          width: renderWidth,
          height: renderHeight,
          antialias: true,
          backgroundAlpha: 1.0,
          backgroundColor: 0x0f051d,
        });
        app.stage.scale.set(scale);
        app.view.style.width = '100%';
        app.view.style.height = '100%';
        app.view.style.objectFit = 'cover';
        containerRef.current!.appendChild(app.view);
      } catch (err) {
        console.warn("WebGL Context Limit Reached, skipping render", err);
        return;
      }

      const layers = canvasJson?.layers || [];
      const background = canvasJson?.background || {};

      // Draw top-level background object (supports solid, shader, image)
      if (background.type === "solid") {
        const bgGraphics = new PIXI.Graphics();
        const hexColor = background.color ? parseInt(background.color.replace("#", "0x")) : 0x0f051d;
        bgGraphics.beginFill(hexColor);
        bgGraphics.drawRect(0, 0, originalWidth, originalHeight);
        bgGraphics.endFill();
        app.stage.addChild(bgGraphics);
      } else if (background.type === "shader") {
        const bgGraphics = new PIXI.Graphics();
        bgGraphics.beginFill(0x0f051d);
        bgGraphics.drawRect(0, 0, originalWidth, originalHeight);
        bgGraphics.endFill();
        app.stage.addChild(bgGraphics);

        const center = new PIXI.Graphics();
        center.beginFill(0x3B82F6, 0.3);
        center.drawCircle(0, 0, originalWidth ? originalWidth * 0.25 : 300);
        center.endFill();
        center.x = originalWidth / 2;
        center.y = originalHeight / 2;
        app.stage.addChild(center);

        let elapsed = 0;
        app.ticker.add((delta: number) => {
          if (background.animated !== false) {
            elapsed += delta * 0.02 * (background.speed || 1.0);
            center.scale.set(1 + Math.sin(elapsed) * 0.15);
            center.alpha = 0.3 + Math.cos(elapsed) * 0.1;
          }
        });
      } else if (background.type === "image" && background.url) {
        try {
          const texture = PIXI.Texture.from(background.url);
          const bgSprite = new PIXI.Sprite(texture);
          bgSprite.width = originalWidth;
          bgSprite.height = originalHeight;
          app.stage.addChild(bgSprite);
        } catch (e) {
          console.warn("Failed to load background texture", e);
        }
      }

      // Draw layers (text, shape, image-type layers)
      for (const layer of layers) {
        if (!layer.visible) continue;

        if (layer.type === "image") {
          // Image layers (backgrounds stored as layers, e.g. FALLBACK_TEMPLATES)
          const url = layer.properties?.url || layer.url;
          if (url) {
            try {
              const texture = PIXI.Texture.from(url);
              const sprite = new PIXI.Sprite(texture);
              sprite.width = layer.width || originalWidth;
              sprite.height = layer.height || originalHeight;
              sprite.x = layer.x || 0;
              sprite.y = layer.y || 0;
              sprite.alpha = layer.opacity !== undefined ? layer.opacity : 1.0;
              app.stage.addChild(sprite);
            } catch (e) {
              console.warn("Failed to load image layer", e);
            }
          }
        } else if (layer.type === "text") {
          const props = layer.properties || {};
          const textContent = props.textContent || props.text || "";
          const color = props.fontColor || props.fill || "#ffffff";
          const fontFamily = props.textFont || props.fontFamily || "sans-serif";
          // Use props.fontSize first; fall back to layer.height only if unset
          const fontSize = props.fontSize || layer.height || 48;
          
          const container = new PIXI.Container();
          container.x = layer.x + (layer.width / 2);
          container.y = layer.y + (layer.height / 2);
          container.rotation = (layer.rotation * Math.PI) / 180;
          container.alpha = layer.opacity !== undefined ? layer.opacity : 1.0;

          const text = new PIXI.Text(textContent, {
            fontFamily,
            fontSize,
            fill: color,
            align: props.align || "center",
            fontWeight: props.fontWeight || "normal"
          });
          text.anchor.set(0.5);
          text.x = 0;
          text.y = 0;

          const effect = props.textEffect || props.shaderEffect || "none";
          const extColor = props.extrusionColor || props.effectColor || "#4f46e5";
          const depth = props.extrusionDepth !== undefined ? props.extrusionDepth : 5;

          if (effect === "3d_extrude") {
            const extStyle = new PIXI.TextStyle({
              fontFamily,
              fontSize,
              fill: extColor,
              fontWeight: props.fontWeight || "normal",
              align: props.align || "center",
            });
            for (let i = depth; i > 0; i--) {
              const layerText = new PIXI.Text(textContent, extStyle);
              layerText.anchor.set(0.5);
              layerText.x = i * 0.7;
              layerText.y = i * 0.7;
              container.addChild(layerText);
            }
          }

          container.addChild(text);
          app.stage.addChild(container);

          const elementFilters: any[] = [];
          const animation = props.textAnimation || "none";

          if (effect !== "none" && effect !== "3d_extrude") {
            let filter;
            if (effect === "cinematic_glow") filter = new CinematicGlowFilter();
            if (filter) {
              filter.uniforms.uSpeed = props.animationConfig?.speed ?? 1.0;
              filter.uniforms.uTime = 0;
              elementFilters.push(filter);
            }
          }

          if (animation !== "none") {
            let filter;
            if (animation === "vortex_cinematic_sequence") filter = new VortexSequenceFilter();
            if (filter) {
              filter.uniforms.uSpeed = props.animationConfig?.speed ?? 1.0;
              filter.uniforms.uTime = 0;
              if (props.animationConfig?.scenes) {
                filter.uniforms.uTrailsEnabled = props.animationConfig.scenes.trails?.enabled ?? true;
                filter.uniforms.uTrailsDuration = props.animationConfig.scenes.trails?.duration ?? 1.0;
                filter.uniforms.uShatterEnabled = props.animationConfig.scenes.shatter?.enabled ?? true;
                filter.uniforms.uShatterDuration = props.animationConfig.scenes.shatter?.duration ?? 1.0;
                filter.uniforms.uVortexEnabled = props.animationConfig.scenes.vortex?.enabled ?? true;
                filter.uniforms.uVortexDuration = props.animationConfig.scenes.vortex?.duration ?? 0.5;
                filter.uniforms.uRevealEnabled = props.animationConfig.scenes.reveal?.enabled ?? true;
                filter.uniforms.uRevealDuration = props.animationConfig.scenes.reveal?.duration ?? 0.5;
              }
              elementFilters.push(filter);
            }
          }

          if (elementFilters.length > 0) {
            container.filters = elementFilters;
          }
        } else if (layer.type === "shape") {
          const graphics = new PIXI.Graphics();
          const fill = layer.properties?.fill ? parseInt(layer.properties.fill.replace("#", "0x")) : 0xffffff;
          graphics.beginFill(fill, layer.opacity);
          if (layer.properties?.shape === "circle") {
            graphics.drawCircle(layer.width / 2, layer.height / 2, Math.min(layer.width, layer.height) / 2);
          } else {
            graphics.drawRect(0, 0, layer.width, layer.height);
          }
          graphics.endFill();
          graphics.pivot.set(layer.width / 2, layer.height / 2);
          graphics.x = layer.x + (layer.width / 2);
          graphics.y = layer.y + (layer.height / 2);
          graphics.rotation = (layer.rotation * Math.PI) / 180;
          app.stage.addChild(graphics);
        }
      }

      // Ticker to update filter time - recurse into containers
      let timeAccumulator = 0;
      const updateFilters = (displayObject: any) => {
        if (displayObject.filters) {
          displayObject.filters.forEach((filter: any) => {
            if (filter.uniforms && "uTime" in filter.uniforms) {
              filter.uniforms.uTime = timeAccumulator;
            }
          });
        }
        if (displayObject.children) {
          displayObject.children.forEach(updateFilters);
        }
      };
      app.ticker.add((delta: number) => {
        timeAccumulator += delta / 60.0;
        updateFilters(app.stage);
      });

      // Observer to pause and start loops safely
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              app.start();
            } else {
              app.stop();
            }
          });
        },
        { threshold: 0.0 }
      );
      
      if (containerRef.current) {
        observer.observe(containerRef.current);
      }
    };

    runPixi();

    return () => {
      if (observer) observer.disconnect();
      if (app) {
        try {
          if (app.renderer && app.renderer.gl) {
            const ext = app.renderer.gl.getExtension('WEBGL_lose_context');
            if (ext) ext.loseContext();
          }
        } catch (e) {
          // ignore
        }
        if (app.view && app.view.parentNode) {
          app.view.parentNode.removeChild(app.view);
        }
        app.destroy(true, { children: true });
      }
    };
  }, [canvasJson, width, height, isVisible, capResolution]);

  const aspect = width && height ? width / height : 16 / 9;
  return (
    <div 
      ref={containerRef} 
      role="img"
      aria-label="Template canvas preview"
      className="w-full h-full relative overflow-hidden rounded-2xl border border-[#1d1d20]" 
      style={{ aspectRatio: aspect }} 
    />
  );
};

function MarketplaceInner() {
  const { openOnboarding, user, subscription, profile, signInWithGoogle } = useMarketing();
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTpl, setSelectedTpl] = useState<TemplateItem | null>(null);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 3;

  // Modal display states
  const [isFullScreenPreview, setIsFullScreenPreview] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Upgrade state variables
  const [selectedTier, setSelectedTier] = useState<"pro" | "ultra">("pro");
  const [cardNumber, setCardNumber] = useState("");
  const [cvc, setCvc] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

  // Determine user tier role
  const isPro = subscription?.status === "active" || profile?.role === "admin" || profile?.role === "super_admin";

  // Fetch templates dynamically from Supabase 'templates' table
  useEffect(() => {
    async function loadTemplates() {
      try {
        const { data, error } = await supabase
          .from("templates")
          .select("*")
          .eq("is_public", true);

        if (error) throw error;

        if (data && data.length > 0) {
          const mapped = data.map((dbTpl: any) => {
            const settings = dbTpl.settings || {};
            const category = dbTpl.category || "YouTube Thumbnail";
            return {
              id: dbTpl.id,
              title: dbTpl.title,
              description: dbTpl.description || "",
              category: category,
              aspectRatio: dbTpl.aspect_ratio || "16:9",
              sizeDesc: `${dbTpl.width} x ${dbTpl.height} (${dbTpl.aspect_ratio || "16:9"})`,
              className: "md:col-span-1 md:row-span-1",
              previewBg: "bg-zinc-950",
              isPremium: dbTpl.visibility_tier === "premium",
              width: dbTpl.width,
              height: dbTpl.height,
              canvasJson: dbTpl.canvas_json,
              settings: {
                roughness: typeof settings.roughness === "number" ? settings.roughness : 0.1,
                metalness: typeof settings.metalness === "number" ? settings.metalness : 0.5,
                opacity: typeof settings.opacity === "number" ? settings.opacity : 0.8,
                ior: typeof settings.ior === "number" ? settings.ior : 1.2
              }
            };
          });
          setTemplates(mapped);
        } else {
          setTemplates(FALLBACK_TEMPLATES);
        }
      } catch (err) {
        console.error("Database query failed, falling back to static structures:", err);
        setTemplates(FALLBACK_TEMPLATES);
      } finally {
        setLoading(false);
      }
    }
    loadTemplates();
  }, []);

  // Load category from query parameters on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const categoryParam = params.get("category");
      if (categoryParam) {
        const exists = CATEGORIES.some(c => c.id === categoryParam);
        if (exists) {
          setActiveCategory(categoryParam);
        }
      }
    }
  }, []);

  // Reset pagination to page 1 when category changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory]);


  const modalRef = useRef<HTMLDivElement>(null);
  const lastActiveElementRef = useRef<HTMLElement | null>(null);

  const isModalOpen = !!((selectedTpl && isFullScreenPreview) || showAuthModal || showUpgradeModal);

  useEffect(() => {
    if (!isModalOpen) {
      if (lastActiveElementRef.current) {
        lastActiveElementRef.current.focus();
        lastActiveElementRef.current = null;
      }
      return;
    }

    lastActiveElementRef.current = document.activeElement as HTMLElement;

    const timeoutId = setTimeout(() => {
      if (modalRef.current) {
        const focusManager = new KeyboardFocusManager(modalRef.current);
        focusManager.setInitialFocus();
      }
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Tab" && modalRef.current) {
        const focusManager = new KeyboardFocusManager(modalRef.current);
        focusManager.handleTabKey(e);
      }
      if (e.key === "Escape") {
        setIsFullScreenPreview(false);
        setShowAuthModal(false);
        setShowUpgradeModal(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isModalOpen]);

  const openFullScreenPreview = (tpl: TemplateItem) => {
    setSelectedTpl(tpl);
    setIsFullScreenPreview(true);
  };

  const handleLaunchWorkspace = (tpl: TemplateItem) => {
    // 1. Check if authenticated
    if (!user) {
      alert("Please create an account first");
      setShowAuthModal(true);
      return;
    }

    // 2. Check if free tier on premium template
    if (tpl.isPremium && !isPro) {
      alert("Please upgrade to a PRO or ULTRA plan");
      setShowUpgradeModal(true);
      return;
    }

    // 3. Launch editor workspace
    let editorUrl = process.env.NEXT_PUBLIC_EDITOR_URL;
    if (!editorUrl && typeof window !== "undefined") {
      const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
      editorUrl = isLocal ? `http://${window.location.hostname}:3001` : window.location.origin;
    }

    // If blank template, load size query params
    if (tpl.id.startsWith("blank-")) {
      window.location.href = `${editorUrl}?width=${tpl.width}&height=${tpl.height}&category=${encodeURIComponent(tpl.category)}&title=${encodeURIComponent(tpl.title)}`;
    } else {
      window.location.href = `${editorUrl}?template=${tpl.id}`;
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleUpgradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBillingLoading(true);
    setBillingError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setBillingError("You must be logged in to upgrade.");
        setBillingLoading(false);
        return;
      }

      if (!cardNumber || !cvc) {
        setBillingError("Card number and CVC are required.");
        setBillingLoading(false);
        return;
      }

      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";