/**
 * Headless Hover Card Primitive
 *
 * Non-modal preview that opens while the pointer or the keyboard focus rests on a trigger.
 * Visibility is driven by data-state + base.css [data-hp-overlay-content], which also makes
 * the content position: fixed. Only top/left are written as inline styles.
 *
 * The root delegates the events of its parts, so parts that arrive or are replaced later
 * work without being wired up.
 */
import {
  HeadlessElement,
  Layer,
  canTakeFocus,
  customElement,
  hasFocusRing,
  isComposing,
  positionOverlay,
  startPositionLoop,
  type OverlayAnchor,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { HoverCardAlign } from "./types.js";

const OPEN_DELAY = 700;
const CLOSE_DELAY = 300;
/** Elements that are a tab stop on their own, or that the author made focusable or not. */
const FOCUSABLE =
  "a[href], area[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), " +
  "select:not([disabled]), textarea:not([disabled]), summary, iframe, audio[controls], " +
  "video[controls], [contenteditable]:not([contenteditable='false']), [tabindex]";

/**
 * Widgets that keep one tab stop and write `tabindex="-1"` on the rest of their items, which the
 * arrow keys reach.
 */
const COMPOSITES =
  "[role='toolbar'], [role='tablist'], [role='radiogroup'], [role='menubar'], [role='menu'], " +
  "[role='listbox'], [role='tree'], [role='grid'], [role='treegrid'], hp-toggle-group";

/** Contents that overlay the card when open. A dialog or a drawer is one of the first kind. */
const OVERLAY = "[data-hp-overlay-content]";
/** These close by themselves with an Escape or a press outside. */
const PANELS = [
  "hp-popover-content",
  "hp-select-content",
  "hp-dropdown-menu-content",
  "hp-combobox-content",
  "hp-context-menu-content",
  "hp-navigation-menu-content",
];
const OPEN_OVERLAYS = [OVERLAY, ...PANELS].map((name) => `${name}[data-state='open']`).join(", ");

/**
 * The elements in `trigger` that the keyboard reaches. Without `styles`, by their markup alone:
 * asking for styles makes the browser compute them.
 */
function controlsOf(trigger: HTMLElement, styles = true): HTMLElement[] {
  return Array.from(trigger.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    // Only code can focus the others that are out of the Tab order.
    const isReached = !(Number(el.getAttribute("tabindex")) < 0) || !!el.closest(COMPOSITES);
    return isReached && (!styles || canTakeFocus(el, trigger));
  });
}

/** Attributes and frameworks may hand over strings, null or undefined. */
function toDelay(value: unknown, fallback: number): number {
  return value !== null && Number.isFinite(Number(value)) ? Number(value) : fallback;
}

@customElement("hp-hover-card")
export class HeadlessHoverCard extends HeadlessElement {
  private _open = false;
  private _defaultOpen = false;
  private _openDelay = OPEN_DELAY;
  private _closeDelay = CLOSE_DELAY;
  private _align: HoverCardAlign = "start";

  /** Whether `open` was set, by the page or by the user. */
  private _isOpenSet = false;
  private _openTimer: number | undefined;
  private _closeTimer: number | undefined;
  /** Whether a move in the DOM interrupted a card that was about to close or hovered. */
  private _resumeClose = false;
  private _pointerInside = false;
  /** Where the pointer was last seen on the trigger. Unset for a focus. */
  private _point: { x: number; y: number } | null = null;
  /** Line of a wrapped trigger that the card opened next to. */
  private _line = 0;
  /** What was last focused in a part, to notice that it is gone. */
  private _focused: Element | null = null;
  /** Focused when the window lost the focus: its return is not a new focus. */
  private _awayFrom: EventTarget | null = null;
  /** Sees overlays of the content that are not layers close, and the focused element go. */
  private _observer: MutationObserver | null = null;
  private _overlayOpen = false;
  /** A press that began in the content, such as a text selection, holds the card open. */
  private _pressedInside = false;
  /** Document listeners, held while the card is open or about to open. */
  private _watcher: AbortController | null = null;
  private _positioner: AbortController | null = null;
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape or a press outside.
    content: () => this._part("hp-hover-card-content") ?? this,
    trigger: () => this._part("hp-hover-card-trigger"),
    focusOut: "ignore",
    scroll: "ignore",
    holdsParent: false,
    // Neither a press nor an Escape closes the card while one of those overlays is open.
    isInside: (path) => this._isOnParts(path) || this._isHeldByOverlay(),
    isActive: () =>
      !this._isHeldByOverlay() &&
      (this._part("hp-hover-card-content")?.checkVisibility?.() ?? true),
    returnFocus: () => this._returnFocus(),
    onLayersInsideClosed: () => this._scheduleClose(),
    onClose: () => this._change(false),
  });

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }
  set open(value: boolean) {
    this._isOpenSet = true;
    // An open card keeps its pending close: setting it open again must not cancel it.
    if (!this._open) this._clearTimers();
    if (value) {
      if (!this._open) this._line = this._lineAtPoint();
      this._open = true;
    } else if (this._open) {
      // Closes the layers inside and gives the focus back, so it goes before the state changes: a
      // closed card would open with that focus. A listener of the page that runs then can close
      // the card, and open it again.
      this._layer.close();
      if (this._layer.isOpen) return;
      this._open = false;
      this._point = null;
      this._pressedInside = this._pointerInside = false;
    }
    this._sync();
    // Also when it was open: then the press in progress does not close it.
    if (value) this._layer.open();
  }

  /** Opens the card when it is first connected. */
  @property({ type: Boolean, attribute: "default-open" })
  get defaultOpen(): boolean {
    return this._defaultOpen;
  }
  set defaultOpen(value: boolean) {
    this._defaultOpen = Boolean(value);
    this._applyDefaultOpen();
  }

  @property({ type: Number, attribute: "open-delay" })
  get openDelay(): number {
    return this._openDelay;
  }
  set openDelay(value: number) {
    this._openDelay = toDelay(value, OPEN_DELAY);
  }

  @property({ type: Number, attribute: "close-delay" })
  get closeDelay(): number {
    return this._closeDelay;
  }
  set closeDelay(value: number) {
    this._closeDelay = toDelay(value, CLOSE_DELAY);
  }

  /** Edges of the trigger and the content that line up. */
  @property({ type: String, reflect: true, useDefault: true })
  get align(): HoverCardAlign {
    return this._align;
  }
  set align(value: HoverCardAlign) {
    this._align = value === "end" ? "end" : "start";
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "hover-card");

    const options = { signal: this.signal };
    this.addEventListener("pointerover", this._handlePointerOver, options);
    this.addEventListener("pointermove", this._handlePointerMove, options);
    this.addEventListener("pointerout", this._handlePointerOut, options);
    this.addEventListener("focusin", this._handleFocusIn, options);
    this.addEventListener("focusout", this._handleFocusOut, options);
    this.addEventListener("keydown", this._handleKeyDown, options);
    this.addEventListener("click", this._handleTriggerClick, options);

    this._applyDefaultOpen();
    this._sync();
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
    if (this._resumeClose) this._scheduleClose(true);
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._resumeClose =
      this._closeTimer !== undefined || this._pointerInside || this._focused !== null;
    this._focused = null;
    this._clearTimers();
    this._pointerInside = false;
    this._pressedInside = false;
    this._point = null;
    this._layer.disconnect();
    this._unwatch();
    this._stopPositioning();
  }

  /**
   * Only until the first update: by then Lit has set again what was assigned before the
   * upgrade. An `open` set by then wins.
   */
  private _applyDefaultOpen() {
    if (this._defaultOpen && !this._isOpenSet && !this.hasUpdated && this.isConnected) {
      this.open = true;
    }
  }

  /**
   * Applies the state to the parts. The parts call it when they connect.
   *
   * @internal
   */
  _sync() {
    const state = this._open ? "open" : "closed";
    const content = this._part("hp-hover-card-content");
    this.setAttribute("data-state", state);
    this._part("hp-hover-card-trigger")?.setAttribute("data-state", state);

    if (this._open && this.isConnected) {
      this._watch();
      // Before showing it, so that the entry animation knows the side.
      this._position();
      this._startPositioning();
    } else {
      this._stopPositioning();
      if (this._openTimer === undefined) this._unwatch();
    }

    content?.setAttribute("data-state", state);
    content?.setAttribute("aria-hidden", String(!this._open));
    content?.toggleAttribute("inert", !this._open);
  }

  /** The first part of this card, not of a card nested in it. */
  private _part(name: string): HTMLElement | null {
    return (
      Array.from(this.querySelectorAll<HTMLElement>(name)).find(
        (el) => el.parentElement?.closest("hp-hover-card") === this,
      ) ?? null
    );
  }

  /** The trigger or content of this card that holds `node`. */
  private _partOf(node: EventTarget | null): HTMLElement | null {
    let el = node instanceof Element ? node : null;
    while (el && el !== this) {
      const isPart = el.matches("hp-hover-card-trigger, hp-hover-card-content");
      if (isPart && el.parentElement?.closest("hp-hover-card") === this) return el as HTMLElement;
      el = el.parentElement;
    }
    return null;
  }

  private _focusedElement(): Element | null {
    return (this.getRootNode() as Document | ShadowRoot).activeElement;
  }

  /**
   * Whether the focus alone keeps the card open: only a focus with a ring does, and that of
   * a select, which not every browser rings and whose list is outside the page.
   */
  private _holdsFocus(): boolean {
    const focused = this._focusedElement();
    if (!focused || !this._partOf(focused)) return false;
    return focused.localName === "select" || hasFocusRing(focused);
  }

  /** The overlays that are open in the content. A nested hover card does not count. */
  private _openOverlays(): Element[] {
    const content = this._part("hp-hover-card-content");
    return Array.from(content?.querySelectorAll(OPEN_OVERLAYS) ?? []).filter(
      (el) => el.localName !== "hp-hover-card-content",
    );
  }

  /** Whether one of them is a modal or is of the page: a press outside may not close it. */
  private _isHeldByOverlay(): boolean {
    return this._openOverlays().some((el) => !PANELS.includes(el.localName));
  }

  private _clearTimers() {
    clearTimeout(this._openTimer);
    clearTimeout(this._closeTimer);
    this._openTimer = this._closeTimer = undefined;
  }

  private _cancelOpen() {
    clearTimeout(this._openTimer);
    this._openTimer = undefined;
    this._point = null;
    if (!this._open) this._unwatch();
  }

  private _scheduleOpen() {
    if (this._open || this._openTimer !== undefined) return;
    this._watch();
    this._openTimer = window.setTimeout(() => {
      this._openTimer = undefined;
      this._change(true);
    }, this._openDelay);
  }

  /** Counts from the last call. What holds the card is checked when the time is up. */
  private _scheduleClose(moved = false) {
    if (!this._open) return;
    clearTimeout(this._closeTimer);
    this._closeTimer = window.setTimeout(() => {
      this._closeTimer = undefined;
      // A move in the DOM loses track of a pointer that stays still.
      if (moved && this.matches(":hover")) this._pointerInside = true;
      if (this._pressedInside || this._pointerInside || this._holdsFocus()) return;
      // An overlay would be left open in a closed card. Its closing asks again.
      if (this._layer.hasLayersInside || this._openOverlays().length) return;
      this._change(false);
    }, this._closeDelay);
  }

  private _leavePointer() {
    this._pointerInside = false;
    if (this._holdsFocus()) return;
    this._cancelOpen();
    this._scheduleClose();
  }

  /** Whether the trigger or the content is on `path`. */
  private _isOnParts(path: readonly EventTarget[]): boolean {
    return ["hp-hover-card-trigger", "hp-hover-card-content"].some((name) => {
      const part = this._part(name);
      return part !== null && path.includes(part);
    });
  }

  /** A change made by the user, or by what is around the card: the only kind that emits. */
  private _change(open: boolean) {
    if (open === this._open) return;
    this.open = open;
    // A listener of the page can undo it.
    if (open === this._open) this.emit("open-change", { open });
  }

  /**
   * To the first element of the trigger that takes the focus, a tab stop if there is one. Only
   * from the content: a card that the pointer opened leaves the focus where it is.
   */
  private _returnFocus() {
    const content = this._part("hp-hover-card-content");
    const isInContent = () => !!content?.contains(this._focusedElement());
    const trigger = this._part("hp-hover-card-trigger");
    if (trigger) {
      const others = trigger.querySelectorAll<HTMLElement>(FOCUSABLE);
      const controls = [...controlsOf(trigger), ...others];
      const isTabStop = Number(trigger.getAttribute("tabindex") ?? -1) >= 0;
      for (const target of isTabStop ? [trigger, ...controls] : [...controls, trigger]) {
        if (!isInContent()) return;
        target.focus({ preventScroll: true });
      }
    }
    // Nothing to return to: aria-hidden content must not keep the focus.
    if (isInContent()) (this._focusedElement() as HTMLElement).blur();
  }

  private _handlePointerOver = (event: PointerEvent) => {
    const part = this._partOf(event.target);
    if (!part || event.pointerType === "touch") return;
    this._pointerInside = true;
    if (part.localName !== "hp-hover-card-trigger") return;
    this._point = { x: event.clientX, y: event.clientY };
    // Moving between the descendants of a part is not entering it.
    if (!this._partOf(event.relatedTarget)) this._scheduleOpen();
  };

  private _handlePointerMove = (event: PointerEvent) => {
    if (this._open || event.pointerType === "touch") return;
    if (this._partOf(event.target)?.localName !== "hp-hover-card-trigger") return;
    this._point = { x: event.clientX, y: event.clientY };
  };

  private _handlePointerOut = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    if (this._partOf(event.target) && !this._partOf(event.relatedTarget)) this._leavePointer();
  };

  /**
   * What no other event tells: a node removed under the pointer sends no pointerout, and a
   * release outside the window may not send pointerup.
   */
  private _handleDocumentPointerOver = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const released = this._pressedInside && event.buttons === 0;
    if (released) this._pressedInside = false;
    if ((released || this._pointerInside) && !this._isOnParts(event.composedPath()))
      this._leavePointer();
  };

  private _handleFocusIn = (event: FocusEvent) => {
    const comingBack = event.target === this._awayFrom;
    this._awayFrom = null;
    const part = this._partOf(event.target);
    if (!part) return;
    this._focused = event.target as Element;
    if (comingBack) return;
    if (part.localName !== "hp-hover-card-trigger") return;
    if (hasFocusRing(event.target as Element)) this._scheduleOpen();
  };

  private _handleFocusOut = (event: FocusEvent) => {
    if (!this._partOf(event.target)) return;
    // Still the active element: the window lost the focus, not the element.
    if (this._focusedElement() === event.target) {
      this._awayFrom = event.target;
      return;
    }
    if (this._partOf(event.relatedTarget)) return;
    this._focused = null;
    if (this._pointerInside) return;
    this._cancelOpen();
    this._scheduleClose();
  };

  private _handleTriggerClick = (event: Event) => {
    if (this._partOf(event.target)?.localName === "hp-hover-card-trigger") this._cancelOpen();
  };

  /** Not every browser sends a focusout for a removed element. */
  private _handleMutations = () => {
    const overlayOpen = this._openOverlays().length > 0;
    const focusGone = this._focused !== null && !this._focused.isConnected;
    if (focusGone) this._focused = null;
    if (focusGone || (this._overlayOpen && !overlayOpen)) this._scheduleClose();
    this._overlayOpen = overlayOpen;
  };

  /** An open card closes through its layer. This one cancels a pending open, and uses no key. */
  private _handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.defaultPrevented || isComposing(event)) return;
    if (!this._open) this._cancelOpen();
  };

  /** On the document, and on capture. From inside, the key first goes to what has the focus. */
  private _handleOutsideKeyDown = (event: KeyboardEvent) => {
    if (!event.composedPath().includes(this)) this._handleKeyDown(event);
  };

  private _handlePointerDown = (event: Event) => {
    const content = this._part("hp-hover-card-content");
    this._pressedInside = !!content && event.composedPath().includes(content);
  };

  private _handleRelease = (event: PointerEvent) => {
    if (!this._pressedInside) return;
    this._pressedInside = false;
    if (event.pointerType === "touch") return;

    // Released outside the window, the event still reports the node that was pressed.
    const { clientX: x, clientY: y } = event;
    const inWindow = x >= 0 && y >= 0 && x < window.innerWidth && y < window.innerHeight;
    const over =
      event.type === "pointerup"
        ? inWindow && this._isOnParts(event.composedPath())
        : this._pointerInside;
    if (!over) this._leavePointer();
  };

  private _watch() {
    if (this._watcher) return;
    this._watcher = new AbortController();
    const { signal } = this._watcher;
    const options = { capture: true, signal };
    document.addEventListener("keydown", this._handleOutsideKeyDown, options);
    document.addEventListener("pointerover", this._handleDocumentPointerOver, options);
    document.addEventListener("pointerdown", this._handlePointerDown, options);
    document.addEventListener("pointerup", this._handleRelease, options);
    document.addEventListener("pointercancel", this._handleRelease, options);
    document.addEventListener("contextmenu", this._handleRelease, options);

    this._observer = new MutationObserver(this._handleMutations);
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributeFilter: ["data-state"],
    });
  }

  private _unwatch() {
    this._watcher?.abort();
    this._watcher = null;
    this._observer?.disconnect();
    this._observer = null;
    this._overlayOpen = false;
  }

  private _startPositioning() {
    if (this._positioner) return;
    this._positioner = new AbortController();
    startPositionLoop(() => this._position(), this._positioner.signal);
  }

  private _stopPositioning() {
    this._positioner?.abort();
    this._positioner = null;
  }

  /** Lines of the trigger. An inline one around a block also has empty fragments. */
  private _lines(trigger: HTMLElement): DOMRect[] {
    return Array.from(trigger.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
  }

  private _lineAtPoint(): number {
    const trigger = this._part("hp-hover-card-trigger");
    const point = this._point;
    if (!trigger || !point) return 0;
    const distances = this._lines(trigger).map(
      (r) =>
        Math.max(r.top - point.y, point.y - r.bottom, 0) * 1e6 +
        Math.max(r.left - point.x, point.x - r.right, 0),
    );
    return Math.max(0, distances.indexOf(Math.min(...distances)));
  }

  private _position() {
    const trigger = this._part("hp-hover-card-trigger");
    const content = this._part("hp-hover-card-content");
    if (!trigger || !content) return;
    // The bounding rect of a wrapped link spans both lines and is next to neither.
    const lines = this._lines(trigger);
    const line = lines[Math.min(this._line, lines.length - 1)];
    const anchor: OverlayAnchor = line
      ? { getClientRects: () => [line], getBoundingClientRect: () => line }
      : trigger;
    positionOverlay({ anchor, content, align: this._align, gap: 8 });
  }
}

/** Attributes that change whether the keyboard reaches an element of the trigger. */
const OBSERVED_ATTRIBUTES = [
  "tabindex",
  "href",
  "disabled",
  "contenteditable",
  "controls",
  "type",
  "hidden",
  "inert",
];

@customElement("hp-hover-card-trigger")
export class HeadlessHoverCardTrigger extends HeadlessElement {
  private _observer: MutationObserver | null = null;
  /** Whether the tabindex on the element is the one written here. */
  private _ownsTabindex = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "hover-card-trigger");
    this.closest<HeadlessHoverCard>("hp-hover-card")?._sync?.();

    // By the markup alone. With many cards, asking for styles here makes the browser compute them
    // once for each one.
    this._syncTabindex(false);
    requestAnimationFrame(() => this._syncTabindex());
    this._observer = new MutationObserver((records) => {
      // Once the author writes the tabindex, it is theirs.
      if (records.some((r) => r.target === this && r.attributeName === "tabindex")) {
        this._ownsTabindex = false;
      }
      this._syncTabindex();
    });
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: OBSERVED_ATTRIBUTES,
    });
    // Styles, or something around the card, can change it with nothing to observe.
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") this._syncTabindex();
    };
    document.addEventListener("keydown", handleKeyDown, { capture: true, signal: this.signal });
    this.addEventListener("focusout", () => this._syncTabindex(), { signal: this.signal });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer?.disconnect();
    this._observer = null;
  }

  /** A tab stop for the trigger only when it holds none, so that there are never two. */
  private _syncTabindex(styles = true) {
    if (this.hasAttribute("tabindex") && !this._ownsTabindex) return;
    const needed = !controlsOf(this, styles).length;
    if (needed === this.hasAttribute("tabindex")) return;
    // Without it, the trigger would lose the focus. It goes when the focus leaves.
    if (!needed && (this.getRootNode() as Partial<Document>).activeElement === this) return;
    if (needed) this.setAttribute("tabindex", "0");
    else this.removeAttribute("tabindex");
    this._ownsTabindex = needed;
    this._observer?.takeRecords();
  }
}

@customElement("hp-hover-card-content")
export class HeadlessHoverCardContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "hover-card-content");
    this.setAttribute("data-hp-overlay-content", "");
    if (!this.hasAttribute("data-state")) {
      this.setAttribute("data-state", "closed");
      this.setAttribute("aria-hidden", "true");
      this.toggleAttribute("inert", true);
    }
    this.closest<HeadlessHoverCard>("hp-hover-card")?._sync?.();
  }
}
