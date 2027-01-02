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
  // A hidden input, such as the one that carries the value of hp-select, takes no focus
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "a[href]",
  "hp-button:not([disabled]):not([aria-disabled='true'])",
  "hp-toggle:not([disabled]):not([aria-disabled='true'])",
].join(", ");

const POPUP =
  "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox'], dialog, [popover]";

// A group that gives tabindex="0" to one of its items: the pressed or checked one.
const GROUP = "hp-toggle-group, [role='radiogroup']";

// Tabindex of each item before a toolbar first wrote it.
const originalTabindex = new WeakMap<Element, string | null>();

// Items that had tabindex="0" then, written by the author.
const authorStops = new WeakSet<Element>();

// Elements whose tabindex attribute a toolbar added. It can do so before the component of
// the element connects, and the attribute stays in that place when its value changes.
const addedTabindex = new WeakSet<Element>();

// Whether the tabindex of the item is one that the author did not write. A component that
// makes itself focusable writes `data-hp-component` first and its tabindex after it, so a
// tabindex that comes before was already there. A group writes the one of its items.
function isComponentTabindex(el: Element): boolean {
  const names = el.getAttributeNames();
  const component = names.indexOf("data-hp-component");
  const isOwn = component !== -1 && component < names.indexOf("tabindex");
  return isOwn || addedTabindex.has(el) || el.closest(GROUP) !== null;
}

const hasTabStop = (el: Element) => el.getAttribute("tabindex") === "0";

// Writes only a change: the observers get a record of every write.
function setTabindex(el: Element, value: "0" | "-1") {
  if (!el.hasAttribute("tabindex")) addedTabindex.add(el);
  if (el.getAttribute("tabindex") !== value) el.setAttribute("tabindex", value);
}

const isUsable = (el: HTMLElement) =>
  !el.matches(":disabled") && (el.checkVisibility?.({ checkVisibilityCSS: true }) ?? true);

const isEnabled = (el: HTMLElement) => !el.matches(":disabled");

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
  // The item that the toolbar gave the tab stop to because nothing chose one: the first
  // item. Until the toolbar is used, an item that arrives before it takes the tab stop.
  private _fallback: HTMLElement | null = null;
  private _used = false;
  private _known = new WeakSet<Element>();
  // The items that had the tab stop when the last check ended, and what changed since
  // then: the elements whose tabindex was written, and whether any was disabled or
  // enabled. Together they tell a tab stop that the page moved from a component that
  // wrote its own tabindex again.
  private _held = new WeakSet<Element>();
  private _rewritten = new Set<Element>();
  private _disabledChanged = false;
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
    this._restoreDefaults();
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

  // Whether the tabindex="0" of the item is the one that a component gave to itself to be
  // focusable. That is a default and not a choice, so it does not make the item the tab
  // stop. Not in a popup, which has its own tab sequence, nor in a group. The item that
  // the user left has the tab stop, unless the toolbar had to give it to another one.
  private _isOwnDefault(el: HTMLElement): boolean {
    return (
      hasTabStop(el) &&
      el.hasAttribute("data-hp-component") &&
      el !== this._fallback &&
      (el !== this._lastUsed || this._fallback !== null) &&
      !authorStops.has(el) &&
      !el.closest(GROUP) &&
      !this._isInPopup(el)
    );
  }

  private _initRovingTabindex() {
    const items = this._getItems();
    if (items.length === 0) return;
    const arrived = this._takeArrived(items);
    this._remember(items);
    // In a toolbar that is defined late, an item can have focus already
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    const focused = items.find((el) => el === activeElement);
    if (focused) return this._use(focused, items);

    const defaults = new Set(items.filter((el) => this._isOwnDefault(el)));
    // A stop inside a popup is lost when it closes
    const chosen = items.filter(
      (el) => hasTabStop(el) && !defaults.has(el) && el !== this._fallback && !this._isInPopup(el),
    );
    if (chosen.length === 0) {
      this._placeFallback(items, arrived, this._isShown() ? isUsable : this._canShow);
    } else if (chosen.some((el) => authorStops.has(el))) {
      this._moveFallback(null);
    }

    // The rest leave the tab sequence. A default that cannot be reached stays: the content
    // of a closed popup is not known as such until its component has set it up.
    for (const el of items) {
      if (el === this._fallback) continue;
      if (!hasTabStop(el) || (defaults.has(el) && isUsable(el))) setTabindex(el, "-1");
    }
    this._hold(items);
  }

  // Remembers the items that have the tab stop, other than by the default of a component.
  private _hold(items: HTMLElement[]) {
    const isHeld = (el: HTMLElement) =>
      hasTabStop(el) && !this._isInPopup(el) && !this._isOwnDefault(el);
    this._held = new WeakSet(items.filter(isHeld));
  }

  // The items that the toolbar sees for the first time.
  private _takeArrived(items: HTMLElement[]): HTMLElement[] {
    const arrived = items.filter((el) => !this._known.has(el));
    for (const el of arrived) this._known.add(el);
    return arrived;
  }

  // Whether the tab stop that the toolbar gave stays where it is. It does while its item
  // can be used, like the one that the user left. Until the toolbar is used, an item that
  // arrives before it takes it, so that the first item has the tab stop.
  private _keepsFallback(
    items: HTMLElement[],
    arrived: HTMLElement[],
    canUse: (el: HTMLElement) => boolean,
  ): boolean {
    const given = this._fallback;
    if (!given || !hasTabStop(given) || !items.includes(given)) return false;
    if (!canUse(given) || this._isInPopup(given)) return false;
    if (this._used) return true;
    const before = items.slice(0, items.indexOf(given));
    return !before.some((el) => arrived.includes(el) && canUse(el) && !this._isInPopup(el));
  }

  // Nothing in a toolbar that is hidden can be used, and the toolbar is not told when it
  // is shown: the tab stop has to be in place by then, on an item that is enabled.
  private _isShown(): boolean {
    return this.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;
  }

  // What can be told of an item while the toolbar is not shown: it is enabled, and neither
  // it nor an element around it, inside the toolbar, has `display: none`. The `hidden`
  // attribute gives that value. Visibility is inherited from what hides the toolbar.
  private _canShow = (el: HTMLElement): boolean => {
    if (!isEnabled(el)) return false;
    for (let node: HTMLElement | null = el; node && node !== this; node = node.parentElement) {
      if (getComputedStyle(node).display === "none") return false;
    }
    return true;
  };

  // Puts the tab stop that nothing chose on the first item that can take it, or on the
  // checked one of its group. Not in a popup: its content cannot be reached while it is
  // closed.
  private _placeFallback(
    items: HTMLElement[],
    arrived: HTMLElement[],
    canUse: (el: HTMLElement) => boolean,
  ) {
    if (this._keepsFallback(items, arrived, canUse)) return;
    const outside = items.filter((el) => !this._isInPopup(el));
    this._moveFallback(this._checkedPeer(outside.filter(canUse)) ?? outside[0] ?? items[0]);
  }

  // Gives the tab stop to `item` because nothing chose one, and takes it from the item
  // that had it for that reason. Unless that one turned out to be in a popup, where the
  // tabindex belongs to the popup.
  private _moveFallback(item: HTMLElement | null) {
    const previous = this._fallback;
    this._fallback = item;
    const isStop = previous && previous !== item && hasTabStop(previous);
    if (isStop && this.contains(previous) && !this._isInPopup(previous)) {
      setTabindex(previous, "-1");
    }
    if (!item) return;
    this._remember([item]);
    setTabindex(item, "0");
    // The item that the user left could not take the tab stop. Enabled or shown again
    // with the "0" that it had, it would be a second tab stop.
    const left = this._lastUsed;
    if (!left || left === item) return;
    if (hasTabStop(left) && this.contains(left) && !this._isInPopup(left)) setTabindex(left, "-1");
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
      if (current === "0" && !isComponentTabindex(el)) authorStops.add(el);
    }
  }

  // Gives "0" to one item when no usable item has it by choice. From the others it only
  // takes the "0" that a component wrote on itself, and the one that the toolbar gave to
  // the first item, so it cannot compete with the code that moves the tab stop.
  private _ensureTabStop() {
    // An outer toolbar counts these items as its own, except in a popup
    const outer = this.parentElement?.closest("hp-toolbar");
    if (outer && !outer.contains(this.closest(POPUP))) {
      this._rewritten.clear();
      return;
    }

    const items = this._getItems();
    const arrived = this._takeArrived(items);
    this._check(items, arrived);
    this._hold(items);
    this._rewritten.clear();
    this._disabledChanged = false;
  }

  private _check(items: HTMLElement[], arrived: HTMLElement[]) {
    if (!this._isShown()) {
      this._remember(items.filter(hasTabStop));
      const isStop = (el: HTMLElement) =>
        hasTabStop(el) && !this._isInPopup(el) && this._canShow(el);
      const outside = items.filter(isStop);
      this._adoptMovedStop(items, outside, arrived, this._canShow);
      const isChosen = (el: HTMLElement) => !this._isOwnDefault(el) && el !== this._fallback;
      if (!outside.some(isChosen)) this._placeFallback(items, arrived, this._canShow);
      return;
    }
    const stops = items.filter((el) => hasTabStop(el) && isUsable(el));
    // Only the ones that may lose their "0" here. The tabindex of the others can still
    // change before the toolbar takes them as items.
    this._remember(stops);
    this._adoptMovedStop(items, stops, arrived, isUsable);
    const defaults = stops.filter((el) => this._isOwnDefault(el));
    const chosen = stops.filter((el) => !defaults.includes(el) && el !== this._fallback);

    if (chosen.length === 0 && !this._keepsFallback(items, arrived, isUsable)) {
      const usable = items.filter(isUsable);
      // A stop inside a popup is lost when it closes
      const outside = usable.filter((el) => !this._isInPopup(el));
      const candidates = outside.length > 0 ? outside : usable;
      const last = candidates.find((el) => el === this._lastUsed);
      const stop = last ?? this._checkedPeer(candidates);
      if (stop) this._moveFallback(stop);
    } else if (chosen.some((el) => authorStops.has(el))) {
      this._moveFallback(null);
    }
    for (const el of defaults) {
      if (el !== this._fallback) setTabindex(el, "-1");
    }
  }

  // A page that runs the tab stop itself takes the "0" from the item that has it and
  // writes it on another one. On a component, that "0" looks like its default, which the
  // toolbar would take back. The component becomes the item in use instead.
  //
  // A component that is enabled again also writes its "0", and its trigger comes back
  // with "-1". So this takes only what cannot be that: since the last check, both values
  // were written, the item that had the tab stop got "-1", and nothing was disabled or
  // enabled.
  private _adoptMovedStop(
    items: HTMLElement[],
    stops: HTMLElement[],
    arrived: HTMLElement[],
    canUse: (el: HTMLElement) => boolean,
  ) {
    if (this._disabledChanged) return;
    // With a stop that was chosen, the defaults are still defaults
    if (!stops.every((el) => this._isOwnDefault(el))) return;
    const wasTaken = (el: HTMLElement) =>
      this._held.has(el) &&
      this._rewritten.has(el) &&
      el.getAttribute("tabindex") === "-1" &&
      canUse(el);
    if (!items.some(wasTaken)) return;
    // The "0" of a component that arrives is the one that it gave itself
    const moved = stops.find((el) => this._rewritten.has(el) && !arrived.includes(el));
    if (!moved) return;
    this._fallback = null;
    this._lastUsed = moved;
  }

  // The first item or, if it is in a toggle or radio group, the pressed or
  // checked one of that group.
  private _checkedPeer(items: HTMLElement[]): HTMLElement | undefined {
    const group = items[0]?.closest(GROUP);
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
      if (!this.contains(el)) this._known.delete(el);
      if (el.closest("hp-toolbar")) continue;
      // A trigger enabled inside the toolbar can leave before it was remembered
      const outside = takeTabindexOutsideToolbar(el);
      const original = originalTabindex.has(el) ? originalTabindex.get(el) : outside;
      if (original === undefined) continue;
      originalTabindex.delete(el);
      authorStops.delete(el);
      if (el.getAttribute("tabindex") !== "-1") continue;

      if (original !== null) {
        el.setAttribute("tabindex", original);
      } else if (el.matches("button, input, select, a[href]")) {
        el.removeAttribute("tabindex");
        addedTabindex.delete(el);
      } else if (!el.matches("[disabled], [aria-disabled='true']:not([data-hp-locked])"))
        el.setAttribute("tabindex", "0");
    }
  }

  // A toolbar that is removed does not see its items leave. A component that is used
  // again elsewhere needs the tabindex="0" that it gave itself. The toolbar takes it
  // again if it is connected again.
  private _restoreDefaults() {
    for (const el of this._getItems()) {
      const isDefault = originalTabindex.get(el) === "0" && !authorStops.has(el);
      const isOwn = el.hasAttribute("data-hp-component") && !el.closest(GROUP);
      if (isDefault && isOwn && el.getAttribute("tabindex") === "-1") {
        el.setAttribute("tabindex", "0");
      }
    }
  }

  // Checking once per frame keeps the page responsive even if other code
  // answers each write with another one.
  private _handleMutations = (records: MutationRecord[]) => {
    this._restoreDeparted(records);
    for (const { attributeName, target } of records) {
      if (attributeName === "tabindex") this._rewritten.add(target as Element);
      if (attributeName === "disabled" || attributeName === "aria-disabled") {
        this._disabledChanged = true;
      }
    }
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
    if (e.key !== "Tab") return;
    // What the observer has not delivered yet
    const records = this._observer?.takeRecords() ?? [];
    if (records.length > 0) this._handleMutations(records);
    this._ensureTabStop();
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
    const target = e.target as HTMLElement;
    if (items.includes(target)) this._use(target, items);
  };

  // `target` has focus: it is the tab stop, and the only one.
  private _use(target: HTMLElement, items: HTMLElement[]) {
    this._remember(items);
    // An item in a popup is gone once that closes: the place in the toolbar is its trigger.
    if (!this._isInPopup(target)) this._lastUsed = target;
    // The user chose an item: the tab stop no longer follows the first one
    this._fallback = null;
    this._used = true;

    // When an item receives focus (e.g. via click), update roving tabindex state
    for (const el of items) if (el !== target) setTabindex(el, "-1");
    setTabindex(target, "0");
    this._hold(items);
  }
}
