import { HeadlessElement, RovingTabindex, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

export type ToolbarOrientation = "horizontal" | "vertical";

/**
 * Selector for all interactive toolbar items that participate in roving tabindex.
 * Matches native focusable controls and ARIA role equivalents.
 */
const TOOLBAR_ITEM_SELECTOR = [
  "button:not([disabled])",
  "[role='button']:not([aria-disabled='true'])",
  "[role='checkbox']:not([aria-disabled='true'])",
  "[role='radio']:not([aria-disabled='true'])",
  "[role='combobox']:not([aria-disabled='true'])",
  "[role='menuitem']:not([aria-disabled='true'])",
  "input:not([disabled])",
  "select:not([disabled])",
  "a[href]",
  "hp-button:not([disabled]):not([aria-disabled='true'])",
  "hp-toggle:not([disabled]):not([aria-disabled='true'])",
].join(", ");

// Tabindex each item had before a toolbar took it over. Shared between toolbars
// so that an item moved from one to another keeps its real original value.
const originalTabindex = new WeakMap<HTMLElement, string | null>();

/**
 * hp-toolbar
 *
 * Toolbar container following the WAI-ARIA toolbar pattern.
 * Manages roving tabindex so only one item is in the tab sequence at a time.
 * Arrow Left/Right (horizontal) or Up/Down (vertical) navigate between items.
 * Home/End jump to the first/last item.
 *
 * @element hp-toolbar
 *
 * @attr {string} orientation - "horizontal" (default) or "vertical"
 * @attr {string} label - Accessible label set as aria-label
 *
 * @fires hp-focus-change - Fired when keyboard navigation moves focus; detail: { index: number, item: HTMLElement }
 */
@customElement("hp-toolbar")
export class HeadlessToolbar extends HeadlessElement {
  private _orientation: ToolbarOrientation = "horizontal";
  private _label = "";
  private _current: HTMLElement | null = null;
  private _managed = new Set<HTMLElement>();
  private _observer: MutationObserver | null = null;
  private _rovingTabindex = new RovingTabindex([], (focused) => {
    this._current = focused;
    this.emit("focus-change", { index: this._getItems().indexOf(focused), item: focused });
  });

  @property({ type: String, reflect: true })
  get orientation(): ToolbarOrientation {
    return this._orientation;
  }
  set orientation(v: ToolbarOrientation) {
    this._orientation = v;
    this._sync();
  }

  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(v: string) {
    this._label = v;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toolbar");
    this.setAttribute("role", "toolbar");
    this._sync();
    this._syncTabStop();
    this.addEventListener("keydown", this._handleKeyDown);
    this.addEventListener("focusin", this._handleFocusIn);
    this._observer = new MutationObserver(() => this._syncTabStop());
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributeFilter: ["disabled", "aria-disabled", "tabindex"],
    });
    requestAnimationFrame(() => {
      this._sync();
      if (this.isConnected) this._syncTabStop();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this.removeEventListener("focusin", this._handleFocusIn);
    this._observer?.disconnect();
    this._releaseDeparted();
  }

  private _sync() {
    this.setAttribute("orientation", this._orientation);
    this.setAttribute("aria-orientation", this._orientation);
    if (this._label) {
      this.setAttribute("aria-label", this._label);
    } else if (!this.hasAttribute("aria-labelledby")) {
      // Keep whatever aria-label was previously set, or set a default
      if (!this.hasAttribute("aria-label")) {
        this.setAttribute("aria-label", "Toolbar");
      }
    }
  }

  private _getItems(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>(TOOLBAR_ITEM_SELECTOR));
  }

  // The toolbar owns its items' tabindex: exactly one enabled item has "0".
  private _syncTabStop() {
    this._releaseDeparted();
    const items = this._getItems();

    if (!this._current || !items.includes(this._current)) {
      // A "0" authored on a native control picks the initial stop. Custom
      // elements give themselves "0" by default, so theirs says nothing.
      const authored = items.find(
        (el) => el.getAttribute("tabindex") === "0" && !el.localName.startsWith("hp-"),
      );
      this._current = authored ?? items[0] ?? null;
    }

    for (const el of items) {
      if (!originalTabindex.has(el)) originalTabindex.set(el, el.getAttribute("tabindex"));
      this._managed.add(el);
    }

    for (const el of this._managed) {
      // Disabled items only need a leftover "0" demoted.
      if (!items.includes(el) && el.getAttribute("tabindex") !== "0") continue;
      const tabindex = el === this._current ? "0" : "-1";
      // Writing an unchanged value would retrigger the observer forever.
      if (el.getAttribute("tabindex") !== tabindex) el.setAttribute("tabindex", tabindex);
    }
  }

  // Gives items that left the toolbar their own tabindex back.
  private _releaseDeparted() {
    for (const el of this._managed) {
      if (this.contains(el)) continue;
      this._managed.delete(el);
      if (el.closest("hp-toolbar")) continue;

      // Custom elements without an original value need "0" to stay tabbable.
      const value = originalTabindex.get(el) ?? (el.localName.startsWith("hp-") ? "0" : null);
      const disabled = el.matches("[disabled], [aria-disabled='true']");
      if (value === null || (value === "0" && disabled)) el.removeAttribute("tabindex");
      else el.setAttribute("tabindex", value);
      originalTabindex.delete(el);
    }
  }

  private _handleKeyDown = (e: KeyboardEvent) => {
    // Claim items that the observer has not delivered yet
    this._syncTabStop();
    const items = this._getItems();
    if (items.length === 0) return;

    this._rovingTabindex.updateElements(items);

    const target = e.target as HTMLElement;
    // Only handle navigation keys if focus is inside a toolbar item
    const isFocusedItem = items.includes(target);
    if (!isFocusedItem) return;

    const isHorizontal = this._orientation === "horizontal";
    const prevKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
    const nextKey = isHorizontal ? "ArrowRight" : "ArrowDown";

    if (e.key === prevKey || e.key === nextKey || e.key === "Home" || e.key === "End") {
      this._rovingTabindex.handleKeyDown(e, target);
    }
  };

  private _handleFocusIn = (e: FocusEvent) => {
    const target = e.target as HTMLElement;
    if (!this._getItems().includes(target)) return;

    // When an item receives focus (e.g. via click), it becomes the tab stop
    this._current = target;
    this._syncTabStop();
  };
}
