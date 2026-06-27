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
          const texture = PIXI.Texture.from(background.url);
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
