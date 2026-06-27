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