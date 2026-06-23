import * as PIXI from "pixi.js";
import { CanvasElement } from "../../store/EditorStore";
import { SceneBuilder } from "../../engine/SceneBuilder";

export class HeadlessPixiExporter {
  public app: PIXI.Application;
  private width: number;
  private height: number;
  private stageContainer: PIXI.Container;
  private preloadedUrls: string[] = [];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    
    this.app = new PIXI.Application({
      width,
      height,
      autoStart: false,
      preserveDrawingBuffer: true,
      backgroundColor: 0x18181b,
      antialias: true,
      resolution: 1,
    });

    this.stageContainer = new PIXI.Container();
    this.app.stage.addChild(this.stageContainer);
  }

  public async preloadAssets(elements: CanvasElement[]): Promise<void> {
    const urlsToLoad = new Set<string>();

    elements.forEach(el => {
      if ((el.type === "image" || el.type.startsWith("background_")) && el.properties.url) {
        urlsToLoad.add(el.properties.url);
      }
    });

    const loadPromises = Array.from(urlsToLoad).map(url => {
      if (!PIXI.Assets.cache.has(url)) {
        this.preloadedUrls.push(url);
        return PIXI.Assets.load(url).catch(err => {
          console.warn(`Failed to preload asset for export: ${url}`, err);
        });
      }
      return Promise.resolve();
    });

    await Promise.all(loadPromises);
  }

  public loadScene(elements: CanvasElement[]): void {
    SceneBuilder.syncElements(this.stageContainer, elements, 0, this.width, this.height);
  }

  public setTime(timeSeconds: number, elements: CanvasElement[]): void {
    this.stageContainer.children.forEach((child) => {
      const el = elements.find((e) => e.id === child.name);
      if (!el) return;

      if (el.type.startsWith("background_")) {
        const isAnimated = el.properties.animated || false;
        const speed = el.properties.speed ?? 1.0;
        
        if (child.filters) {
          child.filters.forEach((filter: any) => {
            if (filter.uniforms && filter.uniforms.uTime !== undefined) {
              if (isAnimated || el.type === "background_shader") {
                filter.uniforms.uTime = timeSeconds;
              }
            }
          });
        }
        
        if (isAnimated && child instanceof PIXI.TilingSprite) {
          const moveAmount = timeSeconds * speed * 50.0;
          child.tilePosition.x = moveAmount;
          child.tilePosition.y = moveAmount;
        }
      } else {
        if (child.filters) {
          child.filters.forEach((filter: any) => {
            if (filter.uniforms && filter.uniforms.uTime !== undefined) {
              filter.uniforms.uTime = timeSeconds;
            }
          });
        }
      }
    });
  }

  public renderFrame(): HTMLCanvasElement {
    this.app.renderer.render(this.app.stage);
    return this.app.view as HTMLCanvasElement;
  }

  public destroy(): void {
    // Explicit garbage collection
    const currentChildren = [...this.stageContainer.children];
    currentChildren.forEach((child) => {
      // Detach textures from sprites before destroying to prevent breaking shared/cached textures
      if (child instanceof PIXI.Sprite) {
        child.texture = PIXI.Texture.EMPTY;
      } else if (child instanceof PIXI.Container) {
        const detach = (container: PIXI.Container) => {
          container.children.forEach(c => {
            if (c instanceof PIXI.Sprite) {
              c.texture = PIXI.Texture.EMPTY;
            } else if (c instanceof PIXI.Container) {
              detach(c);
            }
          });
        };
        detach(child);
      }
      child.destroy({ children: true });
    });

    // Unload assets preloaded specifically by this session
    this.preloadedUrls.forEach(url => {
      try {
        PIXI.Assets.unload(url);
      } catch (err) {
        // Ignore
      }
    });
    this.preloadedUrls = [];

    this.app.destroy(true, { children: true, texture: true, baseTexture: true });
  }
}
