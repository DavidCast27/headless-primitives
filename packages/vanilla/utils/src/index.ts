export * from "./headless-element.js";
export * from "./form-associated-element.js";
export * from "./disabled-fieldset.js";
export * from "./focusable.js";
export * from "./uid.js";
export * from "./custom-element.js";
export * from "./overlay-position.js";
export * from "./positioner.js";
export * from "./covered-trigger.js";
export { closeOverlaysIn, dismissOverlayOnTopIn } from "./old-layers.js";
export * from "./menu-controller.js";
export * from "./trigger-tabindex.js";
export * from "./scroll-lock.js";
export * from "./property-values.js";
export * from "./layer.js";
export * from "./keyboard.js";
export * from "./parts.js";
export { ListNavigation, type ListOptions } from "./list-navigation.js";
export * from "./list-focus.js";
export * from "./focus-trap.js";
export * from "./modal.js";

/**
 * Handles roving tabindex for a group of elements.
 */
export class RovingTabindex {
  private _elements: HTMLElement[] = [];
  private _onSelect: (el: HTMLElement) => void;

  constructor(elements: HTMLElement[], onSelect: (el: HTMLElement) => void) {
    this._elements = elements;
    this._onSelect = onSelect;
  }

  updateElements(elements: HTMLElement[]) {
    this._elements = elements;
  }

  handleKeyDown(event: KeyboardEvent, currentElement: HTMLElement) {
    const currentIndex = this._elements.indexOf(currentElement);
    let nextIndex = -1;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        nextIndex = (currentIndex + 1) % this._elements.length;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        nextIndex = (currentIndex - 1 + this._elements.length) % this._elements.length;
        break;
      case "Home":
        event.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        event.preventDefault();
        nextIndex = this._elements.length - 1;
        break;
    }

    if (nextIndex !== -1) {
      const nextElement = this._elements[nextIndex];
      this._focusElement(nextElement);
      this._onSelect(nextElement);
    }
  }

  private _focusElement(el: HTMLElement) {
    this._elements.forEach((item) => {
      item.setAttribute("tabindex", "-1");
    });
    el.setAttribute("tabindex", "0");
    el.focus();
  }
}
