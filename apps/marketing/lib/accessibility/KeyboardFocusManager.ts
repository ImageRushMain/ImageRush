export class KeyboardFocusManager {
  private container: HTMLElement;
  private focusableElements: HTMLElement[] = [];
  private firstElement!: HTMLElement;
  private lastElement!: HTMLElement;

  constructor(container: HTMLElement) {
    this.container = container;
    this.updateFocusableElements();
  }

  public updateFocusableElements(): void {
    const selector = 'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, [tabindex="0"], [contenteditable]';
    this.focusableElements = Array.from(this.container.querySelectorAll(selector)) as HTMLElement[];
    
    if (this.focusableElements.length > 0) {
      this.firstElement = this.focusableElements[0];
      this.lastElement = this.focusableElements[this.focusableElements.length - 1];
    }
  }

  public handleTabKey(event: KeyboardEvent): void {
    this.updateFocusableElements(); // Refresh to catch dynamic step elements
    if (this.focusableElements.length === 0) return;

    if (event.shiftKey) {
      // If user tabs backward (Shift+Tab) on the first element, loop to the last element
      if (document.activeElement === this.firstElement) {
        this.lastElement.focus();
        event.preventDefault();
      }
    } else {
      // If user tabs forward on the last element, loop back to the first element
      if (document.activeElement === this.lastElement) {
        this.firstElement.focus();
        event.preventDefault();
      }
    }
  }

  public setInitialFocus(): void {
    if (this.firstElement) {
      this.firstElement.focus();
    }
  }
}
