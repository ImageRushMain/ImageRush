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