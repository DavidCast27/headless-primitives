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

// Their own `disabled` counts even if a role makes them match. A disabled ancestor
// does not: it can change without the toolbar noticing.
const NOT_AN_ITEM = "button[disabled], input[disabled], select[disabled], input[type='hidden']";

// Popups have their own focus rules, so the toolbar leaves the tabindex of their
// content alone. A stop placed there would be lost when the popup closes.
// The tags cover popups that have not upgraded yet and so lack their role.
const POPUP = [
  "[role='dialog']",
  "[role='alertdialog']",
  "[role='menu']",
  "[role='listbox']",
  "dialog",
  "[popover]",
  "hp-popover-content",
  "hp-dialog-content",
  "hp-alert-dialog-content",
  "hp-drawer-content",
  "hp-dropdown-menu-content",
  "hp-select-content",
].join(", ");

// The outermost toolbar around an element, without leaving the popup it is in.
function ownerOf(el: Element): Element | null {
  const next = (from: Element) => from.parentElement?.closest(`hp-toolbar, ${POPUP}`) ?? null;
  let owner: Element | null = null;
  for (let ancestor = next(el); ancestor?.localName === "hp-toolbar"; ancestor = next(ancestor))
    owner = ancestor;
  return owner;
}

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
 * those of a nested hp-toggle-group or hp-toolbar, but not the content of
 * popups. The tab stop is the focused item, else the last one used, else the
 * default (see `_pickTabStop`).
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
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this.removeEventListener("focusin", this._handleFocusIn);
    const rewritten = this._takeRewritten();
    this._observer?.disconnect();
    this._observer = null;
    this._managed.forEach((el) => this._release(el, rewritten));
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
      (el) => !el.matches(NOT_AN_ITEM),
    );
  }

  // Leaves "0" on one enabled item and "-1" on the others. Only writes values
  // that differ, so it settles in one pass.
  private _syncTabStop(records?: MutationRecord[]) {
    const rewritten = this._takeRewritten(records);
    if (!this.isConnected) return;

    // A toolbar nested in another one owns nothing. A single writer is what keeps
    // them from undoing each other's changes.
    const items = this._getItems().filter((el) => ownerOf(el) === this);
    this._tabStop = this._pickTabStop(items);

    for (const el of items) this._write(el, el === this._tabStop ? "0" : "-1");
    for (const el of this._managed) {
      if (items.includes(el)) continue;
      // It left, or someone else wrote it after it stopped being an item
      if (ownerOf(el) !== this || rewritten.has(el)) this._release(el, rewritten);
      else if (el.getAttribute("tabindex") === "0") this._write(el, "-1");
    }
    // The state is up to date: drop the records of these writes, so that only
    // those of others remain
    this._observer?.takeRecords();
  }

  private _write(el: HTMLElement, tabindex: string) {
    const current = el.getAttribute("tabindex");
    if (!originalTabindex.has(el)) originalTabindex.set(el, current);
    this._managed.add(el);
    if (current !== tabindex) el.setAttribute("tabindex", tabindex);
  }

  // Elements whose tabindex was written by someone else since the last sync.
  // Records also cover elements that have just left the toolbar.
  private _takeRewritten(records = this._observer?.takeRecords() ?? []): Set<Node> {
    return new Set(records.filter((r) => r.attributeName === "tabindex").map((r) => r.target));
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

  // Gives an element back the tabindex it had, unless someone else set one since.
  private _release(el: HTMLElement, rewritten: Set<Node>) {
    this._managed.delete(el);
    // Another toolbar manages it now, or this one was moved and will reconnect
    if (ownerOf(el)?.isConnected) return;

    let tabindex = originalTabindex.get(el) ?? null;
    originalTabindex.delete(el);
    if (rewritten.has(el)) return;

    if (writesOwnTabindex(el)) {
      // It found the toolbar's value and did not write its default, so supply it
      // here. While detached it is left without one: it writes it on connection.
      if (el.isConnected) tabindex ??= "0";
      if (el.matches("[disabled], [aria-disabled='true']") && tabindex === "0") tabindex = null;
    }
    if (tabindex === null) el.removeAttribute("tabindex");
    else el.setAttribute("tabindex", tabindex);
  }

  // Own writes never come back here, but other code may answer them with its
  // own observer. The limit keeps such a dispute from blocking the page.
  private _handleMutations = (records: MutationRecord[]) => {
    if (this._syncsThisFrame === 0) {
      requestAnimationFrame(() => {
        this._syncsThisFrame = 0;
        this._syncTabStop();
      });
    }
    if (this._syncsThisFrame++ < MAX_SYNCS_PER_FRAME) this._syncTabStop(records);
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
