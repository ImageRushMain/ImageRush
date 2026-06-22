import * as PIXI from "pixi.js";
import { useEditorStore } from "../store/EditorStore";

export class SelectionManager {
  private app: PIXI.Application;
  private stageContainer: PIXI.Container;
  private selectedIds: string[] = [];
  private onSelectionChange: (ids: string[]) => void;
  private overlayGraphics: PIXI.Graphics;

  constructor(
    app: PIXI.Application,
    stageContainer: PIXI.Container,
    onSelectionChange: (ids: string[]) => void
  ) {
    this.app = app;
    this.stageContainer = stageContainer;
    this.onSelectionChange = onSelectionChange;
    this.overlayGraphics = new PIXI.Graphics();
    this.app.stage.addChild(this.overlayGraphics);
  }

  public setSelection(ids: string[]): void {
    if (JSON.stringify(this.selectedIds) === JSON.stringify(ids)) return;
    this.selectedIds = ids;
    this.onSelectionChange(ids);
    this.drawSelectionBoxes();
  }

  public getSelection(): string[] {
    return this.selectedIds;
  }

  public getSelectionBounds(id: string): PIXI.Rectangle | null {
    const elementNode = this.stageContainer.children.find((child) => child.name === id);
    if (!elementNode) return null;
    return elementNode.getBounds();
  }

  public drawSelectionBoxes(): void {
    this.overlayGraphics.clear();

    if (this.selectedIds.length === 0) return;

    this.selectedIds.forEach((id) => {
      const elementNode = this.stageContainer.children.find((child) => child.name === id);
      if (!elementNode) return;

      const bounds = elementNode.getBounds();
      const handleSize = 8;

      // Draw bounding box (Support both Pixi v7 and v8)
      if (typeof (this.overlayGraphics as any).lineStyle === "function") {
        (this.overlayGraphics as any).lineStyle(2, 0x4f46e5, 1);
        (this.overlayGraphics as any).drawRect(bounds.x, bounds.y, bounds.width, bounds.height);
      } else {
        (this.overlayGraphics as any)
          .rect(bounds.x, bounds.y, bounds.width, bounds.height)
          .stroke({ color: 0x4f46e5, width: 2 });
      }

      const element = useEditorStore.getState().elements.find(el => el.id === id);

      // Draw 4 Resizing control handles
      if (element && element.type !== "text") {
        const corners = [
          { x: bounds.x, y: bounds.y }, // Top-Left
          { x: bounds.x + bounds.width, y: bounds.y }, // Top-Right
          { x: bounds.x, y: bounds.y + bounds.height }, // Bottom-Left
          { x: bounds.x + bounds.width, y: bounds.y + bounds.height }, // Bottom-Right
        ];

        corners.forEach((corner) => {
          if (typeof (this.overlayGraphics as any).lineStyle === "function") {
            (this.overlayGraphics as any).lineStyle(1, 0x4f46e5, 1);
            (this.overlayGraphics as any).beginFill(0xffffff, 1);
            (this.overlayGraphics as any).drawRect(corner.x - handleSize / 2, corner.y - handleSize / 2, handleSize, handleSize);
            (this.overlayGraphics as any).endFill();
          } else {
            (this.overlayGraphics as any)
              .rect(corner.x - handleSize / 2, corner.y - handleSize / 2, handleSize, handleSize)
              .fill({ color: 0xffffff })
              .stroke({ color: 0x4f46e5, width: 1 });
          }
        });
      }
    });
  }
}
