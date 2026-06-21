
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