import { deepActiveElement } from "./composed-tree.js";
import { isComposing } from "./keyboard.js";
import { Layer, type LayerCloseReason } from "./layer.js";
import { startPositionLoop } from "./overlay-position.js";

const TYPEAHEAD_RESET_MS = 500;
const SUBMENU_OPEN_DELAY_MS = 100;
const SUBMENU_CLOSE_DELAY_MS = 300;
const BOTTOM_START_GAP_PX = 4;
/** Less than half of an item, so that one at the edge of the panel is still in view. */
const ENTRY_ANIMATION_PX = 16;
const inputs = (...types: string[]) => types.map((type) => `input[type="${type}"]`).join(", ");
const TOGGLE_INPUT = inputs("checkbox", "radio");
const BUTTON = `button, summary, [role="button"], ${inputs("button", "color", "file", "image", "reset", "submit")}`;
const PRESSED_INPUT = `${TOGGLE_INPUT}, ${BUTTON}`;
const SPACE_PRESSES = `${PRESSED_INPUT}, [role="checkbox"], [role="radio"], [role="switch"]`;
const ENTER_PRESSES = `${BUTTON}, a[href]`;
const INPUT_WITH_VERTICAL_ARROWS = `input[list], ${inputs("date", "datetime-local", "month", "number", "range", "time", "week")}`;
const NAVIGATION_KEYS = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];

/** Clicks that already activated an item. Shared, because a click can outlive its controller. */
const activatingClicks = new WeakSet<Event>();

/** Finds elements by the start of their text as the user types. */
export class Typeahead {
  private _text = "";
  private _resetTimer: ReturnType<typeof setTimeout> | undefined;

  /** While true, Space belongs to the search text. */
  get isSearching(): boolean {
    return this._text !== "";
  }

  /** Adds `key` to the search. Ignores named keys, and Space when it would start one. */
  search(key: string, candidates: HTMLElement[], current: HTMLElement | null): HTMLElement | null {
    if (!isCharacter(key) || (key === " " && !this.isSearching)) return null;

    this._text += key.toLowerCase();
    clearTimeout(this._resetTimer);
    this._resetTimer = setTimeout(() => this.reset(), TYPEAHEAD_RESET_MS);

    const [first, ...rest] = this._text;
    const isSingleCharacter = rest.every((character) => character === first);
    const text = isSingleCharacter ? first : this._text;
    // One character moves on to the next match; a longer text may still match the current element.
    const currentIndex = current ? candidates.indexOf(current) : -1;
    const start = isSingleCharacter ? currentIndex + 1 : Math.max(currentIndex, 0);
    const ordered = [...candidates.slice(start), ...candidates.slice(0, start)];
    return ordered.find((candidate) => searchableText(candidate).startsWith(text)) ?? null;
  }

  reset(): void {
    clearTimeout(this._resetTimer);
    this._text = "";
  }
}

function isCharacter(key: string): boolean {
  return [...key].length === 1;
}

function searchableText(element: HTMLElement): string {
  return (element.textContent ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

export interface MenuControllerOptions {
  /**
   * The element of the component, around the trigger and the panel. Its `disabled` attribute closes
   * an open menu. Defaults to the panel.
   */
  root?: HTMLElement;
  /** The panel. The caller gives it `role="menu"`, which also marks where its items end. */
  content: HTMLElement;
  /** Opens this panel. Counts as inside for dismissal and receives focus on restore. */
  trigger?: HTMLElement;
  /**
   * Gets focus on restore instead of the trigger, for a menu that opens away from it. It is asked
   * for on each restore, does not scroll into view, and has focus before `onOpenChange(false)`, so
   * a callback that moves focus keeps it. With `null`, focus only leaves the panel.
   */
  returnFocus?(): HTMLElement | null;
  /**
   * Defaults to the trigger's rectangle. For a menu at the pointer, return a rectangle without
   * size and use `inline-end`, which leaves no gap.
   */
  anchor?: () => DOMRect;
  placement: "bottom-start" | "inline-end";
  /**
   * Keeps the panel where no ancestor clips it, and focus on an item scrolls only the panel. If it
   * is too large, it has an inline `max-height` or `max-width`, and its CSS has to let it scroll.
   * An inline `margin-right` and `right` keep its automatic width the same in every position. The
   * page gets its own values of these properties back when the panel closes.
   * It has no effect inside an ancestor that has a `clip-path`, or that is scaled, zoomed, rotated
   * or skewed.
   */
  keepVisible?: boolean;
  itemSelector: string;
  parent?: MenuController;
  /**
   * With `"close"`, the menu closes when the trigger moves with a scroll, or when the window is
   * resized. Its submenus close with it. Defaults to `"ignore"`.
   */
  scroll?: "close" | "ignore";
  /**
   * On open, runs before focus moves, so the caller can make the panel visible. On close, runs
   * before focus goes back to the trigger, but after `returnFocus` got it.
   */
  onOpenChange(open: boolean): void;
  /** Never runs for the trigger of a submenu. Closing the menu is up to the caller. */
  onActivate(item: HTMLElement, source: "pointer" | "enter" | "space"): void;
  onHighlight?(item: HTMLElement | null): void;
  /** Left/Right that no submenu consumed. Menubar moves to the adjacent menu. */
  onNavigateOut?(direction: "previous" | "next"): void;
  /** Whether a press or focus on an element outside the chain keeps the menu open. */
  isInside?(target: Node): boolean;
}

/**
 * Drives one menu panel: item focus, keys, typeahead, hover and position. Its `Layer` decides when
 * something outside of it closes it. Submenus are controllers linked through `parent`.
 */
export class MenuController {
  private _options: MenuControllerOptions;
  private _layer: Layer;
  private _children = new Set<MenuController>();
  private _isOpen = false;
  private _highlighted: HTMLElement | null = null;
  private _typeahead = new Typeahead();
  private _lifetime = new AbortController();
  private _openScope: AbortController | null = null;
  /** On the root. A panel that its layer closes meanwhile waits in `_pendingClose`. */
  private _isActivating = false;
  private _pendingClose: { reason: LayerCloseReason; event?: Event } | null = null;
  /** The inline styles that this wrote, and those of the page that they replaced. */
  private _ownStyles = new Map<string, { own: string; page: string }>();
  /** With `keepVisible`, where nothing clips the panel. */
  private _visibleArea: Area | null = null;
  /** Pending hover change: an open while closed, a close while open. */
  private _hoverTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: MenuControllerOptions) {
    this._options = options;
    options.parent?._children.add(this);

    const { content, root = content } = options;
    this._layer = new Layer({
      root,
      content: () => content,
      trigger: () => this._options.trigger ?? null,
      pressEvent: "pointerdown",
      scroll: options.scroll ?? "ignore",
      // The focus and a press can go from a submenu to the menu around it, and it stays open.
      isInside: (path) => path.some((target) => this.root._keepsOpen(target)),
      // This class does it, in the order that `onOpenChange` promises.
      returnFocus: null,
      onClose: (reason, event) => this._handleLayerClose(reason, event),
    });

    const { signal } = this._lifetime;
    content.addEventListener("keydown", this._handleKeyDown, { signal });
    content.addEventListener("click", this._handleClickCapture, { capture: true, signal });
    content.addEventListener("click", this._handleClick, { signal });
    content.addEventListener("focusin", this._handleFocusIn, { signal });
    content.addEventListener("focusout", this._handleFocusOut, { signal });
    content.addEventListener("pointermove", this._handlePointerMove, { signal });
    content.addEventListener("pointerleave", this._handlePointerLeave, { signal });
  }

  get isOpen(): boolean {
    return this._isOpen;
  }

  /**
   * Whether the press in progress has closed it, up to the handlers of its click. A method that
   * toggles the menu does nothing then: the click of a button outside would open it again.
   */
  get isClosedByPress(): boolean {
    return this._layer.isClosedByPress;
  }

  /** Top of the chain; `root.close()` closes everything. */
  get root(): MenuController {
    return this._options.parent?.root ?? this;
  }

  /** Moves no focus by default. On an open panel, only moves focus. */
  open(focus: "first" | "last" | "none" = "none"): void {
    if (this._lifetime.signal.aborted) return;
    this._cancelHover();

    if (!this._isOpen) {
      this._options.parent?._children.forEach((sibling) => {
        if (sibling !== this) sibling.close();
      });

      const scope = new AbortController();
      this._openScope = scope;
      this._isOpen = true;
      this._layer.open();
      this._options.onOpenChange(true);
      // The callback may have closed the panel again.
      if (scope.signal.aborted) return;

      this._updatePosition();
      startPositionLoop(this._updatePosition, scope.signal);
    }

    if (focus !== "none") this.focusItem(this._items().at(focus === "first" ? 0 : -1));
  }

  /** Closes this panel and its submenus. Leaves focus alone unless `restoreFocus` is set. */
  close({ restoreFocus = false }: { restoreFocus?: boolean } = {}): void {
    this._closeSubmenus();
    const scope = this._openScope;
    if (!this._isOpen) return;
    // A listener that ran while the item was activated can have moved the focus out: it stays.
    if (this._pendingClose && this._isFocusElsewhere()) restoreFocus = false;
    // Closes what other components have open inside. A listener of the page that runs then can
    // close this menu too, or destroy it.
    this._layer.close();
    if (!scope?.signal.aborted) this._finishClose(restoreFocus);
  }

  private _handleLayerClose(reason: LayerCloseReason, event?: Event): void {
    if (this.root._isActivating) {
      this._pendingClose = { reason, event };
      return;
    }
    if (this._lifetime.signal.aborted) {
      // It was decided before the page removed the panel, which would be open when it comes back.
      this._options.onOpenChange(false);
      return;
    }
    const restoreFocus = this._isFocusLostBy(reason, event);
    this._closeSubmenus();
    if (this._isOpen) this._finishClose(restoreFocus);
  }

  private _closePending(): void {
    const pending = this._pendingClose;
    this._pendingClose = null;
    this._children.forEach((child) => child._closePending());
    if (pending) this._handleLayerClose(pending.reason, pending.event);
  }

  /** Whether the focus would be in a hidden panel, or nowhere after a key. */
  private _isFocusLostBy(reason: LayerCloseReason, event?: Event): boolean {
    // The press takes the focus to where it is. A click with no press before it takes it nowhere.
    if (reason === "outside-press" && event?.type !== "click") return false;
    const focused = deepActiveElement(this._options.content);
    if (!focused || focused === document.body) return reason === "escape";
    // The menu around a submenu that closes with it takes the focus out of both.
    if (this._options.parent && reason !== "escape") return false;
    return this._panelsContain(this._activeElement());
  }

  /** Whether an element outside the panels has the focus. */
  private _isFocusElsewhere(): boolean {
    const focused = deepActiveElement(this._options.content);
    return !!focused && focused !== document.body && !this._panelsContain(this._activeElement());
  }

  private _closeSubmenus(): void {
    this._cancelHover();
    this._children.forEach((child) => child.close());
  }

  private _finishClose(restoreFocus: boolean): void {
    this._isOpen = false;
    this._pendingClose = null;
    this._openScope?.abort();
    this._typeahead.reset();
    this._highlight(null);
    const options = this._options;
    if (restoreFocus && options.returnFocus) {
      const scope = this._openScope;
      this._leaveFocusTo(options.returnFocus());
      // A focus listener may have opened the panel again, or destroyed it.
      if (this._openScope !== scope || this._lifetime.signal.aborted) return;
    }
    options.onOpenChange(false);
    void this._restoreAfterExit();
    // The callback may have opened the panel again.
    if (restoreFocus && !options.returnFocus && !this._isOpen) options.trigger?.focus();
  }

  private _leaveFocusTo(target: HTMLElement | null): void {
    target?.focus({ preventScroll: true });
    if (this._isOpen) return;
    // The target may be missing, removed or disabled. Focus must not stay in a closed panel.
    const active = this._activeElement();
    if (this._panelsContain(active)) (active as HTMLElement).blur();
  }

  /** Inside a shadow root, `document.activeElement` is only the host. */
  private _activeElement(): Element | null {
    return (this._options.content.getRootNode() as Document | ShadowRoot).activeElement;
  }

  /** Like `_contains`, without the triggers: they stay visible when the menu closes. */
  private _panelsContain(element: Element | null): boolean {
    return (
      this._options.content.contains(element) ||
      [...this._children].some((child) => child._panelsContain(element))
    );
  }

  /** Detaches this panel and its submenus from the DOM and the chain. Runs no callback. */
  destroy(): void {
    this._children.forEach((child) => child.destroy());
    this._options.parent?._children.delete(this);
    this._lifetime.abort();
    this._layer.disconnect();
    this._openScope?.abort();
    this._cancelHover();
    this._typeahead.reset();
    this._highlighted?.removeAttribute("data-highlighted");
    this._highlighted = null;
    this._isOpen = false;
    this._restoreStyles();
  }

  // Items

  private _items(): HTMLElement[] {
    const { content, itemSelector } = this._options;
    return [...content.querySelectorAll<HTMLElement>(itemSelector)].filter((item) =>
      this._isUsable(item),
    );
  }

  private _isUsable(item: HTMLElement): boolean {
    return this._owns(item) && isEnabled(item) && (item.checkVisibility?.() ?? true);
  }

  /** Events from nested panels bubble through this one, but belong to their own controller. */
  private _owns(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest('[role="menu"]') === this._options.content;
  }

  private _itemFrom(target: EventTarget | null): HTMLElement | null {
    // Inside a nested panel, the closest item can be the one of this panel around it.
    if (!(target instanceof Element) || !this._owns(target)) return null;
    const item = target.closest<HTMLElement>(this._options.itemSelector);
    return item && this._isUsable(item) ? item : null;
  }

  private _submenuOf(item: HTMLElement | null): MenuController | undefined {
    if (!item) return undefined;
    return [...this._children].find((child) => child._options.trigger === item);
  }

  private _highlight(item: HTMLElement | null): void {
    if (item === this._highlighted) return;
    this._highlighted?.removeAttribute("data-highlighted");
    item?.setAttribute("data-highlighted", "");
    this._highlighted = item;
    this._options.onHighlight?.(item);
  }

  private _activate(item: HTMLElement, source: "pointer" | "enter" | "space"): void {
    const submenu = this._submenuOf(item);
    if (submenu) {
      submenu.open(source === "pointer" ? "none" : "first");
      return;
    }
    // A listener of the page can move the focus. The close comes after every one of them.
    const { root } = this;
    root._isActivating = true;
    try {
      this._options.onActivate(item, source);
    } finally {
      root._isActivating = false;
      root._closePending();
    }
  }

  // Focus and click

  private _handleFocusIn = (event: FocusEvent): void => {
    if (!this._isOpen || !this._owns(event.target)) return;
    // The browser scrolls to what gets the focus, and that scroll must not close the menu. With
    // `keepVisible` it scrolls only the panel.
    if (!this._options.keepVisible) this._layer.ignoreScroll(() => {});
    this._highlight(this._itemFrom(event.target));
  };

  private _handleFocusOut = (event: FocusEvent): void => {
    // When focus goes to another item, focusin moves the highlight without an empty step between.
    if (this._isOpen && !this._itemFrom(event.relatedTarget)) this._highlight(null);
  };

  /**
   * Runs before the listeners of the page, which can stop the click, or take its target or the
   * item out of the panel. The item is activated after its own listeners, unless one inside it
   * stopped the click.
   */
  private _handleClickCapture = (event: MouseEvent): void => {
    const item = this._itemFrom(event.target);
    if (!item) return;
    const activate = (current: Event) => {
      if (current !== event || !this._isOpen || !isEnabled(item)) return;
      activatingClicks.add(event);
      this._activate(item, "pointer");
    };
    item.addEventListener("click", activate);
    setTimeout(() => item.removeEventListener("click", activate));
  };

  /** For a listener of the item that enabled it, or that led to a new controller for the panel. */
  private _handleClick = (event: MouseEvent): void => {
    if (!this._isOpen || activatingClicks.has(event)) return;
    const item = this._itemFrom(event.target);
    if (item) this._activate(item, "pointer");
  };

  // Keyboard

  private _handleKeyDown = (event: KeyboardEvent): void => {
    if (!this._isOpen || !this._owns(event.target)) return;
    if (isComposing(event)) {
      // The key belongs to the input method: Escape must not close a dialog around the menu.
      event.stopPropagation();
      return;
    }
    // With Option, `Tab` moves the focus too: in Safari it is the way to reach the buttons.
    const isOptionTab = event.key === "Tab" && event.altKey;
    if (event.ctrlKey || event.metaKey || (event.altKey && !isOptionTab)) return;
    const [source] = event.composedPath();
    const isItem = source instanceof Element && source.matches(this._options.itemSelector);
    if (!isItem && isKeyOfControl(event, source)) return;

    if (event.key === "Tab") {
      // The browser then moves on from the trigger, so the event must stay untouched.
      this.root.close({ restoreFocus: true });
      return;
    }
    if (this._runKey(event, this._itemFrom(event.target))) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  /** Returns whether the menu uses the key. */
  private _runKey({ key, repeat }: KeyboardEvent, current: HTMLElement | null): boolean {
    if (key === "Enter" || (key === " " && !this._typeahead.isSearching)) {
      // Holding the key that opened the menu must not activate its first item.
      if (current && !repeat) this._activate(current, key === "Enter" ? "enter" : "space");
      return true;
    }

    // Otherwise Space right after moving would still be search text.
    if (NAVIGATION_KEYS.includes(key)) this._typeahead.reset();

    const items = this._items();
    const index = current ? items.indexOf(current) : -1;
    switch (key) {
      case "ArrowDown":
        this._moveTo(items[(index + 1) % items.length]);
        return true;
      case "ArrowUp":
        this._moveTo(items.at(index > 0 ? index - 1 : -1));
        return true;
      case "Home":
        this._moveTo(items[0]);
        return true;
      case "End":
        this._moveTo(items.at(-1));
        return true;
      case "ArrowLeft":
      case "ArrowRight":
        this._moveHorizontally((key === "ArrowRight") !== this._isRtl(), current);
        return true;
    }

    if (!isCharacter(key)) return false;
    this._moveTo(this._typeahead.search(key, items, current));
    return true;
  }

  /** Unlike the pointer, a key leaves no grace period to the submenu it moves away from. */
  private _moveTo(item: HTMLElement | null | undefined): void {
    if (!item) return;
    this.focusItem(item);
    this._children.forEach((child) => {
      if (child._options.trigger !== item) child.close();
    });
  }

  /** The browser scrolls every ancestor to an item, unless scrolling the panel shows it. */
  focusItem(item: HTMLElement | undefined): void {
    item?.focus({ preventScroll: this._scrollPanelTo(item) });
  }

  /** Returns whether the item is in view then. */
  private _scrollPanelTo(item: HTMLElement): boolean {
    const visible = this._visibleArea;
    if (!visible) return false;
    const { content } = this._options;
    const { left, top, right, bottom } = content.getBoundingClientRect();
    // An entry animation still moves the panel. One that is further away is not where it should be.
    const slack = content.getAnimations?.().length ? ENTRY_ANIMATION_PX : 1;
    if (left < visible.left - slack || right > visible.right + slack) return false;
    if (top < visible.top - slack || bottom > visible.bottom + slack) return false;

    // The browser leaves this room too. A sticky label or footer covers that part of the panel.
    const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(content);
    const { scrollMarginTop, scrollMarginBottom } = getComputedStyle(item);
    if (/%/.test(`${scrollPaddingTop}${scrollPaddingBottom}`)) return false;
    // An entry animation can also scale the panel.
    const scale = (bottom - top) / content.offsetHeight || 1;
    const before = item.getBoundingClientRect();
    const start = (before.top - top) / scale - content.clientTop;
    const end = start + before.height / scale - content.clientHeight;
    const above = start - toPx(scrollPaddingTop) - toPx(scrollMarginTop);
    const below = end + toPx(scrollPaddingBottom) + toPx(scrollMarginBottom);
    if (above < 0) content.scrollTop += above;
    else if (below > 0) content.scrollTop += Math.min(above, below);

    const after = item.getBoundingClientRect();
    const area = clipArea({ left, top, right, bottom }, item, content);
    return !!area && after.top >= area.top - 1 && after.bottom <= area.bottom + 1;
  }

  private _moveHorizontally(forward: boolean, current: HTMLElement | null): void {
    const submenu = this._submenuOf(current);
    if (forward && submenu) {
      submenu.open("first");
    } else if (!forward && this._options.parent) {
      this.close({ restoreFocus: true });
    } else {
      const options = this._options.onNavigateOut ? this._options : this.root._options;
      options.onNavigateOut?.(forward ? "next" : "previous");
    }
  }

  private _isRtl(): boolean {
    return getComputedStyle(this._options.content).direction === "rtl";
  }

  // Hover

  private _handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerType === "touch" || !this._isOpen || !this._owns(event.target)) return;
    this._keepOpen();

    const item = this._itemFrom(event.target);
    // Focus stays in a field while the user types, wherever the pointer rests.
    if (item && item !== this._highlighted && !this.root._hasFocusedField()) {
      item.focus({ preventScroll: true });
    }

    const submenu = this._submenuOf(item);
    this._children.forEach((child) => {
      if (child._isOpen === (child === submenu)) child._cancelHover();
      else child._scheduleHover();
    });
  };

  private _handlePointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === "touch") return;
    for (const menu of [...this._children, this]) {
      if (menu._isOpen && menu._options.parent) menu._scheduleHover();
      else menu._cancelHover();
    }
  };

  /** Cancels what the pointer started on its way here, in this panel and its ancestors. */
  private _keepOpen(): void {
    const { parent } = this._options;
    if (!parent) return;
    parent._children.forEach((child) => child._cancelHover());
    parent._keepOpen();
  }

  private _scheduleHover(): void {
    if (this._hoverTimer !== undefined) return;
    // Closing this submenu, or opening it and closing another one, would hide the field.
    const siblings = this._options.parent?._children ?? [];
    if ([...siblings].some((child) => child._isOpen && child._hasFocusedField())) return;
    this._hoverTimer = this._isOpen
      ? setTimeout(
          // Focus must not stay in a hidden panel, or the keyboard stops working.
          () => this.close({ restoreFocus: this._hasFocus() }),
          SUBMENU_CLOSE_DELAY_MS,
        )
      : setTimeout(() => this.open("none"), SUBMENU_OPEN_DELAY_MS);
  }

  private _cancelHover(): void {
    clearTimeout(this._hoverTimer);
    this._hoverTimer = undefined;
  }

  // Dismissal

  /** Dismissal only: elements the caller adds hold no focus of the menu. */
  private _keepsOpen(target: EventTarget): boolean {
    if (this._contains(target)) return true;
    return target instanceof Node && (this._options.isInside?.(target) ?? false);
  }

  private _contains(target: EventTarget | null): boolean {
    if (!(target instanceof Node)) return false;
    const { content, trigger } = this._options;
    return (
      content.contains(target) ||
      (trigger?.contains(target) ?? false) ||
      [...this._children].some((child) => child._contains(target))
    );
  }

  private _hasFocus(): boolean {
    return this._contains(this._activeElement());
  }

  /** Whether the user is in a field of this panel or of its submenus. */
  private _hasFocusedField(): boolean {
    let activeElement = this._activeElement();
    if (!this._panelsContain(activeElement)) return false;
    while (activeElement?.shadowRoot?.activeElement) {
      ({ activeElement } = activeElement.shadowRoot);
    }
    // In an editable element around the menu, the items are editable too.
    return !activeElement?.matches(this._options.itemSelector) && isField(activeElement);
  }

  // Position

  private _updatePosition = (): void => {
    const { content, trigger, placement, keepVisible } = this._options;
    const anchor = this._options.anchor?.() ?? trigger?.getBoundingClientRect();
    if (!anchor) return;

    const viewport = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    const { clientWidth, clientHeight } = document.documentElement;
    // Without the scrollbars. In quirks mode, clientHeight is the height of the document.
    const right = Math.min(viewport.right, clientWidth || Infinity);
    const bottom = Math.min(viewport.bottom, clientHeight || Infinity);
    const visible = keepVisible ? clipArea({ ...viewport, right, bottom }, content) : null;
    const area = visible ?? viewport;
    if (visible) {
      // In a narrow root, the automatic width depends on `left`, and `left` on the width. This
      // leaves room for all of it. With a `right` of the page, the panel would fill that room.
      this._writeStyle("margin-right", "-99999px");
      this._writeStyle("right", "auto");
      this._limit("max-width", content.offsetWidth, area.right - area.left);
      this._limit("max-height", content.offsetHeight, area.bottom - area.top);
    }
    const { offsetWidth: width, offsetHeight: height } = content;
    const pickLeft = (preferred: number, opposite: number) =>
      pickSide(preferred, opposite, width, area.left, area.right);
    const pickTop = (preferred: number, opposite: number) =>
      pickSide(preferred, opposite, height, area.top, area.bottom);
    const isRtl = this._isRtl();
    let left: number;
    let top: number;
    if (placement === "bottom-start") {
      const below = anchor.bottom + BOTTOM_START_GAP_PX;
      const above = anchor.top - BOTTOM_START_GAP_PX - height;
      const rightAligned = anchor.right - width;
      left = isRtl ? pickLeft(rightAligned, anchor.left) : pickLeft(anchor.left, rightAligned);
      top = pickTop(below, above);
    } else {
      const leftSide = anchor.left - width;
      left = isRtl ? pickLeft(leftSide, anchor.right) : pickLeft(anchor.right, leftSide);
      top = pickTop(anchor.top, anchor.bottom - height);
    }
    if (visible) {
      left = Math.max(area.left, Math.min(left, area.right - width));
      top = Math.max(area.top, Math.min(top, area.bottom - height));
    } else {
      this._restoreStyles();
    }
    this._visibleArea = visible;

    const origin = this._containingBlockOrigin();
    content.style.left = `${left - origin.x}px`;
    content.style.top = `${top - origin.y}px`;
  };

  /** Makes a panel of the given size fit. */
  private _limit(name: "max-width" | "max-height", size: number, available: number): void {
    // Without any visible part there is nothing to fit in.
    if (available <= 0 || size <= available) return;
    // With `box-sizing: content-box`, the limit does not count the padding and the border.
    const { width, height } = getComputedStyle(this._options.content);
    const inner = parseFloat(name === "max-width" ? width : height) || size;
    this._writeStyle(name, `${Math.floor(available - (size - inner))}px`);
  }

  private _writeStyle(name: string, value: string): void {
    const { style } = this._options.content;
    const current = style.getPropertyValue(name);
    const last = this._ownStyles.get(name);
    style.setProperty(name, value);
    this._ownStyles.set(name, {
      own: style.getPropertyValue(name),
      page: current === last?.own ? last.page : current,
    });
  }

  /** The panel would change its size while it fades out. */
  private async _restoreAfterExit(): Promise<void> {
    const { content } = this._options;
    const animations = (this._ownStyles.size && content.getAnimations?.()) || [];
    if (animations.length) await Promise.allSettled(animations.map(({ finished }) => finished));
    if (!this._isOpen) this._restoreStyles();
  }

  private _restoreStyles(): void {
    const { style } = this._options.content;
    this._ownStyles.forEach(({ own, page }, name) => {
      // The page may have written another one meanwhile.
      if (style.getPropertyValue(name) === own) style.setProperty(name, page);
    });
    this._ownStyles.clear();
  }

  /** Where `left: 0; top: 0` puts the panel, in viewport coordinates. */
  private _containingBlockOrigin(): { x: number; y: number } {
    const parent = this._options.content.offsetParent;
    if (!parent) return { x: 0, y: 0 };
    // A static body is reported as offsetParent, but the panel is placed from the document origin.
    if (parent === document.body && getComputedStyle(parent).position === "static") {
      return { x: -window.scrollX, y: -window.scrollY };
    }
    const rect = parent.getBoundingClientRect();
    return {
      x: rect.left + parent.clientLeft - parent.scrollLeft,
      y: rect.top + parent.clientTop - parent.scrollTop,
    };
  }
}

/** Whether the user types or chooses a value in it, with keys that a menu uses too. */
function isField(target: EventTarget | null | undefined): target is HTMLElement {
  if (!(target instanceof HTMLElement)) return false;
  // An open select with `appearance: base-select` has the focus on one of its options.
  if (target.isContentEditable || target.matches("textarea, select, select *")) return true;
  return target.matches("input") && !target.matches(PRESSED_INPUT);
}

/** Whether a control inside the panel, such as a filter or a button, needs the key itself. */
function isKeyOfControl(
  { key, shiftKey }: KeyboardEvent,
  target: EventTarget | undefined,
): boolean {
  if (isField(target)) {
    if (!shiftKey && (key === "ArrowUp" || key === "ArrowDown")) {
      // In a single line of text they do nothing, or on macOS move the caret to its start or end,
      // so they lead to the items. With Shift they select text there.
      return !target.matches("input") || target.matches(INPUT_WITH_VERTICAL_ARROWS);
    }
    return key !== "Tab";
  }
  if (!(target instanceof Element)) return false;
  return (
    (key === " " && target.matches(SPACE_PRESSES)) ||
    (key === "Enter" && target.matches(ENTER_PRESSES))
  );
}

function isEnabled(item: HTMLElement): boolean {
  return item.getAttribute("aria-disabled") !== "true";
}

/** In viewport coordinates. */
type Area = Record<"left" | "top" | "right" | "bottom", number>;

/** The values of `transform`, `rotate`, `scale`, `zoom` and `clip-path` that only move an element. */
const ONLY_MOVES = /^(none|matrix\(1, 0, 0, 1, .*|0deg|1)?$/;

/**
 * Cuts `area` down to what the overflow of the ancestors of `element`, up to `last`, shows.
 * Returns null when one of them does more than move it, as that is not known then.
 */
function clipArea(area: Area, element: Element, last?: Element): Area | null {
  const { documentElement: root, body } = document;
  let clipping = clippingParent(element);
  for (let box = parentOf(element); box; box = box === last ? null : parentOf(box)) {
    const style = getComputedStyle(box);
    const effects = [style.transform, style.rotate, style.scale, style.zoom, style.clipPath];
    // An entry animation of the panel, which is `last`, does not count.
    if (box !== last && !effects.every((value) => ONLY_MOVES.test(value ?? ""))) return null;
    if (box !== clipping || box === root) continue;
    clipping = clippingParent(box);

    const containsPaint =
      /paint|strict|content/.test(style.contain) || style.contentVisibility === "auto";
    // The overflow of the body applies to the viewport, unless the root element has its own.
    const isOfViewport = box === body && getComputedStyle(root).overflowX === "visible";
    // Overflow does not apply to the rows of a table, nor to groups of them.
    if (isOfViewport || /^table-(row|header|footer)/.test(style.display)) continue;
    const rect = box.getBoundingClientRect();
    const left = rect.left + box.clientLeft;
    const top = rect.top + box.clientTop;
    // An inline element has no client size and does not clip, whatever its overflow is.
    if ((containsPaint || style.overflowX !== "visible") && box.clientWidth > 0) {
      area.left = Math.max(area.left, left);
      area.right = Math.min(area.right, left + box.clientWidth);
    }
    if ((containsPaint || style.overflowY !== "visible") && box.clientHeight > 0) {
      area.top = Math.max(area.top, top);
      area.bottom = Math.min(area.bottom, top + box.clientHeight);
    }
  }
  return area;
}

/** The next ancestor whose overflow applies to `element`. A positioned one skips static ones. */
function clippingParent(element: Element): Element | null {
  const { position } = getComputedStyle(element);
  if (position === "absolute" || position === "fixed") return (element as HTMLElement).offsetParent;
  return parentOf(element);
}

function parentOf(element: Element): Element | null {
  const { host = null } = element.getRootNode() as Partial<ShadowRoot>;
  return element.assignedSlot ?? element.parentElement ?? host;
}

/** `auto` is 0. */
function toPx(length: string): number {
  return parseFloat(length) || 0;
}

/** Returns `preferred` unless it does not fit between `min` and `max`, and `opposite` does. */
function pickSide(preferred: number, opposite: number, size: number, min: number, max: number) {
  const fits = (start: number) => start >= min && start + size <= max;
  return !fits(preferred) && fits(opposite) ? opposite : preferred;
}
