import * as PIXI from "pixi.js";
import { ViewportManager } from "./ViewportManager";
import { SelectionManager } from "./SelectionManager";
import { useEditorStore } from "../store/EditorStore";

export class InteractionHandlers {
  private app: PIXI.Application;
  private viewportManager: ViewportManager;
  private selectionManager: SelectionManager;

  private activeDrag: {
    type: "move" | "resize";
    id: string;
    corner?: "tl" | "tr" | "bl" | "br";
    startX: number;
    startY: number;
    initialX: number;
    initialY: number;
    initialW: number;
    initialH: number;
  } | null = null;


  private isDraggingViewport: boolean = false;
  private dragStartX: number = 0;
  private dragStartY: number = 0;
  private lastPanX: number = 0;
  private lastPanY: number = 0;

  constructor(
    app: PIXI.Application,
    _stageContainer: PIXI.Container,
    viewportManager: ViewportManager,
    selectionManager: SelectionManager
  ) {
    this.app = app;
    this.viewportManager = viewportManager;
    this.selectionManager = selectionManager;

    this.setupListeners();
  }

  private handleMouseDown = (e: MouseEvent) => this.onMouseDown(e);
  private handleMouseMove = (e: MouseEvent) => this.onMouseMove(e);
  private handleMouseUp = () => this.onMouseUp();
  private handleWheel = (e: WheelEvent) => this.onWheel(e);

  private setupListeners(): void {
    const canvas = (this.app as any).canvas || (this.app as any).view;
    if (!canvas) return;

    canvas.addEventListener("mousedown", this.handleMouseDown);
    canvas.addEventListener("mousemove", this.handleMouseMove);
    canvas.addEventListener("mouseup", this.handleMouseUp);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
  }

  public destroy(): void {
    const canvas = (this.app as any).canvas || (this.app as any).view;
    if (!canvas) return;

    canvas.removeEventListener("mousedown", this.handleMouseDown);
    canvas.removeEventListener("mousemove", this.handleMouseMove);
    canvas.removeEventListener("mouseup", this.handleMouseUp);
    canvas.removeEventListener("wheel", this.handleWheel);
  }

  private onMouseDown(e: MouseEvent): void {
    if (e.button === 1 || e.button === 2 || (e.button === 0 && e.shiftKey)) {
      this.isDraggingViewport = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastPanX = this.viewportManager.panX;
      this.lastPanY = this.viewportManager.panY;
      e.preventDefault();
      return;
    }

    if (e.button === 0) {
      const canvas = (this.app as any).canvas || (this.app as any).view;
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const worldX = (mouseX - this.viewportManager.panX) / this.viewportManager.zoom;
      const worldY = (mouseY - this.viewportManager.panY) / this.viewportManager.zoom;

      const selectedIds = useEditorStore.getState().selectedIds;
      if (selectedIds.length === 1) {
        const id = selectedIds[0];
        const element = useEditorStore.getState().elements.find(el => el.id === id);
        const bounds = this.selectionManager.getSelectionBounds(id);

        if (element && !element.locked && bounds) {
          const handleSize = 12; 
          
          const hitTestRect = (hx: number, hy: number, hw: number, hh: number) => {
            return mouseX >= hx && mouseX <= hx + hw && mouseY >= hy && mouseY <= hy + hh;
          };

          const hitTestHandle = (hx: number, hy: number) => {
             return hitTestRect(hx - handleSize/2, hy - handleSize/2, handleSize, handleSize);
          };

          let cornerHit: "tl"|"tr"|"bl"|"br" | null = null;
          if (element.type !== "text") {
            if (hitTestHandle(bounds.x, bounds.y)) cornerHit = "tl";
            else if (hitTestHandle(bounds.x + bounds.width, bounds.y)) cornerHit = "tr";
            else if (hitTestHandle(bounds.x, bounds.y + bounds.height)) cornerHit = "bl";
            else if (hitTestHandle(bounds.x + bounds.width, bounds.y + bounds.height)) cornerHit = "br";
          }

          if (cornerHit) {
            this.activeDrag = {
              type: "resize", id, corner: cornerHit,
              startX: worldX, startY: worldY,
              initialX: element.x, initialY: element.y,
              initialW: element.width, initialH: element.height
            };
            return;
          }

          if (hitTestRect(bounds.x, bounds.y, bounds.width, bounds.height)) {
            this.activeDrag = {
              type: "move", id,
              startX: worldX, startY: worldY,
              initialX: element.x, initialY: element.y,
              initialW: element.width, initialH: element.height
            };
            return;
          }
        }
      }
    }
  }