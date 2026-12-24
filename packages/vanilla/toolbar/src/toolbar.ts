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

// Syncs allowed per frame in reaction to mutations; the rest wait for the frame.
const MAX_SYNCS_PER_FRAME = 10;

// Tabindex that each item had before a toolbar managed it. Shared by all
// toolbars, so an item moved between two of them keeps its real original value.
const originalTabindex = new WeakMap<HTMLElement, string | null>();

// `hp-*` elements write their own default tabindex, so a "0" on them does not
// express a choice of the consumer.
const writesOwnTabindex = (el: HTMLElement) => el.localName.startsWith("hp-");

/**
 * hp-toolbar
 *
 * Toolbar container following the WAI-ARIA toolbar pattern.
 * Manages roving tabindex so only one item is in the tab sequence at a time.
 * Arrow Left/Right (horizontal) or Up/Down (vertical) navigate between items.
 * Home/End jump to the first/last item.
 *
 * The outermost toolbar owns the tabindex of every item inside it, including
 * those of a nested hp-toggle-group or hp-toolbar. The tab stop is the focused
 * item, else the last one used, else the default (see `_pickTabStop`).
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
  private _tabStop: HTMLElement | null = null;
  // Whether the stop was chosen by focus or by the consumer. Otherwise it is
  // derived from the DOM on each sync, so it does not depend on load order.
  private _chosen = false;
  private _managed = new Set<HTMLElement>();
  private _observer: MutationObserver | null = null;
  private _syncsThisFrame = 0;
  private _rovingTabindex = new RovingTabindex([], (focused) => {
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
    this._observer = new MutationObserver(this._handleMutations);
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributeFilter: ["tabindex", "disabled", "aria-disabled", "role", "href"],
    });
    requestAnimationFrame(() => {
      this._sync();
      this._syncTabStop();
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this.removeEventListener("focusin", this._handleFocusIn);
    this._observer?.disconnect();
    this._observer = null;
    this._managed.forEach((el) => this._release(el));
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
    return Array.from(this.querySelectorAll<HTMLElement>(TOOLBAR_ITEM_SELECTOR)).filter(
      (el) => !el.matches(":disabled, input[type='hidden']"),
    );
  }

  // Leaves "0" on one enabled item and "-1" on the others. Only writes values
  // that differ, so it settles in one pass.
  private _syncTabStop() {
    // Inside another toolbar the outermost one decides. A single writer is what
    // keeps nested toolbars from undoing each other's changes.
    if (!this.isConnected || this.parentElement?.closest("hp-toolbar")) return;

    const items = this._getItems();
    this._tabStop = this._pickTabStop(items);

    for (const el of items) {
      if (!originalTabindex.has(el)) originalTabindex.set(el, el.getAttribute("tabindex"));
      this._managed.add(el);
    }
    for (const el of this._managed) {
      if (!this.contains(el)) {
        this._release(el);
        continue;
      }
      const tabindex = el.getAttribute("tabindex");
      if (el === this._tabStop) {
        if (tabindex !== "0") el.setAttribute("tabindex", "0");
      } else if (items.includes(el) ? tabindex !== "-1" : tabindex === "0") {
        // A disabled item only loses a leftover "0"
        el.setAttribute("tabindex", "-1");
      }
    }
    // The state is up to date: drop the records of these writes
    this._observer?.takeRecords();
  }

  private _pickTabStop(items: HTMLElement[]): HTMLElement | null {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    // Managed items other than the stop have "-1", so a "0" was written by the
    // consumer to move the stop.
    const chosen =
      items.find((el) => el === activeElement) ??
      items.find(
        (el) =>
          el !== this._tabStop &&
          this._managed.has(el) &&
          !writesOwnTabindex(el) &&
          el.getAttribute("tabindex") === "0",
      );
    if (chosen) {
      this._chosen = true;
      return chosen;
    }

    const current = this._tabStop;
    if (this._chosen && current && items.includes(current)) {
      // A group takes the "0" away when another of its toggles is pressed
      return current.getAttribute("tabindex") === "0" ? current : this._checkedPeer(current, items);
    }

    // Default: the item authored with tabindex="0", else the first one
    this._chosen = false;
    const authored = items.find((el) => {
      const original = originalTabindex.has(el)
        ? originalTabindex.get(el)
        : el.getAttribute("tabindex");
      return original === "0" && !writesOwnTabindex(el);
    });
    return authored ?? (items.length > 0 ? this._checkedPeer(items[0], items) : null);
  }

  // A toggle or radio group is entered through its pressed or checked item.
  private _checkedPeer(el: HTMLElement, items: HTMLElement[]): HTMLElement {
    const group = el.closest("hp-toggle-group, [role='radiogroup']");
    const isChecked = (item: HTMLElement) =>
      item.matches("[aria-checked='true'], [aria-pressed='true']");
    if (!group || isChecked(el)) return el;
    return items.find((item) => group.contains(item) && isChecked(item)) ?? el;
  }

  // Gives an item that left the toolbar the tabindex it needs on its own.
  private _release(el: HTMLElement) {
    this._managed.delete(el);
    // Another toolbar manages it now, or this one was moved and will reconnect
    if (el.closest("hp-toolbar")?.isConnected) return;

    const original = originalTabindex.get(el) ?? null;
    originalTabindex.delete(el);
    if (el.localName === "hp-toggle" && !el.closest("hp-toggle-group")) {
      // Its default inside a toolbar is "-1". Without the attribute it takes the
      // right default when it connects; if it already has, supply it here.
      if (el.isConnected && !el.hasAttribute("disabled")) el.setAttribute("tabindex", "0");
      else el.removeAttribute("tabindex");
    } else if (!writesOwnTabindex(el)) {
      if (original === null) el.removeAttribute("tabindex");
      else el.setAttribute("tabindex", original);
    }
  }

  // Own writes never come back here, but other code may answer them with its
  // own observer. The limit keeps such a dispute from blocking the page.
  private _handleMutations = () => {
    if (this._syncsThisFrame === 0) {
      requestAnimationFrame(() => {
        this._syncsThisFrame = 0;
        this._syncTabStop();
      });
    }
    if (this._syncsThisFrame++ < MAX_SYNCS_PER_FRAME) this._syncTabStop();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    const items = this._getItems();
    if (items.length === 0) return;

    // Rebuild roving tabindex with current items in case DOM changed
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

  // When an item receives focus (e.g. via click), it becomes the tab stop
  private _handleFocusIn = () => {
    this._syncTabStop();
  };
}
