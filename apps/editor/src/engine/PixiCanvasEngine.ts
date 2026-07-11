
import * as PIXI from "pixi.js";
import { ViewportManager } from "./ViewportManager";
import { SelectionManager } from "./SelectionManager";
import { AssetPreloader } from "./AssetPreloader";
import { InteractionHandlers } from "./InteractionHandlers";
import { useEditorStore, CanvasElement } from "../store/EditorStore";

interface EngineConfig {
  canvasContainer: HTMLDivElement;
  container: HTMLElement;
  width: number;
  height: number;
  zoom: number;
  panX: number;
  panY: number;
  onSelectionChange: (ids: string[]) => void;
  onViewportChange: (zoom: number, panX: number, panY: number) => void;
}

import { SceneBuilder } from "./SceneBuilder";


export class PixiCanvasEngine {
  private config: EngineConfig;
  public app!: PIXI.Application;
  public stageContainer!: PIXI.Container;
  public viewportManager!: ViewportManager;
  public selectionManager!: SelectionManager;
  public assetPreloader!: AssetPreloader;
  public interactionHandlers!: InteractionHandlers;
  private resizeObserver!: ResizeObserver;
  private unsubscribeStore?: () => void;
  private unsubscribeSelection?: () => void;

  private destroyed: boolean = false;
  private timeAccumulator: number = 0;

  constructor(config: EngineConfig) {
    this.config = config;
  }

  public async initialize(): Promise<void> {
    // Live preview is capped to a low render resolution for performance.
    // PixiJS renders at `resolution * devicePixelRatio` backing pixels, so on a
    // 2x/3x Retina display the full-res animated shaders (cinematic_glow,
    // vortex_cinematic_sequence) would otherwise render at 4–9× the pixel count
    // every frame. We cap devicePixelRatio at 1.0 for the live preview canvas;
    // exports still use the true target dimensions (see GPUExportPipeline /
    // WebCodecsEncoder / exportPNG), so output quality is unaffected.
    const previewDpr = Math.min(window.devicePixelRatio || 1, 1.0);
    const options = {
      width: this.config.container.clientWidth,
      height: this.config.container.clientHeight,
      antialias: true,
      resolution: previewDpr,
      autoDensity: true,
      backgroundColor: 0x18181b,
    };

    if (typeof (PIXI.Application.prototype as any).init === "function") {
      this.app = new PIXI.Application();
      await (this.app as any).init(options);
    } else {
      this.app = new PIXI.Application(options);
    }

    if (this.destroyed) {
      if (this.app) {
        this.app.destroy(true, { children: true });
      }
      return;
    }

    const canvas = ((this.app as any).canvas || this.app.view) as HTMLCanvasElement;
    canvas.className = "absolute inset-0 block shadow-2xl";
    this.config.canvasContainer.appendChild(canvas);

    // Root rendering stage
    this.stageContainer = new PIXI.Container();
    this.app.stage.addChild(this.stageContainer);

    // Initialise Managers
    this.assetPreloader = new AssetPreloader();
    this.viewportManager = new ViewportManager(
      this.app,
      this.stageContainer,
      this.config.width,
      this.config.height,
      this.config.zoom,
      this.config.panX,
      this.config.panY,
      (zoom, panX, panY) => {
        this.config.onViewportChange(zoom, panX, panY);
        if (this.selectionManager) {
          this.selectionManager.drawSelectionBoxes();
        }
      }
    );

    this.selectionManager = new SelectionManager(
      this.app,
      this.stageContainer,
      this.config.onSelectionChange
    );

    this.interactionHandlers = new InteractionHandlers(
      this.app,
      this.stageContainer,
      this.viewportManager,
      this.selectionManager
    );


    this.syncElements(useEditorStore.getState().elements);

    // Subscribe to elements/transform updates to sync elements and redraw selection boxes
    this.unsubscribeStore = useEditorStore.subscribe(
      (state) => state.elements,
      (elements) => {
        this.syncElements(elements);
        if (this.selectionManager) {
          this.selectionManager.drawSelectionBoxes();
        }
      }
    );



    this.unsubscribeSelection = useEditorStore.subscribe(
      (state) => state.selectedIds,
      (selectedIds) => {
        if (this.selectionManager) {
          this.selectionManager.setSelection(selectedIds);
        }
      }
    );

    // Setup viewport auto-centering
    this.viewportManager.centerViewport();

    // Start rendering frame tick
    this.app.ticker.add(this.renderTick, this);

    // Watch resize operations
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.config.container);
  }



  public syncElements(elements: CanvasElement[]): void {
    SceneBuilder.syncElements(this.stageContainer, elements, this.timeAccumulator);
  }

  private renderTick(): void {
    const elapsedSeconds = this.app.ticker.elapsedMS / 1000.0;
    const previewFormat = useEditorStore.getState().previewFormat;
    const elements = useEditorStore.getState().elements;

    // If live preview is in PNG mode, pause all animation time progression
    const isPaused = previewFormat === "png";

    if (isPaused) {
      this.timeAccumulator = 0;
    } else {
      this.timeAccumulator += elapsedSeconds;
    }

    // Update filter uniforms for all elements
    this.stageContainer.children.forEach((child) => {
      const elData = elements.find(e => e.id === child.name);
      const isAnimated = elData?.properties?.animated !== false; // default true for older items if not specified

      if (child.filters) {
        child.filters.forEach((filter) => {
          if ('uniforms' in filter && 'uTime' in filter.uniforms) {
            if (isPaused) {
              filter.uniforms.uTime = 0;
            } else if (isAnimated) {
              filter.uniforms.uTime = this.timeAccumulator;
            }
          }
        });
      }

      if (child instanceof PIXI.TilingSprite) {
        if (isPaused) {
          child.tilePosition.x = 0;
          child.tilePosition.y = 0;
        } else if (isAnimated) {
          const speed = elData?.properties?.speed ?? 1.0;
          const moveAmount = elapsedSeconds * speed * 50.0;
          child.tilePosition.x += moveAmount;
          child.tilePosition.y += moveAmount;
        }
      }
    });
  }

  private handleResize(): void {
    if (this.app) {
      const w = this.config.container.clientWidth;
      const h = this.config.container.clientHeight;
      this.app.renderer.resize(w, h);
      this.viewportManager.centerViewport();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.unsubscribeStore) {
      this.unsubscribeStore();
    }

    if (this.unsubscribeSelection) {
      this.unsubscribeSelection();
    }
    if (this.app && this.app.ticker) {
      this.app.ticker.remove(this.renderTick, this);
    }
    if (this.interactionHandlers) {
      this.interactionHandlers.destroy();
    }
    if (this.assetPreloader) {
      this.assetPreloader.destroy();
    }
    // Clean up active textures to avoid memory leaks
    if (this.stageContainer && this.stageContainer.children) {
      const currentChildren = [...this.stageContainer.children];
      currentChildren.forEach((child) => {
        child.destroy({ children: true, texture: true, baseTexture: true });
      });
    }
    if (this.app) {
      this.app.destroy(true, { children: true });
    }
  }
}
