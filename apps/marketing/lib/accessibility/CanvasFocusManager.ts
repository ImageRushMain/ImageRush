export class CanvasFocusManager {
  private canvas: HTMLCanvasElement;
  private container: HTMLElement;

  constructor(canvas: HTMLCanvasElement, container: HTMLElement) {
    this.canvas = canvas;
    this.container = container;
    this.setupAriaAttributes();
    this.bindFocusEvents();
  }

  private setupAriaAttributes(): void {
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", "Interactive 3D canvas rendering promotional glass graphics and animations.");
    
    // Allow canvas focus
    this.canvas.tabIndex = 0;
  }

  private bindFocusEvents(): void {
    this.canvas.addEventListener("keydown", this.handleKeyDown);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      // Escape the 3D interaction window, returning focus to the document header
      this.canvas.blur();
      const skipLink = document.getElementById("skip-to-content");
      if (skipLink) {
        skipLink.focus();
      } else {
        // Fallback to active parent element
        const parentFocusable = this.container.parentElement;
        if (parentFocusable) {
          parentFocusable.focus();
        }
      }
    }
  };

  public dispose(): void {
    this.canvas.removeEventListener("keydown", this.handleKeyDown);
  }
}
