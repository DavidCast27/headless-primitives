import { property } from "lit/decorators.js";
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { CarouselOrientation } from "./types.js";

/** The carousel that `part` belongs to: the closest one, so a nested carousel keeps its parts. */
const ownerOf = (part: Element) => part.closest<HpCarousel>("hp-carousel");

/** Has the carousel that owns `part` write the state of its items and dots on the next frame. */
const syncOwner = (part: Element) => ownerOf(part)?.["_scheduleSync"]?.();

const DEFAULT_INTERVAL = 5000;

/**
 * hp-carousel
 */
@customElement("hp-carousel")
export class HpCarousel extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) loop = false;

  private _orientation: CarouselOrientation = "horizontal";
  private _interval = DEFAULT_INTERVAL;
  private _autoplayTimer: any = null;
  private _activeIndex = 0;
  private _autoplay = false;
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
    // The autoplay that is running takes the new delay.
    if (this._autoplayTimer) {
      this.stop();
      this.start();
    }
  }

  @property({ type: Boolean, reflect: true })
  get autoplay(): boolean {
    return this._autoplay;
  }
  set autoplay(val: boolean) {
    this._autoplay = val;
    if (val && this.isConnected) this.start();
    else this.stop();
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

    if (this.autoplay) {
      this.start();
    }

    // The signal removes the listener when the carousel disconnects, so it is never added twice.
    this.addEventListener("keydown", this._onKeydown, { signal: this.signal });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.stop();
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

  start() {
    if (this._autoplayTimer) return;
    this._autoplayTimer = setInterval(() => this.next(), this.interval);
  }

  stop() {
    if (this._autoplayTimer) {
      clearInterval(this._autoplayTimer);
      this._autoplayTimer = null;
    }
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
    this.setAttribute("aria-live", "polite");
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
