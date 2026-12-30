import {
  HeadlessElement,
  RovingTabindex,
  customElement,
  takeTabindexOutsideToolbar,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

export type ToolbarOrientation = "horizontal" | "vertical";

/**
 * Selector for all interactive toolbar items that participate in roving tabindex.
 * Matches native focusable controls and ARIA role equivalents.
 */
const TOOLBAR_ITEM_SELECTOR = [
  "button:not([disabled])",
  // The dismiss buttons of a tag group stay out of the tab sequence
  "[role='button']:not([aria-disabled='true']):not(hp-tag-dismiss)",
  // The trigger of an open accordion panel that cannot be collapsed: it still takes focus
  "[role='button'][data-hp-locked]",
  "[role='checkbox']:not([aria-disabled='true'])",
  "[role='radio']:not([aria-disabled='true'])",
  "[role='switch']:not([aria-disabled='true'])",
  "[role='combobox']:not([aria-disabled='true'])",
  "[role='menuitem']:not([aria-disabled='true'])",
  "input:not([disabled])",
  "select:not([disabled])",
  "a[href]",
  "hp-button:not([disabled]):not([aria-disabled='true'])",
  "hp-toggle:not([disabled]):not([aria-disabled='true'])",
].join(", ");

const POPUP =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], dialog, [popover]";

// Tabindex of each item before a toolbar first wrote it.
const originalTabindex = new WeakMap<Element, string | null>();

const isUsable = (el: HTMLElement) =>
  !el.matches(":disabled") && (el.checkVisibility?.({ checkVisibilityCSS: true }) ?? true);

/**
 * hp-toolbar
 *
 * Toolbar container following the WAI-ARIA toolbar pattern.
 * Manages roving tabindex so only one item is in the tab sequence at a time.
 * Arrow Left/Right (horizontal) or Up/Down (vertical) navigate between items.
 * Home/End jump to the first/last item.
 * If the tab stop is lost (disabled, hidden, removed...), another item gets it.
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
  // The aria-label that _sync() wrote last: any other one is the author's.
  private _ownLabel: string | null = null;
  // The aria-label that the author wrote last, which the label takes the place of.
  private _authorLabel: string | null = null;
  private _lastUsed: HTMLElement | null = null;
  private _observer: MutationObserver | null = null;
  private _checkPending = false;
  private _rovingTabindex = new RovingTabindex([], (focused) => {
    const currentItems = this._getItems();
    const index = currentItems.indexOf(focused);
    this.emit("focus-change", { index, item: focused });
  });

  @property({ type: String, reflect: true })
  get orientation(): ToolbarOrientation {
    return this._orientation;
  }
  set orientation(v: ToolbarOrientation) {
    this._orientation = v || "horizontal";
    this._sync();
  }

  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(v: string) {
    // React clears a property with null or undefined, and Vue with "".
    this._label = v ?? "";
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toolbar");
    this.setAttribute("role", "toolbar");
    this._sync();
    this._initRovingTabindex();
    this.addEventListener("keydown", this._handleKeyDown);
    this.addEventListener("focusin", this._handleFocusIn);
    document.addEventListener("keydown", this._handleTab, { capture: true, signal: this.signal });
    this._observer = new MutationObserver(this._handleMutations);
    this._observer.observe(this, { subtree: true, childList: true, attributes: true });
    requestAnimationFrame(() => {
      this._sync();
      this._initRovingTabindex();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this.removeEventListener("focusin", this._handleFocusIn);
    if (this._observer) this._restoreDeparted(this._observer.takeRecords());
    this._observer?.disconnect();
  }

  private _sync() {
    this.setAttribute("orientation", this._orientation);
    this.setAttribute("aria-orientation", this._orientation);
    // The name waits for the toolbar to connect: before that, the attributes of the markup
    // may not all be there, and the aria-label of the author is one of them.
    if (!this.isConnected) return;
    const current = this.getAttribute("aria-label");
    // A copy of a toolbar brings the aria-label that the label wrote in the original: with
    // nothing written here yet, the text of the label is not the author's.
    const isCopied = this._ownLabel === null && this._label !== "" && current === this._label;
    // Also when the author removed it. One that reads the same as the last one written here
    // cannot be told apart, and is not taken as the author's.
    if (current !== this._ownLabel && !isCopied) this._authorLabel = current;
    // The label is the name while it has a value. Without one, the name is the author's
    // aria-label, then the one that aria-labelledby gives, then the default one.
    const unlabelled =
      this._authorLabel ?? (this.hasAttribute("aria-labelledby") ? null : "Toolbar");
    this._ownLabel = this._label || unlabelled;
    if (this._ownLabel === null) this.removeAttribute("aria-label");
    else if (current !== this._ownLabel) this.setAttribute("aria-label", this._ownLabel);
  }

  private _getItems(): HTMLElement[] {
    return Array.from(this.querySelectorAll<HTMLElement>(TOOLBAR_ITEM_SELECTOR));
  }

  private _isInPopup(el: Element): boolean {
    return this.contains(el.closest(POPUP));
  }

  private _initRovingTabindex() {
    const items = this._getItems();
    if (items.length === 0) return;
    this._remember(items);

    // Check if any item already has tabindex="0"; if not, set first item
    const hasFocusable = items.some((el) => el.getAttribute("tabindex") === "0");
    if (!hasFocusable) {
      items[0].setAttribute("tabindex", "0");
      items.slice(1).forEach((el) => el.setAttribute("tabindex", "-1"));
    } else {
      // Ensure all non-active items have tabindex="-1"
      items.forEach((el) => {
        if (el.getAttribute("tabindex") !== "0") {
          el.setAttribute("tabindex", "-1");
        }
      });
    }
  }

  private _remember(items: HTMLElement[]) {
    for (const el of items) {
      if (originalTabindex.has(el)) continue;
      // The "-1" of a trigger enabled inside the toolbar is not its own value, and
      // neither is the "0" that it has as the tab stop. Any other value was written later.
      const outside = takeTabindexOutsideToolbar(el);
      const current = el.getAttribute("tabindex");
      const isOwn = outside === undefined || (current !== "-1" && current !== "0");
      originalTabindex.set(el, isOwn ? current : outside);
    }
  }

  // Gives "0" to one item when no usable item has it. Never takes it away from
  // others, so it cannot compete with the components or code that also write it.
  private _ensureTabStop() {
    // An outer toolbar counts these items as its own, except in a popup
    const outer = this.parentElement?.closest("hp-toolbar");
    if (outer && !outer.contains(this.closest(POPUP))) return;

    const items = this._getItems();
    if (items.some((el) => el.getAttribute("tabindex") === "0" && isUsable(el))) return;

    const usable = items.filter(isUsable);
    // A stop inside a popup is lost when it closes
    const outside = usable.filter((el) => !this._isInPopup(el));
    const candidates = outside.length > 0 ? outside : usable;
    const last = candidates.find((el) => el === this._lastUsed);
    (last ?? this._checkedPeer(candidates))?.setAttribute("tabindex", "0");
  }

  // The first item or, if it is in a toggle or radio group, the pressed or
  // checked one of that group.
  private _checkedPeer(items: HTMLElement[]): HTMLElement | undefined {
    const group = items[0]?.closest("hp-toggle-group, [role='radiogroup']");
    const checked = items.find(
      (el) => group?.contains(el) && el.matches("[aria-checked='true'], [aria-pressed='true']"),
    );
    return checked ?? items[0];
  }

  // Items that left keep the "-1" of the toolbar, which makes them unreachable.
  private _restoreDeparted(records: MutationRecord[]) {
    const departed = new Set<Element>();
    for (const { type, attributeName, target, removedNodes } of records) {
      // Written after it left, so not by the toolbar
      if (attributeName === "tabindex") departed.delete(target as Element);
      if (type !== "childList") continue;
      for (const node of removedNodes) {
        if (node instanceof Element)
          [node, ...node.querySelectorAll("*")].forEach((el) => departed.add(el));
      }
    }
    for (const el of departed) {
      if (el.closest("hp-toolbar")) continue;
      // A trigger enabled inside the toolbar can leave before it was remembered
      const outside = takeTabindexOutsideToolbar(el);
      const original = originalTabindex.has(el) ? originalTabindex.get(el) : outside;
      if (original === undefined) continue;
      originalTabindex.delete(el);
      if (el.getAttribute("tabindex") !== "-1") continue;

      if (original !== null) el.setAttribute("tabindex", original);
      else if (el.matches("button, input, select, a[href]")) el.removeAttribute("tabindex");
      else if (!el.matches("[disabled], [aria-disabled='true']:not([data-hp-locked])"))
        el.setAttribute("tabindex", "0");
    }
  }

  // Checking once per frame keeps the page responsive even if other code
  // answers each write with another one.
  private _handleMutations = (records: MutationRecord[]) => {
    this._restoreDeparted(records);
    if (this._checkPending) return;
    this._checkPending = true;
    requestAnimationFrame(() => {
      this._checkPending = false;
      this._ensureTabStop();
    });
  };

  // Changes outside the toolbar (an ancestor, a stylesheet) are not observed, so
  // check again right before the browser moves focus.
  private _handleTab = (e: KeyboardEvent) => {
    if (e.key === "Tab") this._ensureTabStop();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    const items = this._getItems();
    if (items.length === 0) return;

    const target = e.target as HTMLElement;
    // They move the caret or change the value, and focus would leave the popup.
    if (this._isInPopup(target) && target.matches("input, select")) return;
    // The trigger, or the one around the focused button, used this key to open its
    // popup, whose items follow it. Skipping the ones not shown yet would move
    // focus past the popup.
    const trigger = target.closest("[aria-haspopup], [role='combobox']");
    const opensPopup = e.defaultPrevented && this.contains(trigger);
    // Rebuild roving tabindex with current items in case DOM changed. Focusing
    // an item that is not usable does nothing, so navigation would get stuck on it.
    this._rovingTabindex.updateElements(
      items.filter((el) => el === target || opensPopup || isUsable(el)),
    );

    // Only handle navigation keys if focus is inside a toolbar item
    const isFocusedItem = items.includes(target);
    if (!isFocusedItem) return;
    this._remember(items);

    const isHorizontal = this._orientation === "horizontal";
    const prevKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
    const nextKey = isHorizontal ? "ArrowRight" : "ArrowDown";

    if (e.key === prevKey || e.key === nextKey || e.key === "Home" || e.key === "End") {
      this._rovingTabindex.handleKeyDown(e, target);
    }
  };

  private _handleFocusIn = (e: FocusEvent) => {
    const items = this._getItems();
    if (items.length === 0) return;

    const target = e.target as HTMLElement;
    if (!items.includes(target)) return;
    this._remember(items);
    // An item in a popup is gone once that closes: the place in the toolbar is its trigger.
    if (!this._isInPopup(target)) this._lastUsed = target;

    // When an item receives focus (e.g. via click), update roving tabindex state
    items.forEach((el) => el.setAttribute("tabindex", "-1"));
    target.setAttribute("tabindex", "0");
  };
}
