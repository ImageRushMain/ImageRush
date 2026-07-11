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
    let active = true;
    
    const runPixi = async () => {
      const PIXI = await import("pixi.js");
      if (!active) return;
      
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
          const url = background.url;
          const isSameOrigin = url.startsWith('/') || (typeof window !== 'undefined' && url.includes(window.location.host));
          const options = isSameOrigin ? {
            resourceOptions: { crossOrigin: 'use-credentials' },
            crossorigin: 'use-credentials'
          } : undefined;
          const texture = PIXI.Texture.from(url, options);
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
              const isSameOrigin = url.startsWith('/') || (typeof window !== 'undefined' && url.includes(window.location.host));
              const options = isSameOrigin ? {
                resourceOptions: { crossOrigin: 'use-credentials' },
                crossorigin: 'use-credentials'
              } : undefined;
              const texture = PIXI.Texture.from(url, options);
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
      active = false;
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
    const editorUrl = process.env.NEXT_PUBLIC_EDITOR_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3001" : "https://editor.imagerush.com");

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
      const response = await fetch(`${apiBase}/billing/mock-pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          tier: selectedTier,
          cardDetails: {
            cardNumber,
            cvc
          }
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setBillingError(result.error?.message || result.error || result.message || "Failed to process payment upgrade.");
      } else {
        setShowUpgradeModal(false);
        showToast(`Successfully upgraded to ${selectedTier.toUpperCase()} tier!`);
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    } catch (err: any) {
      setBillingError(err.message || "An unexpected error occurred during upgrade.");
    } finally {
      setBillingLoading(false);
    }
  };

  // Helper to construct blank template fallback cards
  const getBlankTemplate = (category: string): TemplateItem => {
    const config = CATEGORY_CONFIG[category] || { width: 1920, height: 1080, aspectRatio: "16:9" };
    return {
      id: `blank-${category.toLowerCase().replace(/\s+/g, "-")}`,
      title: `Blank ${category}`,
      description: `Start a blank canvas for ${category} with exactly ${config.width}x${config.height} dimensions.`,
      category: category,
      aspectRatio: config.aspectRatio,
      sizeDesc: `${config.width} x ${config.height}`,
      className: "md:col-span-1 md:row-span-1",
      previewBg: "bg-zinc-950",
      isPremium: false,
      width: config.width,
      height: config.height,
      canvasJson: {
        layers: [
          {
            id: "blank-text",
            type: "text",
            x: Math.floor(config.width * 0.1),
            y: Math.floor(config.height * 0.45),
            width: Math.floor(config.width * 0.8),
            height: Math.floor(config.height * 0.1),
            rotation: 0,
            opacity: 1,
            visible: true,
            properties: {
              textContent: `BLANK ${category.toUpperCase()}`,
              fontColor: "#a1a1aa",
              textFont: "Outfit",
              fontSize: Math.floor(config.height * 0.08)
            }
          }
        ],
        background: {
          type: "solid",
          color: "#18181b"
        }
      },
      settings: { roughness: 0.1, metalness: 0.1, opacity: 1.0, ior: 1.0 }
    };
  };

  // Filter templates by category and search query
  const filteredTemplates = templates.filter((tpl) => {
    const matchesCategory = activeCategory === "all" || tpl.category.toLowerCase() === activeCategory.toLowerCase();
    const matchesSearch = 
      tpl.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tpl.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tpl.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Decide if we display templates or blank fallback card
  const displayTemplates = filteredTemplates.length === 0 && activeCategory !== "all"
    ? [getBlankTemplate(activeCategory)]
    : filteredTemplates;

  // Pagination calculations
  const totalPages = Math.ceil(displayTemplates.length / ITEMS_PER_PAGE);
  const paginatedTemplates = displayTemplates.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="w-full min-h-[100dvh] bg-bone dark:bg-[#09090b] text-neutral-primary dark:text-[#f5f5f5] transition-colors duration-500 pb-24 pt-32 px-6 md:px-12 relative">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 px-5 py-3 rounded-xl bg-cyan-900 border border-cyan-400 text-cyan-100 text-xs font-mono shadow-neon z-[100] animate-bounce">
          {toastMessage}
        </div>
      )}

      {/* Page Header */}
      <header className="max-w-6xl mx-auto flex flex-col gap-4 mb-12">
        <div>
          <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#3B82F6] font-semibold">Templates Marketplace</span>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight mt-1 font-display text-white">
            Template Marketplace.
          </h1>
        </div>
        <p className="text-base md:text-lg text-zinc-400 max-w-2xl">
          Explore ready-to-render layouts and custom social dimensions. Click Full Screen Preview or Launch directly in Workspace.
        </p>
      </header>

      {/* Search Input Bar */}
      <section className="max-w-6xl mx-auto mb-8">
        <div className="relative w-full max-w-lg">
          <label htmlFor="marketplace-search-input" className="sr-only">Search templates</label>
          <input
            id="marketplace-search-input"
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full px-5 py-3 pl-12 rounded-2xl text-xs bg-[#111113] border border-[#1d1d20] focus:border-[#3B82F6] focus:outline-none text-zinc-100 placeholder-zinc-500 font-mono transition-all"
          />
          <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">
            🔎
          </div>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </section>

      {/* Categories Filter Bar */}
      <section className="max-w-6xl mx-auto mb-10 flex items-center gap-2.5 overflow-x-auto pb-3 scrollbar-thin scrollbar-thumb-zinc-800 max-w-full">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            aria-pressed={activeCategory === cat.id}
            onClick={() => {
              setActiveCategory(cat.id);
              if (typeof window !== "undefined") {
                const url = new URL(window.location.href);
                if (cat.id === "all") {
                  url.searchParams.delete("category");
                } else {
                  url.searchParams.set("category", cat.id);
                }
                window.history.pushState({}, "", url.toString());
              }
            }}
            className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-xs font-mono border transition-all focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none ${
              activeCategory === cat.id
                ? "bg-[#3B82F6] text-white border-transparent shadow-md"
                : "bg-[#111113] border-[#1d1d20] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
            }`}
          >
            <span>{cat.label}</span>
          </button>
        ))}
      </section>

      {/* Bento Grid */}
      <main className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-24 flex flex-col items-center justify-center gap-4 text-zinc-500">
            <div className="w-10 h-10 border-4 border-t-[#3B82F6] border-zinc-800 rounded-full animate-spin" />
            <span className="font-mono text-xs uppercase tracking-widest">Loading templates...</span>
          </div>
        ) : paginatedTemplates.length === 0 ? (
          <div className="col-span-full py-24 text-center border border-dashed border-zinc-800 rounded-3xl bg-[#111113]/30">
            <p className="font-mono text-sm text-zinc-500">No templates found matching your query.</p>
          </div>
        ) : paginatedTemplates.map((tpl) => (
          <div
            key={tpl.id}
            className={`group flex flex-col justify-between border border-[#1d1d20] rounded-[2.5rem] bg-[#111113] p-8 min-h-[360px] transition-all duration-350 hover:border-zinc-700 hover:shadow-diffuse-lg hover:-translate-y-[2px] ${tpl.className}`}
          >
            <div className="flex justify-between items-start gap-4">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-mono tracking-widest text-[#3B82F6] uppercase">{tpl.category}</span>
                  {tpl.isPremium && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[8px] font-mono uppercase border border-amber-500/20">
                      Pro
                    </span>
                  )}
                </div>
                <h3 className="text-2xl font-bold tracking-tight text-white mt-1.5 font-display">
                  {tpl.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => openFullScreenPreview(tpl)}
                aria-label={`Preview template ${tpl.title}`}
                className="w-8 h-8 rounded-full border border-[#1d1d20] bg-zinc-900/50 flex items-center justify-center text-zinc-400 hover:text-[#3B82F6] hover:border-[#3B82F6]/50 focus-visible:ring-2 focus-visible:ring-[#3B82F6] focus-visible:outline-none transition-colors"
              >
                <Eye size={14} aria-hidden="true" />
              </button>
            </div>

            {/* strictly text + bg only PixiJS canvas preview container */}
            <div 
              className="w-full mt-4 overflow-hidden rounded-2xl relative flex items-center justify-center bg-zinc-900/50 p-2" 
              style={{ aspectRatio: tpl.aspectRatio.replace(':', '/') }}
            >
              <div className="relative w-full h-full shadow-md">
                <PixiPreviewCard 
                  canvasJson={tpl.canvasJson}
                  width={tpl.width}
                  height={tpl.height}
                  title={tpl.title}
                />
              </div>
            </div>

            {/* Action Buttons for marketplace card */}
            <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-[#1d1d20]">
              <div className="flex justify-between items-center mb-1">
                <span className="text-zinc-500 font-mono text-[9px]">{tpl.aspectRatio} Aspect</span>
                <span className="text-zinc-500 font-mono text-[9px]">{tpl.sizeDesc}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTpl(tpl);
                    setIsFullScreenPreview(true);
                  }}
                  className="px-2.5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-[#1d1d20] hover:border-zinc-700 text-zinc-300 hover:text-white rounded-xl text-[10px] font-mono font-bold transition-all text-center"
                >
                  Full Screen Preview
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleLaunchWorkspace(tpl);
                  }}
                  className="px-2.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-[10px] font-mono font-bold transition-all text-center shadow-md shadow-indigo-650/10"
                >
                  Launch Workspace
                </button>
              </div>
            </div>
          </div>
        ))}
      </main>

      {/* Pagination Controls */}
      {!loading && totalPages > 1 && (
        <section className="max-w-6xl mx-auto flex items-center justify-center gap-4 mt-10">
          <button
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            aria-label="Previous page"
            className="px-4 py-2 text-xs font-mono border border-[#1d1d20] bg-[#111113] hover:border-zinc-700 text-zinc-400 hover:text-white rounded-full transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <span aria-hidden="true">&lt;</span> Previous
          </button>
          <span className="text-xs font-mono text-zinc-400">
            Page {currentPage} of {totalPages}
          </span>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            aria-label="Next page"
            className="px-4 py-2 text-xs font-mono border border-[#1d1d20] bg-[#111113] hover:border-zinc-700 text-zinc-400 hover:text-white rounded-full transition-all disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next <span aria-hidden="true">&gt;</span>
          </button>
        </section>
      )}

      {/* Full Screen Animated Preview Modal */}
      {selectedTpl && isFullScreenPreview && (
        <div 
          ref={modalRef} 
          role="dialog" 
          aria-modal="true" 
          aria-label={`Full screen preview of ${selectedTpl.title}`}
          className="fixed inset-0 w-full h-full flex items-center justify-center z-[80] bg-black"
        >
          <button
            onClick={() => setIsFullScreenPreview(false)}
            className="absolute top-8 right-8 w-12 h-12 rounded-full bg-zinc-900 border border-[#1d1d20] text-white hover:bg-zinc-800 flex items-center justify-center z-[90] cursor-pointer"
            title="Exit Full Screen"
            aria-label="Close preview"
          >
            <X size={20} aria-hidden="true" />
          </button>

          <div className="w-full h-full flex items-center justify-center p-12">
            <div className="relative flex items-center justify-center w-full h-full">
              <div style={{ aspectRatio: selectedTpl.aspectRatio.replace(':', '/'), maxHeight: "100%", maxWidth: "100%" }} className="w-full relative shadow-[0_0_50px_rgba(0,0,0,0.8)] rounded-3xl overflow-hidden">
                <PixiPreviewCard 
                  canvasJson={selectedTpl.canvasJson}
                  width={selectedTpl.width}
                  height={selectedTpl.height}
                  title={selectedTpl.title}
                  capResolution={false}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authentication Required Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 w-full h-full flex items-center justify-center z-[90] p-6">
          <div
            onClick={() => setShowAuthModal(false)}
            aria-hidden="true"
            className="absolute inset-0 bg-black/80 backdrop-blur-md"
          />

          <div 
            ref={modalRef} 
            role="dialog" 
            aria-modal="true" 
            aria-labelledby="auth-modal-title" 
            className="relative w-full max-w-md bg-[#0c0c0e] border border-[#1d1d20] rounded-[2rem] p-8 shadow-2xl z-10 text-center"
          >
            <button
              onClick={() => setShowAuthModal(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-zinc-900 border border-[#1d1d20] flex items-center justify-center text-zinc-400 hover:text-white"
              aria-label="Close authentication modal"
            >
              <X size={14} aria-hidden="true" />
            </button>

            <div className="w-14 h-14 rounded-full bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-6 text-xl">
              🔒
            </div>

            <h3 id="auth-modal-title" className="text-xl font-bold tracking-tight text-white font-display mb-2">
              Authentication Required
            </h3>
            <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
              Please create an account or sign in to launch your custom sandbox workspace.
            </p>

            <div className="flex flex-col gap-3">
              <Button
                variant="primary"
                onClick={async () => {
                  setShowAuthModal(false);
                  try {
                    if (typeof window !== "undefined") {
                      sessionStorage.setItem("imagerush_auth_return_to", "/marketplace");
                    }
                    await signInWithGoogle();
                  } catch (err: any) {
                    alert(err?.message || "Google sign-in failed. Please try again.");
                  }
                }}
                className="w-full gap-2.5 justify-center py-3 rounded-xl font-semibold text-xs text-white"
              >
                <GoogleLogo size={14} weight="bold" />
                <span>Continue with Google</span>
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setShowAuthModal(false);
                  openOnboarding();
                }}
                className="w-full justify-center py-3 rounded-xl text-xs bg-zinc-900 border border-[#1d1d20] text-zinc-350 hover:text-white"
              >
                Create Email Account Wizard
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Billing Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 w-full h-full flex items-center justify-center z-[90] p-6">
          <div
            onClick={() => setShowUpgradeModal(false)}
            aria-hidden="true"
            className="absolute inset-0 bg-black/85 backdrop-blur-md"
          />

          <div 
            ref={modalRef} 
            role="dialog" 
            aria-modal="true" 
            aria-labelledby="upgrade-modal-title" 
            className="relative w-full max-w-lg bg-[#0c0c0e] border border-[#3b82f6]/40 rounded-[2.5rem] p-8 shadow-neon z-10 overflow-hidden text-[#f5f5f5]"
          >
            <div className="absolute top-0 right-0 px-5 py-1.5 bg-[#3b82f6] text-white rounded-bl-2xl text-[8px] font-mono tracking-widest uppercase">
              Premium Upgrade
            </div>

            <button
              onClick={() => setShowUpgradeModal(false)}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-zinc-900 border border-[#1d1d20] flex items-center justify-center text-zinc-400 hover:text-white"
              aria-label="Close upgrade modal"
            >
              <X size={14} aria-hidden="true" />
            </button>

            <div className="w-14 h-14 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/20 text-[#3B82F6] flex items-center justify-center mx-auto mb-4 text-xl">
              ⭐️
            </div>

            <h3 id="upgrade-modal-title" className="text-2xl font-black text-center tracking-tight text-white font-display mb-1">
              Unlock Professional Studio
            </h3>
            <p className="text-xs text-zinc-400 text-center mb-6 max-w-xs mx-auto">
              Choose your tier and enter simulated card details to upgrade.
            </p>

            <form onSubmit={handleUpgradeSubmit} className="flex flex-col gap-4">
              {/* Tier Toggle */}
              <div className="grid grid-cols-2 gap-3 p-1 bg-[#111113] border border-[#1d1d20] rounded-xl">
                <button
                  type="button"
                  onClick={() => setSelectedTier("pro")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    selectedTier === "pro"
                      ? "bg-[#3b82f6] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Pro ($1/mo)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTier("ultra")}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${
                    selectedTier === "ultra"
                      ? "bg-[#3b82f6] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Ultra ($3/mo)
                </button>
              </div>

              {/* Tier Benefits */}
              <div className="bg-[#111113] border border-[#1d1d20] rounded-xl p-3.5 text-xs text-zinc-400">
                {selectedTier === "pro" ? (
                  <div className="flex flex-col gap-1.5">
                    <span className="font-bold text-white block">Pro Tier Perks:</span>
                    <span>• 125 CR daily allowance refills</span>
                    <span>• Access all premium template presets</span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <span className="font-bold text-white block">Ultra Tier Perks:</span>
                    <span>• 400 CR daily allowance refills</span>
                    <span>• Access all premium template presets + priority rendering</span>
                  </div>
                )}
              </div>

              {/* Card Inputs */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="card-holder" className="text-[10px] font-mono text-zinc-500 uppercase">Cardholder Name</label>
                  <input
                    id="card-holder"
                    type="text"
                    required
                    placeholder="Jane Doe"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="card-number" className="text-[10px] font-mono text-zinc-500 uppercase">Card Number</label>
                  <input
                    id="card-number"
                    type="text"
                    required
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="card-expiry" className="text-[10px] font-mono text-zinc-500 uppercase">Expiry Date</label>
                    <input
                      id="card-expiry"
                      type="text"
                      required
                      placeholder="MM/YY"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="card-cvc" className="text-[10px] font-mono text-zinc-500 uppercase">CVC</label>
                    <input
                      id="card-cvc"
                      type="text"
                      required
                      placeholder="123"
                      value={cvc}
                      onChange={(e) => setCvc(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600"
                    />
                  </div>
                </div>
              </div>

              {billingError && (
                <div className="text-xs text-red-400 font-mono mt-1">
                  ⚠️ {billingError}
                </div>
              )}

              <div className="flex flex-col gap-2 mt-2">
                <Button
                  type="submit"
                  disabled={billingLoading}
                  className="w-full justify-center py-3 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50"
                >
                  {billingLoading ? "Processing payment..." : `Upgrade to ${selectedTier === "pro" ? "Pro ($1/mo)" : "Ultra ($3/mo)"}`}
                </Button>
                <button
                  type="button"
                  onClick={() => setShowUpgradeModal(false)}
                  className="w-full text-xs text-zinc-500 hover:text-zinc-400 font-semibold py-1.5"
                >
                  Cancel and return
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

export default function MarketplacePage() {
  return (
    <MarketingProvider>
      <MarketplaceInner />
    </MarketingProvider>
  );
}
