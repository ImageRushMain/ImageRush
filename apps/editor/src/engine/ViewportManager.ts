import * as PIXI from "pixi.js";

export class ViewportManager {
  private app: PIXI.Application;
  private stageContainer: PIXI.Container;
  public canvasWidth: number;
  public canvasHeight: number;
  public zoom: number;
  public panX: number;
  public panY: number;
  private onViewportChange: (zoom: number, panX: number, panY: number) => void;

  constructor(
    app: PIXI.Application,
    stageContainer: PIXI.Container,
    width: number,
    height: number,
    zoom: number,
    panX: number,
    panY: number,
    onViewportChange: (zoom: number, panX: number, panY: number) => void
  ) {
    this.app = app;
    this.stageContainer = stageContainer;
    this.canvasWidth = width;
    this.canvasHeight = height;
    this.zoom = zoom;
    this.panX = panX;
    this.panY = panY;
    this.onViewportChange = onViewportChange;
  }

  public setZoom(newZoom: number, originX?: number, originY?: number): void {
    const prevZoom = this.zoom;
    this.zoom = Math.max(0.1, Math.min(5.0, newZoom));

    // Default zoom origin to the center of the viewport if not specified
    const targetOriginX = originX !== undefined ? originX : this.app.screen.width / 2;
    const targetOriginY = originY !== undefined ? originY : this.app.screen.height / 2;

    const safePrevZoom = prevZoom === 0 ? 0.1 : prevZoom;
    const worldX = (targetOriginX - this.panX) / safePrevZoom;
    const worldY = (targetOriginY - this.panY) / safePrevZoom;
    this.panX = targetOriginX - worldX * this.zoom;
    this.panY = targetOriginY - worldY * this.zoom;

    this.applyTransform();
  }

  public setPan(x: number, y: number): void {
    this.panX = x;
    this.panY = y;
    this.applyTransform();
  }

  public centerViewport(): void {
    const parentWidth = this.app.screen.width;
    const parentHeight = this.app.screen.height;

    // Calculate maximum fit ratio
    const widthRatio = (parentWidth * 0.85) / this.canvasWidth;
    const heightRatio = (parentHeight * 0.85) / this.canvasHeight;
    this.zoom = Math.max(0.1, Math.min(widthRatio, heightRatio, 1.0));

    this.panX = (parentWidth - this.canvasWidth * this.zoom) / 2;
    this.panY = (parentHeight - this.canvasHeight * this.zoom) / 2;

    this.applyTransform();
  }

  public applyTransform(): void {
    this.stageContainer.scale.set(this.zoom);
    this.stageContainer.position.set(this.panX, this.panY);
    this.onViewportChange(this.zoom, this.panX, this.panY);
  }
}
