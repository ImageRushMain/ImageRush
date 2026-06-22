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
        child.destroy({ children: true });
      }
    });

    elements.forEach((el) => {
      let child = stageContainer.children.find((c) => c.name === el.id);

      if (!child) {
        if (el.type === "image" || el.type === "background_image") {
          const texture = el.properties.url ? PIXI.Texture.from(el.properties.url) : PIXI.Texture.EMPTY;
          const sprite = new PIXI.Sprite(texture);
          sprite.name = el.id;
          child = sprite;
        } else if (el.type === "background_solid" || el.type === "background_shader") {
          const sprite = new PIXI.Sprite(PIXI.Texture.WHITE);
          sprite.name = el.id;
          child = sprite;
        } else if (el.type === "background_pattern") {
          const texture = el.properties.url ? PIXI.Texture.from(el.properties.url) : PIXI.Texture.WHITE;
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
              bg.texture = PIXI.Texture.from(el.properties.url);
              (bg as any)._appliedUrl = el.properties.url;
            }
          }

          if (el.type === "background_solid") {
            const hexColor = el.properties.color ? parseInt(el.properties.color.replace("#", "0x")) : 0x18181b;
            bg.tint = hexColor;
          } else {
            bg.tint = 0xffffff;
          }