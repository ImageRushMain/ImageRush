import * as PIXI from "pixi.js";
import { CanvasElement, useEditorStore } from "../store/EditorStore";
import { CustomShaderBackgroundFilter, CinematicGlowFilter, VortexSequenceFilter } from "./filters";

export function hexToRgbArray(hex: string): [number, number, number] {
  const cleanHex = hex.replace("#", "");
  const num = parseInt(cleanHex, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return [r, g, b];
}

function getTextureWithCORS(url: string): PIXI.Texture {
  if (!url) return PIXI.Texture.EMPTY;
  const isSameOrigin = url.startsWith("/") || (typeof window !== "undefined" && url.includes(window.location.host));
  const options = isSameOrigin ? {
    resourceOptions: { crossOrigin: "use-credentials" },
    crossorigin: "use-credentials"
  } : undefined;
  return PIXI.Texture.from(url, options);
}

export class SceneBuilder {


  static syncElements(
    stageContainer: PIXI.Container,
    elements: CanvasElement[],
    time: number,
    renderWidth?: number,
    renderHeight?: number
  ): void {
    // Stage Mask Logic
    const width = renderWidth ?? useEditorStore.getState().canvasWidth;
    const height = renderHeight ?? useEditorStore.getState().canvasHeight;

    let mask = stageContainer.children.find((c) => c.name === "stage-mask") as PIXI.Graphics;
    if (!mask) {
      mask = new PIXI.Graphics();
      mask.name = "stage-mask";
      stageContainer.addChild(mask);
      stageContainer.mask = mask;
    }

    mask.clear();
    if (typeof (mask as any).beginFill === "function") {
      (mask as any).beginFill(0xffffff);
      (mask as any).drawRect(0, 0, width, height);
      (mask as any).endFill();
    } else {
      (mask as any).rect(0, 0, width, height).fill({ color: 0xffffff });
    }
    (mask as any).zIndexValue = -9999999; // Keep mask at very bottom

    const currentChildren = [...stageContainer.children];
    const elementIds = new Set(elements.map((el) => el.id));

    currentChildren.forEach((child) => {
      if (child.name && child.name !== "stage-mask" && !elementIds.has(child.name)) {
        stageContainer.removeChild(child);
        child.destroy({ children: true, texture: true, baseTexture: true });
      }
    });

    elements.forEach((el) => {
      let child = stageContainer.children.find((c) => c.name === el.id);

      if (!child) {
        if (el.type === "image" || el.type === "background_image") {
          const texture = el.properties.url ? getTextureWithCORS(el.properties.url) : PIXI.Texture.EMPTY;
          const sprite = new PIXI.Sprite(texture);
          sprite.name = el.id;
          child = sprite;
        } else if (el.type === "background_solid" || el.type === "background_shader") {
          const sprite = new PIXI.Sprite(PIXI.Texture.WHITE);
          sprite.name = el.id;
          child = sprite;
        } else if (el.type === "background_pattern") {
          const texture = el.properties.url ? getTextureWithCORS(el.properties.url) : PIXI.Texture.WHITE;
          const sprite = new PIXI.TilingSprite(texture, el.width, el.height);
          sprite.name = el.id;
          child = sprite;
        } else if (el.type === "text") {
          const container = new PIXI.Container();
          container.name = el.id;
          child = container;
        } else if (el.type === "shape") {
          const graphics = new PIXI.Graphics();
          graphics.name = el.id;
          child = graphics;
        }

        if (child) {
          stageContainer.addChild(child);
        }
      }

      if (child) {
        child.visible = el.visible;
        child.alpha = el.opacity;
        (child as any).zIndexValue = el.type.startsWith("background_") ? -999999 : el.zIndex;

        child.x = el.x + el.width / 2;
        child.y = el.y + el.height / 2;
        child.rotation = (el.rotation * Math.PI) / 180;

        if (el.type.startsWith("background_")) {
          const bg = child as PIXI.Sprite | PIXI.TilingSprite;
          bg.width = el.width;
          bg.height = el.height;
          bg.alpha = el.properties.opacity ?? 1.0;
          bg.x = el.x;
          bg.y = el.y;
          bg.pivot.set(0, 0); // Backgrounds shouldn't be center-pivoted by default

          if (el.type === "background_image" || el.type === "background_pattern") {
            const appliedUrl = (bg as any)._appliedUrl;
            if (el.properties.url && appliedUrl !== el.properties.url) {
              bg.texture = getTextureWithCORS(el.properties.url);
              (bg as any)._appliedUrl = el.properties.url;
            }
          }

          if (el.type === "background_solid") {
            const hexColor = el.properties.color ? parseInt(el.properties.color.replace("#", "0x")) : 0x18181b;
            bg.tint = hexColor;
          } else {
            bg.tint = 0xffffff;
          }

          const filters: PIXI.Filter[] = [];

          if (el.type === "background_shader") {
            let shaderFilter = (bg as any)._shaderFilter;
            if (!(shaderFilter instanceof CustomShaderBackgroundFilter)) {
              shaderFilter = new CustomShaderBackgroundFilter();
              (bg as any)._shaderFilter = shaderFilter;
            }
            shaderFilter.uniforms.uSpeed = el.properties.speed ?? 1.0;
            filters.push(shaderFilter);
          } else {
            (bg as any)._shaderFilter = null;
          }

          const colorMatrix = new PIXI.ColorMatrixFilter();
          let hasColorAdjustment = false;
          
          if (el.properties.brightness !== undefined && el.properties.brightness !== 1.0) { colorMatrix.brightness(el.properties.brightness, false); hasColorAdjustment = true; }
          if (el.properties.contrast !== undefined && el.properties.contrast !== 1.0) { colorMatrix.contrast(el.properties.contrast, false); hasColorAdjustment = true; }
          if (el.properties.saturation !== undefined && el.properties.saturation !== 1.0) { colorMatrix.saturate(el.properties.saturation, false); hasColorAdjustment = true; }
          if (el.properties.hue !== undefined && el.properties.hue !== 0) { colorMatrix.hue(el.properties.hue, false); hasColorAdjustment = true; }
          if (el.properties.grayscale !== undefined && el.properties.grayscale > 0) { colorMatrix.greyscale(el.properties.grayscale, false); hasColorAdjustment = true; }
          if (el.properties.sepia !== undefined && el.properties.sepia > 0) { colorMatrix.sepia(false); hasColorAdjustment = true; }
          if (el.properties.invert !== undefined && el.properties.invert > 0) { colorMatrix.negative(false); hasColorAdjustment = true; }

          if (hasColorAdjustment) filters.push(colorMatrix);

          if (el.properties.blur !== undefined && el.properties.blur > 0) {
            const blurFilter = new PIXI.BlurFilter();
            blurFilter.blur = el.properties.blur;
            filters.push(blurFilter);
          }

          bg.filters = filters.length > 0 ? filters : null;
        } else if (el.type === "image" && child instanceof PIXI.Sprite) {
          const currentUrl = (child.texture as any)?.baseTexture?.resource?.src;
          if (el.properties.url && currentUrl !== el.properties.url) {
            child.texture = getTextureWithCORS(el.properties.url);
          }
          child.width = el.width;
          child.height = el.height;
          child.pivot.set(child.texture.width / 2, child.texture.height / 2);
        } else if (el.type === "text" && child instanceof PIXI.Container) {
          const props = el.properties || {};
          const content = props.textContent !== undefined ? props.textContent : (props.text || "");
          const font = props.textFont || props.fontFamily || "Arial";
          const size = props.fontSize || el.height;
          const fill = props.fontColor || props.fill || "#ffffff";
          const spacing = props.letterSpacing || 0;
          const effect = props.textEffect || props.shaderEffect || "none";
          const extColor = props.extrusionColor || props.effectColor || "#4f46e5";
          const depth = props.extrusionDepth !== undefined ? props.extrusionDepth : 5;
          const fontWeight = props.fontWeight || "normal";
          const align = props.align || "left";

          const cacheKey = `${content}_${font}_${size}_${fill}_${spacing}_${effect}_${extColor}_${depth}_${fontWeight}_${align}`;
          const isCached = (child as any)._appliedCacheKey === cacheKey;

          if (!isCached) {
            child.removeChildren().forEach((c) => c.destroy({ children: true, texture: true }));

            const baseStyle = new PIXI.TextStyle({
              fontFamily: font,
              fontSize: size,
              fill: fill,
              fontWeight: fontWeight,
              align: align,
              letterSpacing: spacing,
            });

            if (effect === "3d_extrude") {
              const extStyle = new PIXI.TextStyle({
                fontFamily: font,
                fontSize: size,
                fill: extColor,
                fontWeight: fontWeight,
                align: align,
                letterSpacing: spacing,
              });

              for (let i = depth; i > 0; i--) {
                const layer = new PIXI.Text(content, extStyle);
                layer.x = i * 0.7;
                layer.y = i * 0.7;
                child.addChild(layer);
              }
            }

            const frontText = new PIXI.Text(content, baseStyle);
            frontText.x = 0;
            frontText.y = 0;
            child.addChild(frontText);

            child.pivot.set(frontText.width / 2, frontText.height / 2);
            (child as any)._appliedCacheKey = cacheKey;
          }

          const animation = props.textAnimation || "none";
          const elementFilters: PIXI.Filter[] = [];

          if (effect !== "none" && effect !== "3d_extrude") {
            let filter = (child as any)._effectFilter;
            let filterTypeChanged = false;

            if (effect === "cinematic_glow" && !(filter instanceof CinematicGlowFilter)) filterTypeChanged = true;

            if (!filter || filterTypeChanged) {
              if (effect === "cinematic_glow") filter = new CinematicGlowFilter();
              (child as any)._effectFilter = filter;
            }

            if (filter) {
              const speed = props.animationConfig?.speed ?? props.speed ?? 1.0;
              filter.uniforms.uSpeed = speed;
              filter.uniforms.uTime = time;

              if (effect === "cinematic_glow") {
                filter.uniforms.uGlowColor = hexToRgbArray(props.effectColor || "#ff0000");
                filter.uniforms.uGlowIntensity = props.effectConfig?.glowIntensity ?? 1.5;
                filter.uniforms.uEdgeFringing = props.effectConfig?.edgeFringing ?? 0.2;
              }
              elementFilters.push(filter);
            }
          } else {
            (child as any)._effectFilter = null;
          }

          if (animation !== "none") {
            let filter = (child as any)._animFilter;
            let filterTypeChanged = false;

            if (animation === "vortex_cinematic_sequence" && !(filter instanceof VortexSequenceFilter)) filterTypeChanged = true;

            if (!filter || filterTypeChanged) {
              if (animation === "vortex_cinematic_sequence") filter = new VortexSequenceFilter();
              (child as any)._animFilter = filter;
            }

            if (filter) {
              const speed = props.animationConfig?.speed ?? props.speed ?? 1.0;
              filter.uniforms.uSpeed = speed;
              filter.uniforms.uTime = time;

              if (animation === "vortex_cinematic_sequence") {
                const scenes = props.animationConfig?.scenes || {};
                filter.uniforms.uTrailsEnabled = scenes.trails?.enabled ?? true;
                filter.uniforms.uTrailsDuration = scenes.trails?.duration ?? 1.0;
                filter.uniforms.uTrailsColor = hexToRgbArray(scenes.trails?.color || "#ff0000");
                filter.uniforms.uShatterEnabled = scenes.shatter?.enabled ?? true;
                filter.uniforms.uShatterDuration = scenes.shatter?.duration ?? 1.0;
                filter.uniforms.uShatterColor = hexToRgbArray(scenes.shatter?.color || "#ff3333");
                filter.uniforms.uVortexEnabled = scenes.vortex?.enabled ?? true;
                filter.uniforms.uVortexDuration = scenes.vortex?.duration ?? 0.5;
                filter.uniforms.uVortexColor = hexToRgbArray(scenes.vortex?.color || "#ff0000");
                filter.uniforms.uRevealEnabled = scenes.reveal?.enabled ?? true;
                filter.uniforms.uRevealDuration = scenes.reveal?.duration ?? 0.5;
                filter.uniforms.uRevealColor = hexToRgbArray(scenes.reveal?.color || "#ff0000");
              }
              elementFilters.push(filter);
            }
          } else {
            (child as any)._animFilter = null;
          }

          child.filters = elementFilters.length > 0 ? elementFilters : null;
        } else if (el.type === "shape" && child instanceof PIXI.Graphics) {
          child.clear();
          const fillColor = el.properties.fill ? parseInt(el.properties.fill.replace("#", "0x")) : 0x000000;
          const strokeColor = el.properties.stroke ? parseInt(el.properties.stroke.replace("#", "0x")) : 0x000000;
          const strokeThickness = el.properties.strokeThickness || 0;

          if (typeof (child as any).lineStyle === "function") {
            if (strokeThickness > 0) {
              (child as any).lineStyle(strokeThickness, strokeColor, 1);
            }
            (child as any).beginFill(fillColor, 1);
            if (el.properties.shape === "circle") {
              (child as any).drawCircle(el.width / 2, el.height / 2, Math.min(el.width, el.height) / 2);
            } else {
              const borderRadius = el.properties.borderRadius || 0;
              if (borderRadius > 0) {
                (child as any).drawRoundedRect(0, 0, el.width, el.height, borderRadius);
              } else {
                (child as any).drawRect(0, 0, el.width, el.height);
              }
            }
            (child as any).endFill();
          } else {
            if (el.properties.shape === "circle") {
              const radius = Math.min(el.width, el.height) / 2;
              (child as any).circle(el.width / 2, el.height / 2, radius);
            } else {
              const borderRadius = el.properties.borderRadius || 0;
              if (borderRadius > 0) {
                (child as any).roundRect(0, 0, el.width, el.height, borderRadius);
              } else {
                (child as any).rect(0, 0, el.width, el.height);
              }
            }
            (child as any).fill({ color: fillColor });
            if (strokeThickness > 0) {
              (child as any).stroke({ color: strokeColor, width: strokeThickness });
            }
          }
          child.pivot.set(el.width / 2, el.height / 2);
        }
      }
    });

    stageContainer.children.sort((a, b) => {
      const az = (a as any).zIndexValue ?? 0;
      const bz = (b as any).zIndexValue ?? 0;
      return az - bz;
    });
  }
}
