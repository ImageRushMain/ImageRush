"use client";
import { CINEMATIC_GLOW_GLSL, VORTEX_SEQUENCE_GLSL, CINEMATIC_GLOW_DEFAULT_UNIFORMS, VORTEX_SEQUENCE_DEFAULT_UNIFORMS } from "@imagerush/ui";

import React, { useState, useEffect, useRef } from "react";
import { MarketingProvider, useMarketing } from "../context/MarketingContext";
import { LazySceneWrapper } from "../components/3d/LazySceneWrapper";
import { HeroContent } from "../components/hero/HeroContent";
import { OnboardingButton } from "../components/buttons/OnboardingButton";
import { Card, Button } from "@imagerush/ui";
import { 
  Sparkle, 
  Sliders, 
  Clock, 
  ArrowRight, 
  MonitorPlay,
  X
} from "@phosphor-icons/react";
import { supabase } from "../lib/supabase";

// Standalone dynamic PixiJS Preview Card component for the marquee
const PixiPreviewCard = ({ canvasJson, width, height, capResolution = true }: { canvasJson: any; width: number; height: number; capResolution?: boolean }) => {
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

      // Draw top-level background object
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

      // Draw layers (text, shape, and image-type layers)
      for (const layer of layers) {
        if (!layer.visible) continue;

        if (layer.type === "image") {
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

      // Observer to pause and start loops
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
        { threshold: 0.05 }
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
    <div ref={containerRef} className="w-full h-full relative overflow-hidden rounded-2xl border border-[#1d1d20]" style={{ aspectRatio: aspect }} />
  );
};

const CATEGORY_CONFIG: Record<string, { width: number; height: number; aspectRatio: string }> = {
  "YouTube Thumbnail": { width: 1280, height: 720, aspectRatio: "16/9" },
  "YouTube Banner": { width: 2560, height: 1440, aspectRatio: "16/9" },
  "Discord Profile Banner": { width: 600, height: 240, aspectRatio: "5/2" },
  "Discord Server Banner": { width: 960, height: 540, aspectRatio: "16/9" },
  "Discord PFP": { width: 1024, height: 1024, aspectRatio: "1/1" },
  "Twitter Header": { width: 1500, height: 500, aspectRatio: "3/1" },
  "Twitch Overlay": { width: 1920, height: 1080, aspectRatio: "16/9" },
  "TikTok Background": { width: 1080, height: 1920, aspectRatio: "9/16" },
  "Instagram Post": { width: 1080, height: 1080, aspectRatio: "1/1" },
  "Instagram Story": { width: 1080, height: 1920, aspectRatio: "9/16" }
};

const getBlankTemplate = (category: string) => {
  const config = CATEGORY_CONFIG[category];
  return {
    id: `blank-${category.toLowerCase().replace(/\s+/g, "-")}`,
    title: `Blank ${category}`,
    category: category,
    width: config.width,
    height: config.height,
    aspectRatio: config.aspectRatio,
    canvas_json: {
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
      background: { type: "solid", color: "#18181b" }
    }
  };
};

const FALLBACK_TEMPLATES = [
  {
    id: "8c9c0c1b-f728-4ad0-bb2e-744043b44b82",
    title: "Plasma Vortex Charge",
    category: "Discord PFP",
    width: 1024,
    height: 1024,
    aspectRatio: "1/1",
    visibilityTier: "all",
    canvas_json: {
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
  },
  ...Object.keys(CATEGORY_CONFIG).filter(c => c !== "YouTube Banner").map(getBlankTemplate)
];

export default function MarketingPage() {
  const [showcaseTemplates, setShowcaseTemplates] = useState<any[]>([]);

  // Fetch showcase templates dynamically from Supabase
  useEffect(() => {
    async function loadShowcase() {
      try {
        const { data, error } = await supabase
          .from("templates")
          .select("*")
          .eq("showcase_on_landing", true)
          .eq("is_public", true);

        if (error) throw error;

        if (data && data.length > 0) {
          setShowcaseTemplates(data);
        } else {
          // Fallback static templates
          setShowcaseTemplates(FALLBACK_TEMPLATES);
        }
      } catch (err) {
        console.error("Showcase templates fetch failed", err);
        setShowcaseTemplates(FALLBACK_TEMPLATES);
      }
    }
    loadShowcase();
  }, []);

  // Duplicate items to ensure smooth continuous marquee effect
  const marqueeItems = [...showcaseTemplates, ...showcaseTemplates, ...showcaseTemplates];

  return (
    <MarketingProvider>
      <style>{`
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.3333%); }
        }
        .animate-marquee {
          animation: marquee 25s linear infinite;
        }
        .animate-marquee:hover {
          animation-play-state: paused;
        }
        .shadow-neon-glow {
          box-shadow: 0 0 15px rgba(99, 102, 241, 0.4);
          border: 1px solid rgba(129, 140, 248, 0.5);
        }
        .shadow-neon-glow:hover {
          box-shadow: 0 0 25px rgba(99, 102, 241, 0.7);
          border: 1px solid rgba(129, 140, 248, 0.8);
        }
      `}</style>

      {/* Main Landing page wrapper */}
      <div className="w-full bg-[#09090b] text-[#f5f5f5] transition-colors duration-500 overflow-hidden">
        
        {/* Hero Section */}
        <section className="relative w-full min-h-[100dvh] flex flex-col justify-between pt-32 pb-16 px-6 md:px-12 z-10">
          <div className="absolute inset-0 z-0 pointer-events-none opacity-60">
            <LazySceneWrapper />
          </div>

          <HeroContent />

          {/* Bottom Hero Stats (Developer-agnostic) */}
          <div className="w-full max-w-6xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-zinc-800 pt-8 z-10 bg-[#111113]/30 backdrop-blur-sm rounded-2xl p-6">
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono tracking-wider text-zinc-500 uppercase">Interactive Previews</span>
              <span className="text-xl font-bold tracking-tight text-white">Instant Sandbox</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono tracking-wider text-zinc-500 uppercase">Available Sizes</span>
              <span className="text-xl font-bold tracking-tight text-white">10+ Social Formats</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono tracking-wider text-zinc-500 uppercase">Account Allowances</span>
              <span className="text-xl font-bold tracking-tight text-white">Daily Auto Credits</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-mono tracking-wider text-zinc-500 uppercase">Speed Performance</span>
              <span className="text-xl font-bold tracking-tight text-white">Zero Export Wait</span>
            </div>
          </div>
        </section>

        {/* Features Section (Strictly Developer-agnostic) */}
        <section id="features" className="w-full py-32 px-6 md:px-12 bg-[#09090b] border-y border-zinc-800">
          <div className="max-w-6xl mx-auto flex flex-col gap-16">
            <div className="max-w-xl">
              <span className="text-xs font-mono uppercase tracking-[0.2em] text-[#3B82F6]">Visual Capabilities</span>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white mt-2 font-display">
                Engineered for speed, built for beauty.
              </h2>
            </div>

            {/* Bento Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Card 1: How Templates are Made */}
              <Card hoverGlow className="md:col-span-2 p-8 flex flex-col justify-between min-h-[360px] bg-[#111113] rounded-[2rem] border-zinc-800 relative overflow-hidden group">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                    <Sparkle size={20} />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 tracking-widest">DESIGN FOCUS</span>
                </div>
                <div className="my-6">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-mono text-zinc-400">Canvas Architecture</span>
                    <div className="h-10 w-full bg-zinc-900 border border-zinc-800 rounded-xl flex items-center px-4 justify-between">
                      <span className="text-[10px] text-zinc-300 font-mono">1. Professional Backdrop Layer</span>
                      <span className="text-[9px] text-emerald-400 font-mono">Enabled</span>
                    </div>
                    <div className="h-10 w-full bg-zinc-900 border border-zinc-800 rounded-xl flex items-center px-4 justify-between">
                      <span className="text-[10px] text-zinc-300 font-mono">2. Dynamic Typography Preset</span>
                      <span className="text-[9px] text-indigo-400 font-mono">Editable</span>
                    </div>
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">
                    How visual templates are made
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1 max-w-lg">
                    Every preset is meticulously layered by professional creators. Compositions combine optimized dimensions, clean typography constraints, and visual depth to produce studio-grade layouts.
                  </p>
                </div>
              </Card>

              {/* Card 2: Customization Flow */}
              <Card hoverGlow className="p-8 flex flex-col justify-between min-h-[360px] bg-[#111113] rounded-[2rem] border-zinc-800">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                    <Sliders size={20} />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 tracking-widest">FLOW CONTROL</span>
                </div>
                <div className="my-6 flex flex-col gap-2">
                  <div className="text-[10px] font-mono text-zinc-400 flex justify-between">
                    <span>Text Size</span>
                    <span>72 pt</span>
                  </div>
                  <div className="h-1 bg-zinc-800 rounded-full w-full relative">
                    <div className="absolute left-0 top-0 bottom-0 bg-cyan-400 rounded-full w-[72%]" />
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400 flex justify-between mt-2">
                    <span>Filter Strength</span>
                    <span>Active</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-[9px] text-zinc-300 font-mono">Solid background</span>
                    <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-[9px] text-zinc-300 font-mono">Motion Trails</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">
                    Frictionless customization flow
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Take full control of the canvas properties. Dynamically edit text parameters, apply organic background filters, and switch between animated and static modes in one click.
                  </p>
                </div>
              </Card>

              {/* Card 3: Ease of Use */}
              <Card hoverGlow className="md:col-span-2 p-8 flex flex-col justify-between min-h-[360px] bg-[#111113] rounded-[2rem] border-zinc-800 relative overflow-hidden group">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                    <MonitorPlay size={20} />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 tracking-widest">EASY ACCESS</span>
                </div>
                <div className="my-6 flex gap-4 overflow-x-auto pb-2">
                  <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl flex-shrink-0 text-center w-28">
                    <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Apply Style</span>
                    <span className="text-xs font-bold text-white block mt-1">Neon Glow</span>
                  </div>
                  <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl flex-shrink-0 text-center w-28">
                    <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Preset</span>
                    <span className="text-xs font-bold text-white block mt-1">Retro Glitch</span>
                  </div>
                  <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl flex-shrink-0 text-center w-28">
                    <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">Layout</span>
                    <span className="text-xs font-bold text-white block mt-1">16:9 Landscape</span>
                  </div>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">
                    Instant sandbox presets & macros
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1 max-w-lg">
                    Design without complex software. Apply instant text styles, import typography parameters, and configure custom background filters in a sandbox that gives real-time visual feedback.
                  </p>
                </div>
              </Card>

              {/* Card 4: Generous Credits */}
              <Card hoverGlow className="p-8 flex flex-col justify-between min-h-[360px] bg-[#111113] rounded-[2rem] border-zinc-800">
                <div className="flex justify-between items-start">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                    <Clock size={20} />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 tracking-widest">DAILY BONUS</span>
                </div>
                <div className="my-6 text-center">
                  <span className="text-3xl font-black font-mono text-amber-400 tracking-tight">Daily Refills</span>
                  <span className="text-xs text-zinc-500 block mt-1">Credits renewed every midnight UTC</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">
                    Automatic credit allocations
                  </h3>
                  <p className="text-xs text-zinc-400 mt-1">
                    Every account receives a recurring credit allowance that automatically replenishes at midnight UTC. Export layouts, PNG graphics, or animated loops at zero additional cost.
                  </p>
                </div>
              </Card>

            </div>
          </div>
        </section>

        {/* Showcase Marquee Section */}
        <section id="templates" className="w-full py-32 bg-[#09090b]">
          <div className="w-full flex flex-col gap-16">
            <div className="max-w-6xl mx-auto px-6 md:px-12 w-full">
              <span className="text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">Showcase Reel</span>
              <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white mt-2 font-display">
                Trending designs, moving live.
              </h2>
            </div>

            {/* Sideways Infinite Marquee Reel */}
            <div className="w-full overflow-hidden relative border-y border-zinc-800 py-10 bg-[#0c0c0e]">
              <div className="flex gap-6 animate-marquee w-max select-none">
                {marqueeItems.map((tpl, idx) => {
                  const aspect = tpl.aspectRatio || (tpl.width && tpl.height ? `${tpl.width}/${tpl.height}` : "16/9");
                  return (
                    <div 
                      key={`${tpl.id}-${idx}`} 
                      className="w-80 h-48 bg-zinc-900 border border-zinc-800 rounded-2xl flex-shrink-0 relative overflow-hidden group hover:border-[#3B82F6] transition-all flex items-center justify-center p-4"
                    >
                      <div className="relative shadow-md" style={{ aspectRatio: aspect, maxWidth: "100%", maxHeight: "100%" }}>
                        <PixiPreviewCard 
                          canvasJson={tpl.canvas_json} 
                          width={tpl.width} 
                          height={tpl.height} 
                        />
                      </div>
                      <div className="absolute bottom-4 left-4 px-3 py-1 bg-black/75 backdrop-blur-md rounded-xl text-[10px] font-mono font-bold text-white border border-white/5 pointer-events-none uppercase">
                        {tpl.category || tpl.title}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Neon Glowing Explore Marketplace Button */}
            <div className="flex justify-center">
              <a
                href="/marketplace"
                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-2xl transition-all shadow-neon-glow hover:shadow-neon-glow shadow-md text-xs font-mono tracking-widest uppercase cursor-pointer flex items-center gap-2"
              >
                <span>Explore Template Marketplace</span>
                <ArrowRight size={14} />
              </a>
            </div>
          </div>
        </section>

        {/* Pricing Cards Section */}
        <PricingSection />

        {/* Footer */}
        <footer className="w-full py-16 px-6 md:px-12 border-t border-zinc-800 text-center text-xs text-zinc-500 bg-[#111113]">
          <p>© 2026 ImageRush Inc. Designed under Awwwards-tier visual specifications.</p>
        </footer>
      </div>
    </MarketingProvider>
  );
}


function PricingSection() {
  const { user } = useMarketing();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [selectedTier, setSelectedTier] = useState("pro");
  const [cardHolder, setCardHolder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [billingLoading, setBillingLoading] = useState(false);
  const [billingError, setBillingError] = useState<string | null>(null);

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

      const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787/api/v1";
      const response = await fetch(`${apiBase}/billing/mock-pay`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          tier: selectedTier,
          cardDetails: { cardNumber, cvc }
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        setBillingError(result.error?.message || result.error || result.message || "Failed to process payment upgrade.");
      } else {
        setShowUpgradeModal(false);
        alert(`Successfully upgraded to ${selectedTier.toUpperCase()} tier!`);
        window.location.reload();
      }
    } catch (err: any) {
      setBillingError(err.message || "An unexpected error occurred during upgrade.");
    } finally {
      setBillingLoading(false);
    }
  };

  const onUpgradeClick = (tier: string) => {
    if (user) {
      setSelectedTier(tier);
      setShowUpgradeModal(true);
    } else {
      // If not logged in, trigger default onboarding
      // The OnboardingButton handles this automatically, but we are replacing it
      // actually, we can just let them click OnboardingButton. But OnboardingButton intercepts onClick?
      // No, OnboardingButton doesn't accept onClick in its props type directly without triggering its own logic.
      // So if user is NOT logged in, we should render OnboardingButton. If logged in, render a normal Button.
    }
  };

  return (
    <>
      <section id="pricing" className="w-full py-32 px-6 md:px-12 bg-[#09090b] border-t border-zinc-800">
        <div className="max-w-6xl mx-auto flex flex-col gap-16">
          <div className="max-w-xl mx-auto text-center">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-zinc-500">Pricing Plans</span>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight text-white mt-2 font-display">
              Calibrated values.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto w-full">
            
            {/* Starter tier */}
            <Card hoverGlow className="p-8 flex flex-col justify-between bg-[#111113] border-zinc-800 rounded-[2rem] min-h-[400px]">
              <div>
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Free Plan</span>
                <h3 className="text-3xl font-black mt-2 text-white">$0</h3>
                <p className="text-sm text-zinc-400 mt-2">Basic design workspace with daily allowance refills.</p>
                
                <ul className="text-xs text-zinc-400 flex flex-col gap-3 mt-8">
                  <li className="flex items-center gap-2">✓ 50 CR daily allowances</li>
                  <li className="flex items-center gap-2">✓ Access to standard templates</li>
                  <li className="flex items-center gap-2">✓ High performance local editor</li>
                </ul>
              </div>
              <OnboardingButton variant="secondary" className="w-full rounded-xl mt-8">
                Get Started
              </OnboardingButton>
            </Card>

            {/* Pro tier */}
            <Card hoverGlow className="p-8 flex flex-col justify-between bg-[#111113] border-indigo-500 rounded-[2rem] min-h-[420px] scale-105 shadow-diffuse-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 px-4 py-1.5 bg-indigo-600 text-white rounded-bl-xl text-[9px] font-mono tracking-widest uppercase">
                POPULAR
              </div>
              <div>
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Professional Pro</span>
                <h3 className="text-3xl font-black mt-2 text-white">$1</h3>
                <p className="text-sm text-zinc-400 mt-2">Perfect for heavy design customization & layouts.</p>
                
                <ul className="text-xs text-zinc-400 flex flex-col gap-3 mt-8">
                  <li className="flex items-center gap-2 text-zinc-200">✓ 125 CR daily allowance refills</li>
                  <li className="flex items-center gap-2 text-zinc-200">✓ Unlock all premium template presets</li>
                  <li className="flex items-center gap-2 text-zinc-200">✓ Session upload tools & macros</li>
                </ul>
              </div>
              {user ? (
                <button onClick={() => onUpgradeClick('pro')} className="w-full rounded-xl mt-8 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold text-xs shadow-neon-glow hover:shadow-none transition-all">
                  Upgrade to Pro
                </button>
              ) : (
                <OnboardingButton variant="neon" className="w-full rounded-xl mt-8">
                  Enter Studio
                </OnboardingButton>
              )}
            </Card>

            {/* Ultra tier */}
            <Card hoverGlow className="p-8 flex flex-col justify-between bg-[#111113] border-zinc-800 rounded-[2rem] min-h-[400px]">
              <div>
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Ultra Power</span>
                <h3 className="text-3xl font-black mt-2 text-white">$3</h3>
                <p className="text-sm text-zinc-400 mt-2">Maximum daily allowances for power creators.</p>
                
                <ul className="text-xs text-zinc-400 flex flex-col gap-3 mt-8">
                  <li className="flex items-center gap-2">✓ 400 CR daily allowance refills</li>
                  <li className="flex items-center gap-2">✓ Full sandbox access to premium materials</li>
                  <li className="flex items-center gap-2">✓ Priority rendering support</li>
                </ul>
              </div>
              {user ? (
                <button onClick={() => onUpgradeClick('ultra')} className="w-full rounded-xl mt-8 py-3 px-4 bg-zinc-800 text-white font-bold text-xs hover:bg-zinc-700 transition-all">
                  Upgrade to Ultra
                </button>
              ) : (
                <OnboardingButton variant="secondary" className="w-full rounded-xl mt-8">
                  Get Started
                </OnboardingButton>
              )}
            </Card>

          </div>
        </div>
      </section>

      {/* Billing Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 w-full h-full flex items-center justify-center z-[90] p-6">
          <div onClick={() => setShowUpgradeModal(false)} className="absolute inset-0 bg-black/85 backdrop-blur-md" />
          <div className="relative w-full max-w-lg bg-[#0c0c0e] border border-[#3b82f6]/40 rounded-[2.5rem] p-8 shadow-neon z-10 overflow-hidden text-[#f5f5f5]">
            <div className="absolute top-0 right-0 px-5 py-1.5 bg-[#3b82f6] text-white rounded-bl-2xl text-[8px] font-mono tracking-widest uppercase">
              Premium Upgrade
            </div>
            <button onClick={() => setShowUpgradeModal(false)} className="absolute top-6 right-6 w-8 h-8 rounded-full bg-zinc-900 border border-[#1d1d20] flex items-center justify-center text-zinc-400 hover:text-white">
              <X size={14} />
            </button>
            <div className="w-14 h-14 rounded-full bg-[#3B82F6]/10 border border-[#3B82F6]/20 text-[#3B82F6] flex items-center justify-center mx-auto mb-4 text-xl">
              ⭐️
            </div>
            <h3 className="text-2xl font-black text-center tracking-tight text-white font-display mb-1">
              Unlock Professional Studio
            </h3>
            <p className="text-xs text-zinc-400 text-center mb-6 max-w-xs mx-auto">
              Choose your tier and enter simulated card details to upgrade.
            </p>
            <form onSubmit={handleUpgradeSubmit} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3 p-1 bg-[#111113] border border-[#1d1d20] rounded-xl">
                <button type="button" onClick={() => setSelectedTier("pro")} className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${selectedTier === "pro" ? "bg-[#3b82f6] text-white" : "text-zinc-400 hover:text-zinc-200"}`}>
                  Pro ($1/mo)
                </button>
                <button type="button" onClick={() => setSelectedTier("ultra")} className={`py-2 px-3 rounded-lg text-xs font-bold transition-all ${selectedTier === "ultra" ? "bg-[#3b82f6] text-white" : "text-zinc-400 hover:text-zinc-200"}`}>
                  Ultra ($3/mo)
                </button>
              </div>
              <div className="bg-[#111113] border border-[#1d1d20] rounded-xl p-3.5 text-xs text-zinc-400">
                {selectedTier === "pro" ? (
                  <div className="flex flex-col gap-1.5"><span className="font-bold text-white block">Pro Tier Perks:</span><span>• 125 CR daily allowance refills</span><span>• Access all premium template presets</span></div>
                ) : (
                  <div className="flex flex-col gap-1.5"><span className="font-bold text-white block">Ultra Tier Perks:</span><span>• 400 CR daily allowance refills</span><span>• Access all premium template presets + priority rendering</span></div>
                )}
              </div>
              <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="card-holder" className="text-[10px] font-mono text-zinc-500 uppercase">Cardholder Name</label>
                  <input id="card-holder" type="text" required placeholder="Jane Doe" value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600" />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="card-number" className="text-[10px] font-mono text-zinc-500 uppercase">Card Number</label>
                  <input id="card-number" type="text" required placeholder="4242 4242 4242 4242" value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="card-expiry" className="text-[10px] font-mono text-zinc-500 uppercase">Expiry Date</label>
                    <input id="card-expiry" type="text" required placeholder="MM/YY" value={cardExpiry} onChange={(e) => setCardExpiry(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="card-cvc" className="text-[10px] font-mono text-zinc-500 uppercase">CVC</label>
                    <input id="card-cvc" type="text" required placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-[#111113] border border-[#1d1d20] text-white focus:border-[#3B82F6] focus:outline-none placeholder-zinc-600" />
                  </div>
                </div>
              </div>
              {billingError && <div className="text-xs text-red-400 font-mono mt-1">⚠️ {billingError}</div>}
              <div className="flex flex-col gap-2 mt-2">
                <Button type="submit" disabled={billingLoading} className="w-full justify-center py-3 rounded-xl font-bold text-xs text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50">
                  {billingLoading ? "Processing payment..." : `Upgrade to ${selectedTier === "pro" ? "Pro ($1/mo)" : "Ultra ($3/mo)"}`}
                </Button>
                <button type="button" onClick={() => setShowUpgradeModal(false)} className="w-full text-xs text-zinc-500 hover:text-zinc-400 font-semibold py-1.5">
                  Cancel and return
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
