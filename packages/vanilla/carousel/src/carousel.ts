import { property } from "lit/decorators.js";
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { CarouselOrientation } from "./types.js";

/** The carousel that `part` belongs to: the closest one, so a nested carousel keeps its parts. */
const ownerOf = (part: Element) => part.closest<HpCarousel>("hp-carousel");

/** Has the carousel that owns `part` write the state of its items and dots on the next frame. */
const syncOwner = (part: Element) => ownerOf(part)?.["_scheduleSync"]?.();

/** A slide that changes on its own is not announced. One that the user changes is. */
const syncLive = (content: Element) => {
  content.setAttribute("aria-live", ownerOf(content)?.["_rotating"] ? "off" : "polite");
};

const DEFAULT_INTERVAL = 5000;

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * hp-carousel
 */
@customElement("hp-carousel")
export class HpCarousel extends HeadlessElement {
  private _orientation: CarouselOrientation = "horizontal";
  private _interval = DEFAULT_INTERVAL;
  private _autoplayTimer: any = null;
  private _activeIndex = 0;
  private _loop = false;
  private _autoplay = false;
  /** Who asked for the rotation. It lasts while something holds the rotation, and after a move. */
  private _request: "none" | "autoplay" | "start" = "none";
  private _pointerInside = false;
  private _watching = false;
  private _reducedMotion?: MediaQueryList;
  private _observer?: MutationObserver;
  private _label = "Carousel";
  private _syncPending = false;

  private get _items(): HTMLElement[] {
    const content = this._own("hp-carousel-content")[0];
    return content ? this._own("hp-carousel-item", content) : [];
  }

  private get _dots(): HpCarouselDot[] {
    return this._own<HpCarouselDot>("hp-carousel-dot");
  }

  /** The `selector` elements under `root` that belong to this carousel, not to a nested one. */
  private _own<T extends HTMLElement>(selector: string, root: Element = this): T[] {
    return Array.from(root.querySelectorAll<T>(selector)).filter((el) => ownerOf(el) === this);
  }

  @property({ type: Boolean, reflect: true })
  get loop(): boolean {
    return this._loop;
  }
  set loop(val: boolean) {
    // Frameworks assign the text of a static attribute.
    this._loop = Boolean(val);
    this._syncRotation();
  }

  @property({ type: String, reflect: true, useDefault: true })
  get orientation(): CarouselOrientation {
    return this._orientation;
  }
  set orientation(val: CarouselOrientation) {
    // React clears a property with null or undefined, and Vue with "".
    this._orientation = val === "vertical" ? "vertical" : "horizontal";
  }

  @property({ type: Number, reflect: true, useDefault: true })
  get interval(): number {
    return this._interval;
  }
  set interval(val: number) {
    // Null, undefined, "" and the 0 that Vue assigns to clear a number are not a delay: the
    // timer would run without a pause. Frameworks also assign the text of a static attribute.
    const ms = Number(val);
    const next = Number.isFinite(ms) && ms > 0 ? ms : DEFAULT_INTERVAL;
    if (next === this._interval) return;
    this._interval = next;
    // The rotation that is running takes the new delay.
    if (this._rotating) {
      this._clearTimer();
      this._startTimer();
    }
  }

  @property({ type: Boolean, reflect: true })
  get autoplay(): boolean {
    return this._autoplay;
  }
  set autoplay(val: boolean) {
    this._autoplay = val;
    if (!val) this.stop();
    else if (this._request === "none") this._ask("autoplay");
  }

  @property({ type: String, reflect: true })
  get label(): string {
    return this._label;
  }
  set label(val: string) {
    this._label = val ?? "Carousel";
    this._sync();
  }

  // Declared for Lit so that a value assigned before the element is defined goes through the
  // setter once it is.
  @property({ attribute: false })
  get activeIndex(): number {
    return this._activeIndex;
  }
  set activeIndex(val: number) {
    const index = this._toSlideIndex(val);
    if (index === null) return;
    // Frameworks assign the property before the slides exist: an index is kept until there are
    // slides to check it against. See `_updateItems()`.
    const count = this._items.length;
    if (count > 0 && index >= count) return;
    const changed = index !== this._activeIndex;
    this._activeIndex = index;
    this._updateItems();
    this._sync();
    if (changed) this.emit("change", { activeIndex: index });
  }

  /** Returns `value` as the index of a slide, or null when it cannot be one. */
  private _toSlideIndex(value: unknown): number | null {
    // `dataset` and the value of an input are strings. A blank string is not a number:
    // `Number("")` is 0.
    const index = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    return typeof index === "number" && Number.isInteger(index) && index >= 0 ? index : null;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel");
    this.role = "region";
    this.setAttribute("aria-roledescription", "carousel");
    this._sync();
    requestAnimationFrame(() => {
      this._sync();
      requestAnimationFrame(() => {
        this._updateItems();
        // Fallback for VitePress hydration: retry if items not found yet
        if (this._items.length === 0) {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => this._updateItems());
          });
        }
      });
    });

    // The signal removes the listeners when the carousel disconnects, so none is added twice.
    const options = { signal: this.signal };
    this.addEventListener("keydown", this._onKeydown, options);
    // Followed also before anybody asks to rotate, so that `start()` knows about the pointer.
    this.addEventListener("pointerenter", this._onPointerInside, options);
    // A carousel that lands under a still pointer gets no pointerenter.
    this.addEventListener("pointermove", this._onPointerInside, options);
    this.addEventListener("pointerleave", this._onPointerLeave, options);
    this._ask(this._request);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer?.disconnect();
    this._watching = false;
    // No pointerleave comes from the place that the carousel left.
    this._pointerInside = false;
    // Not `_syncRotation()`: a carousel that is being moved is already connected again.
    this._clearTimer();
  }

  /** Listens to the rest of what changes the rotation. Only a carousel asked to rotate needs it. */
  private _watch() {
    if (this._watching) return;
    this._watching = true;
    const options = { signal: this.signal };
    this.addEventListener("focusin", this._syncRotation, options);
    this.addEventListener("focusout", this._onFocusOut, options);
    // The pointerleave can be lost, for example when the node under a finger is removed.
    window.addEventListener("pointerover", this._onPointerElsewhere, { ...options, capture: true });
    // The only event when the focus leaves an iframe in a slide for the rest of the page.
    window.addEventListener("focus", this._syncRotation, options);
    // Slides that come and go, and a focused element removed without a focusout.
    this._observer ??= new MutationObserver(this._syncRotation);
    this._observer.observe(this, { childList: true, subtree: true });

    this._reducedMotion = globalThis.matchMedia?.(REDUCED_MOTION);
    this._reducedMotion?.addEventListener("change", this._syncRotation, options);
  }

  private _onPointerInside = () => {
    if (this._pointerInside) return;
    this._pointerInside = true;
    this._syncRotation();
  };

  private _onPointerLeave = () => {
    this._pointerInside = false;
    this._syncRotation();
  };

  private _onPointerElsewhere = (e: Event) => {
    if (this._pointerInside && !e.composedPath().includes(this)) this._onPointerLeave();
  };

  private _onFocusOut = (e: FocusEvent) => {
    // The focus that moves inside the carousel has not left it.
    if (!this.contains(e.relatedTarget as Node | null)) this._syncRotation();
  };

  /** Read from the page and not kept, so that no missed event can leave it wrong. */
  private get _focusInside(): boolean {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    // The active element stays while the window is in the background, when `:focus-within` does
    // not match. `:focus-within` also sees the content of a slot.
    return this.contains(activeElement) || this.matches(":focus-within");
  }

  /** Whether the slides change on their own right now. */
  private get _rotating(): boolean {
    return this._autoplayTimer !== null;
  }

  private _shouldRotate(): boolean {
    if (!this.isConnected || this._request === "none") return false;
    if (this._request === "autoplay" && this._reducedMotion?.matches) return false;
    if (this._pointerInside || this._focusInside) return false;
    const count = this._items.length;
    // The slides may arrive after the carousel.
    if (count === 0) return true;
    return count > 1 && (this.loop || this.activeIndex < count - 1);
  }

  /** Runs the timer only while the rotation is asked for, can go on and nothing holds it. */
  private _syncRotation = () => {
    const rotate = this._shouldRotate();
    // Without a change, the `aria-live` of the author stays.
    if (rotate === this._rotating) return;
    if (rotate) this._startTimer();
    else this._clearTimer();
    this._own("hp-carousel-content").forEach(syncLive);
  };

  private _rotate = () => {
    // The focus gets into an iframe without a focusin.
    this._syncRotation();
    if (this._rotating) this.next();
  };

  private _startTimer() {
    this._autoplayTimer = setInterval(this._rotate, this.interval);
  }

  private _clearTimer() {
    clearInterval(this._autoplayTimer);
    this._autoplayTimer = null;
  }

  private _ask(request: "none" | "autoplay" | "start") {
    this._request = request;
    if (request !== "none" && this.isConnected) this._watch();
    this._syncRotation();
  }

  private _onKeydown = (e: KeyboardEvent) => {
    // A key pressed in a nested carousel bubbles up to here. The path is the one at dispatch
    // time, so the carousels on it agree on the owner even if a listener moves the target.
    const isCarousel = (node: EventTarget) => (node as Element).localName === "hp-carousel";
    if (e.composedPath().find(isCarousel) !== this) return;
    if (this.orientation === "horizontal") {
      if (e.key === "ArrowRight") this.next();
      if (e.key === "ArrowLeft") this.previous();
    } else {
      if (e.key === "ArrowDown") this.next();
      if (e.key === "ArrowUp") this.previous();
    }
  };

  /**
   * Writes the state of the items and dots on the next frame. Parts ask for it as they connect,
   * one at a time, so the carousel waits until they are all there.
   */
  private _scheduleSync() {
    if (this._syncPending) return;
    this._syncPending = true;
    requestAnimationFrame(() => {
      this._syncPending = false;
      this._updateItems();
    });
  }

  private _sync() {
    this.setAttribute("aria-label", this.label);
  }

  private _updateItems() {
    // An index assigned while there were no slides was not checked against them. If it names
    // none of the slides that arrived, the carousel goes back to the first one.
    const outOfRange = this._items.length > 0 && this._activeIndex >= this._items.length;
    if (outOfRange) this._activeIndex = 0;

    this._items?.forEach((item, index) => {
      if (index === this.activeIndex) {
        item.setAttribute("data-state", "active");
        item.setAttribute("aria-hidden", "false");
      } else {
        item.setAttribute("data-state", "inactive");
        item.setAttribute("aria-hidden", "true");
      }
    });

    this._dots?.forEach((dot) => {
      const active = dot.index === this.activeIndex;
      dot.setAttribute("data-state", active ? "active" : "inactive");
      dot.setAttribute("aria-pressed", active ? "true" : "false");
    });

    this._syncRotation();
    if (outOfRange) this.emit("change", { activeIndex: 0 });
  }

  next() {
    const nextIndex = this.activeIndex + 1;
    if (nextIndex < this._items.length) {
      this.activeIndex = nextIndex;
    } else if (this.loop) {
      this.activeIndex = 0;
    }
  }

  previous() {
    const prevIndex = this.activeIndex - 1;
    if (prevIndex >= 0) {
      this.activeIndex = prevIndex;
    } else if (this.loop) {
      this.activeIndex = this._items.length - 1;
    }
  }

  goTo(index: number) {
    if (this._items.length > 0) this.activeIndex = index;
  }

  /** Asks for the rotation, also with reduced motion. It waits while something holds it. */
  start() {
    this._ask("start");
  }

  stop() {
    this._ask("none");
  }
}

/**
 * hp-carousel-content
 */
@customElement("hp-carousel-content")
export class HpCarouselContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel-content");
    syncLive(this);
  }
}

/**
 * hp-carousel-item
 */
@customElement("hp-carousel-item")
export class HpCarouselItem extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel-item");
    this.role = "group";
    this.setAttribute("aria-roledescription", "slide");
    // An item that is moved keeps its state until the carousel writes it, on the next frame.
    if (!this.hasAttribute("data-state") || !ownerOf(this)) {
      this.setAttribute("data-state", "inactive");
    }
    syncOwner(this);
  }
}

/**
 * hp-carousel-previous
 */
@customElement("hp-carousel-previous")
export class HpCarouselPrevious extends HeadlessElement {
  private _onClick = () => {
    ownerOf(this)?.previous();
  };

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ownerOf(this)?.previous();
    }
  };

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel-previous");
    this.role = "button";
    this.tabIndex = 0;
    this.setAttribute("aria-label", "Previous slide");
    this.addEventListener("click", this._onClick, { signal: this.signal });
    this.addEventListener("keydown", this._onKeydown, { signal: this.signal });
  }
}

/**
 * hp-carousel-next
 */
@customElement("hp-carousel-next")
export class HpCarouselNext extends HeadlessElement {
  private _onClick = () => {
    ownerOf(this)?.next();
  };

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ownerOf(this)?.next();
    }
  };

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel-next");
    this.role = "button";
    this.tabIndex = 0;
    this.setAttribute("aria-label", "Next slide");
    this.addEventListener("click", this._onClick, { signal: this.signal });
    this.addEventListener("keydown", this._onKeydown, { signal: this.signal });
  }
}

/** Holds the label written by the dot, so that a label from the author can be told apart. */
const AUTO_LABEL_ATTR = "data-hp-auto-label";

/**
 * hp-carousel-dot
 */
@customElement("hp-carousel-dot")
export class HpCarouselDot extends HeadlessElement {
  private _index = 0;

  static get observedAttributes() {
    return [...super.observedAttributes, "aria-label"];
  }

  @property({ type: Number, reflect: true, useDefault: true })
  get index(): number {
    return this._index;
  }
  set index(val: number) {
    // Vue and React assign the text of a static attribute as a property. Null and undefined stay
    // as they are, so that clearing the property removes the attribute.
    this._index = val === null || val === undefined ? val : Number(val);
    this._sync();
    syncOwner(this);
  }

  private _onClick = () => {
    ownerOf(this)?.goTo(this.index);
  };

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      ownerOf(this)?.goTo(this.index);
    }
  };

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "carousel-dot");
    // A dot that is moved keeps its state until the carousel writes it, on the next frame.
    if (!this.hasAttribute("data-state") || !ownerOf(this)) {
      this.setAttribute("data-state", "inactive");
    }
    this.role = "button";
    this.tabIndex = 0;
    this._sync();
    syncOwner(this);
    this.addEventListener("click", this._onClick, { signal: this.signal });
    this.addEventListener("keydown", this._onKeydown, { signal: this.signal });
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    super.attributeChangedCallback(name, old, value);
    // The author may write or remove their label at any time.
    if (name === "aria-label") this._sync();
  }

  /**
   * Keeps the label in step with `index`, unless the author wrote one. The marker is an attribute
   * so that it also works in cloned markup. An author label identical to the last generated text
   * cannot be told apart: it counts as generated and keeps being updated.
   */
  private _sync() {
    if (!this.isConnected) return;
    const current = this.getAttribute("aria-label");
    if (current !== null && current !== this.getAttribute(AUTO_LABEL_ATTR)) {
      this.removeAttribute(AUTO_LABEL_ATTR);
      return;
    }
    // An empty or non-numeric index names the first slide, like the default.
    const label = `Go to slide ${(Number.isFinite(this._index) ? this._index : 0) + 1}`;
    // The marker goes first: writing the label runs this method again.
    this.setAttribute(AUTO_LABEL_ATTR, label);
    if (current !== label) this.setAttribute("aria-label", label);
  }
}
