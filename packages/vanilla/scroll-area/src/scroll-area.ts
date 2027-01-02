import {
  HeadlessElement,
  customElement,
  isRtl,
  ownPart,
  ownParts,
  setReference,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ScrollAreaOrientation } from "./types.js";

/**
 * Whether the content of the element starts at the right. There, `scrollLeft` goes from 0 to a
 * negative number. In vertical text, the side of the first line tells, and not the direction.
 */
function startsAtRight(element: HTMLElement): boolean {
  const { writingMode } = getComputedStyle(element);
  return writingMode.endsWith("-rl") || (!writingMode.endsWith("-lr") && isRtl(element));
}

/**
 * How far the viewport is from the start of its content, in the horizontal. With fractional sizes,
 * `scrollLeft` can be up to 1px out of its range.
 */
function scrollFromStart(viewport: HTMLElement): number {
  const distance = startsAtRight(viewport) ? -viewport.scrollLeft : viewport.scrollLeft;
  return Math.max(0, Math.min(distance, viewport.scrollWidth - viewport.clientWidth));
}

/** The viewport of the area that `part` belongs to, and not the one of an area inside it. */
function viewportOf(part: HTMLElement): HTMLElement | null {
  const root = part.closest<HTMLElement>("hp-scroll-area");
  return root && ownPart(root, "hp-scroll-area-viewport");
}

/**
 * Whether the element has a box, which can be of zero size. Without one, as with `display: none`,
 * it has no sizes to read. jsdom gives no boxes at all: there, every element has one.
 */
const hasBox = (element: HTMLElement) =>
  element.getClientRects().length > 0 || !element.checkVisibility;

function setMissing(element: HTMLElement, attributes: Record<string, string>) {
  for (const [name, value] of Object.entries(attributes)) {
    if (!element.hasAttribute(name)) element.setAttribute(name, value);
  }
}

/**
 * Reads the state of an area, and returns what writes it. They are apart because a read after a
 * write makes the browser do the layout again.
 */
function readArea(root: HTMLElement): () => void {
  const viewport = ownPart(root, "hp-scroll-area-viewport");
  if (!viewport) return () => {};
  const scrollbars = ownParts<HeadlessScrollAreaScrollbar>(root, "hp-scroll-area-scrollbar");
  const corner = ownPart(root, "hp-scroll-area-corner");
  const writeReferences = () => {
    for (const scrollbar of scrollbars) {
      setReference(scrollbar, "aria-controls", viewport);
      scrollbar.setAttribute("aria-valuemin", "0");
    }
  };
  if (!hasBox(viewport)) {
    // The state from before it was hidden stays. Without one, there is nothing to scroll yet: the
    // CSS takes a scrollbar that is `hidden` out of the way of the content.
    return () => {
      writeReferences();
      for (const scrollbar of scrollbars) {
        setMissing(scrollbar, {
          "data-state": "hidden",
          "aria-valuenow": "0",
          "aria-valuemax": "0",
        });
      }
      if (corner) setMissing(corner, { "data-state": "hidden" });
    };
  }

  const { scrollTop, scrollHeight, clientHeight, scrollWidth, clientWidth } = viewport;
  const maxY = scrollHeight - clientHeight;
  const maxX = scrollWidth - clientWidth;
  // `place` goes from 0 to 1, from the top or from the left.
  const y = {
    max: maxY,
    now: scrollTop,
    place: scrollTop / maxY,
    seen: clientHeight / scrollHeight,
  };
  const fromStart = scrollFromStart(viewport);
  const x = {
    max: maxX,
    now: fromStart,
    place: startsAtRight(viewport) ? 1 - fromStart / maxX : fromStart / maxX,
    seen: clientWidth / scrollWidth,
  };

  const bars = scrollbars.map((scrollbar) => {
    const isVertical = scrollbar.orientation === "vertical";
    const axis = isVertical ? y : x;
    const track = isVertical ? scrollbar.clientHeight : scrollbar.clientWidth;
    const length = Math.max(20, axis.seen * track);
    // The CSS puts the thumb at the side where the content of the scrollbar starts, which can be
    // another one than that of the viewport.
    const origin = isVertical ? 0 : Number(startsAtRight(scrollbar));
    const offset = (axis.place - origin) * (track - length);
    const thumb = scrollbar.querySelector<HTMLElement>("hp-scroll-area-thumb");
    return { scrollbar, thumb, isVertical, axis, length, offset };
  });

  return () => {
    writeReferences();
    for (const { scrollbar, thumb, isVertical, axis, length, offset } of bars) {
      if (thumb) {
        thumb.style[isVertical ? "height" : "width"] = `${length}px`;
        thumb.style.transform = `translate${isVertical ? "Y" : "X"}(${offset}px)`;
      }
      scrollbar.setAttribute("data-state", axis.max > 0 ? "visible" : "hidden");
      scrollbar.setAttribute("aria-valuenow", String(Math.round(axis.now)));
      scrollbar.setAttribute("aria-valuemax", String(Math.round(axis.max)));
    }
    corner?.setAttribute("data-state", y.max > 0 && x.max > 0 ? "visible" : "hidden");

    for (const [name, { max, now }] of Object.entries({ y, x })) {
      const rest = max - now;
      root.toggleAttribute(`data-has-overflow-${name}`, max > 0);
      root.toggleAttribute(`data-overflow-${name}-start`, max > 0 && now > 0);
      root.toggleAttribute(`data-overflow-${name}-end`, max > 0 && rest > 1);
      // For the CSS of a fade at the edges.
      viewport.style.setProperty(`--scroll-area-overflow-${name}-start`, `${now}px`);
      viewport.style.setProperty(`--scroll-area-overflow-${name}-end`, `${rest}px`);
    }
  };
}

const waiting = new Set<HTMLElement>();

/**
 * Updates the area of `part` in the next frame, when all its parts are there. The first frame that
 * comes updates all the areas that wait, and reads them all before it writes one. Each area asks
 * for its own frame, so one that never comes does not stop the others.
 */
function updateSoon(part: HTMLElement): void {
  const root = part.closest<HTMLElement>("hp-scroll-area");
  if (!root || waiting.has(root)) return;
  waiting.add(root);
  requestAnimationFrame(() => {
    const roots = Array.from(waiting).filter((area) => area.isConnected);
    waiting.clear();
    for (const write of roots.map(readArea)) write();
  });
}

/**
 * hp-scroll-area
 *
 * Contenedor de área de scroll con scrollbars personalizados y accesibles.
 * Sigue el patrón WAI-ARIA scrollbar (role="scrollbar").
 *
 * Anatomía:
 *   <hp-scroll-area>
 *     <hp-scroll-area-viewport>
 *       <hp-scroll-area-content>...</hp-scroll-area-content>
 *     </hp-scroll-area-viewport>
 *     <hp-scroll-area-scrollbar orientation="vertical">
 *       <hp-scroll-area-thumb></hp-scroll-area-thumb>
 *     </hp-scroll-area-scrollbar>
 *     <hp-scroll-area-scrollbar orientation="horizontal">
 *       <hp-scroll-area-thumb></hp-scroll-area-thumb>
 *     </hp-scroll-area-scrollbar>
 *     <hp-scroll-area-corner></hp-scroll-area-corner>
 *   </hp-scroll-area>
 */
@customElement("hp-scroll-area")
export class HeadlessScrollArea extends HeadlessElement {
  @property({ type: String, reflect: true })
  get orientation(): ScrollAreaOrientation {
    return this._orientation;
  }
  set orientation(v: ScrollAreaOrientation) {
    this._orientation = v || "vertical";
    this._sync();
  }

  private _orientation: ScrollAreaOrientation = "vertical";

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area");
    this._sync();
    requestAnimationFrame(() => this._sync());
    updateSoon(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
  }

  private _sync() {
    this.setAttribute("data-orientation", this._orientation);
  }
}

/**
 * hp-scroll-area-viewport
 *
 * El contenedor scrollable real. El componente no oculta los scrollbars nativos del
 * navegador: lo hace el CSS que da su aspecto a los scrollbars personalizados.
 */
@customElement("hp-scroll-area-viewport")
export class HeadlessScrollAreaViewport extends HeadlessElement {
  private _viewportId = "";

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area-viewport");
    this._viewportId = `hp-scroll-area-viewport-${this.hpId}`;
    if (!this.id) this.id = this._viewportId;

    this.addEventListener("scroll", this._handleScroll, { passive: true });
    updateSoon(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("scroll", this._handleScroll);
  }

  private _handleScroll = () => {
    this.syncScrollbars();
    this.emit("scroll", {
      scrollTop: this.scrollTop,
      scrollLeft: this.scrollLeft,
      scrollHeight: this.scrollHeight,
      scrollWidth: this.scrollWidth,
      clientHeight: this.clientHeight,
      clientWidth: this.clientWidth,
    });
  };

  /** Updates the area now. Call it after a change of size or of direction, which nothing tells. */
  syncScrollbars() {
    const root = this.closest<HTMLElement>("hp-scroll-area");
    if (root) readArea(root)();
  }
}

/**
 * hp-scroll-area-content
 *
 * Wrapper del contenido dentro del viewport. Permite que el contenido
 * sea más grande que el viewport para activar el scroll.
 */
@customElement("hp-scroll-area-content")
export class HeadlessScrollAreaContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area-content");
    updateSoon(this);
  }
}

/**
 * hp-scroll-area-scrollbar
 *
 * Scrollbar personalizado. Soporta orientación vertical y horizontal.
 * Implementa role="scrollbar" con atributos ARIA correctos.
 */
@customElement("hp-scroll-area-scrollbar")
export class HeadlessScrollAreaScrollbar extends HeadlessElement {
  @property({ type: String, reflect: true })
  get orientation(): "vertical" | "horizontal" {
    return this._orientation;
  }
  set orientation(v: "vertical" | "horizontal") {
    this._orientation = v || "vertical";
    this._sync();
  }

  private _orientation: "vertical" | "horizontal" = "vertical";
  private _isDragging = false;
  private _dragStartPos = 0;
  private _dragStartScroll = 0;
  private _endThumbDrag: (() => void) | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area-scrollbar");
    this.setAttribute("role", "scrollbar");
    this.setAttribute("tabindex", "0");
    this._sync();

    this.addEventListener("mousedown", this._handleTrackClick);
    this.addEventListener("keydown", this._handleKeyDown);
    updateSoon(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("mousedown", this._handleTrackClick);
    this.removeEventListener("keydown", this._handleKeyDown);
    this._endThumbDrag?.();
  }

  private _sync() {
    this.setAttribute("data-orientation", this._orientation);
    this.setAttribute("aria-orientation", this._orientation);
  }

  private _handleTrackClick = (e: MouseEvent) => {
    const thumb = this.querySelector<HeadlessScrollAreaThumb>("hp-scroll-area-thumb");
    if (!thumb) return;
    // If click is on the thumb itself, delegate to thumb drag
    if (e.target === thumb || thumb.contains(e.target as Node)) return;

    const viewport = viewportOf(this);
    if (!viewport) return;

    const rect = this.getBoundingClientRect();
    if (this._orientation === "vertical") {
      const clickRatio = (e.clientY - rect.top) / rect.height;
      viewport.scrollTop = clickRatio * (viewport.scrollHeight - viewport.clientHeight);
    } else {
      const clickRatio = (e.clientX - rect.left) / rect.width;
      const ratio = startsAtRight(viewport) ? clickRatio - 1 : clickRatio;
      viewport.scrollLeft = ratio * (viewport.scrollWidth - viewport.clientWidth);
    }
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    const viewport = viewportOf(this);
    if (!viewport) return;

    const step = 40;
    const pageStep =
      this._orientation === "vertical" ? viewport.clientHeight : viewport.clientWidth;
    // The sign of `scrollLeft` towards the end. The arrows go to the side that they show.
    const toEnd = startsAtRight(viewport) ? -1 : 1;

    switch (e.key) {
      case "ArrowDown":
        if (this._orientation === "vertical") {
          e.preventDefault();
          viewport.scrollTop += step;
        }
        break;
      case "ArrowUp":
        if (this._orientation === "vertical") {
          e.preventDefault();
          viewport.scrollTop -= step;
        }
        break;
      case "ArrowRight":
        if (this._orientation === "horizontal") {
          e.preventDefault();
          viewport.scrollLeft += step;
        }
        break;
      case "ArrowLeft":
        if (this._orientation === "horizontal") {
          e.preventDefault();
          viewport.scrollLeft -= step;
        }
        break;
      case "PageDown":
        e.preventDefault();
        if (this._orientation === "vertical") viewport.scrollTop += pageStep;
        else viewport.scrollLeft += toEnd * pageStep;
        break;
      case "PageUp":
        e.preventDefault();
        if (this._orientation === "vertical") viewport.scrollTop -= pageStep;
        else viewport.scrollLeft -= toEnd * pageStep;
        break;
      case "Home":
        e.preventDefault();
        if (this._orientation === "vertical") viewport.scrollTop = 0;
        else viewport.scrollLeft = 0;
        break;
      case "End":
        e.preventDefault();
        if (this._orientation === "vertical") viewport.scrollTop = viewport.scrollHeight;
        else viewport.scrollLeft = toEnd * viewport.scrollWidth;
        break;
    }
  };

  /**
   * Follows the pointer until it is released, cancelled, or its capture is lost. Without a
   * `pointerId` it follows any pointer and captures none.
   */
  startThumbDrag(startPos: number, startScroll: number, pointerId?: number) {
    // A second pointer does not take over a drag.
    if (this._isDragging) return;
    this._isDragging = true;
    this._dragStartPos = startPos;
    this._dragStartScroll = startScroll;
    this.setAttribute("data-dragging", "");

    const thumb = this.querySelector<HeadlessScrollAreaThumb>("hp-scroll-area-thumb");
    const isDragPointer = (e: PointerEvent) => pointerId === undefined || e.pointerId === pointerId;

    const onMove = (e: PointerEvent) => {
      if (!isDragPointer(e)) return;
      const viewport = viewportOf(this);
      if (!viewport) return;

      const delta =
        this._orientation === "vertical"
          ? e.clientY - this._dragStartPos
          : e.clientX - this._dragStartPos;

      const trackSize = this._orientation === "vertical" ? this.clientHeight : this.clientWidth;
      const contentSize =
        this._orientation === "vertical" ? viewport.scrollHeight : viewport.scrollWidth;
      const viewportSize =
        this._orientation === "vertical" ? viewport.clientHeight : viewport.clientWidth;

      const scrollRatio =
        (contentSize - viewportSize) / (trackSize - (viewportSize / contentSize) * trackSize);
      const scrollDelta = delta * scrollRatio;

      if (this._orientation === "vertical") {
        viewport.scrollTop = this._dragStartScroll + scrollDelta;
      } else {
        viewport.scrollLeft = this._dragStartScroll + scrollDelta;
      }
    };

    const onEnd = (e: PointerEvent) => {
      if (isDragPointer(e)) this._endThumbDrag?.();
    };

    // The thumb loses the capture when it is taken away, and the document reports the one of a
    // thumb that was removed. A touch on a child of the thumb is first captured by that child,
    // which loses it to the thumb: that loss bubbles here and is not the end of the drag.
    const onCaptureLost = (e: PointerEvent) => {
      if (e.target === e.currentTarget) onEnd(e);
    };

    this._endThumbDrag = () => {
      this._endThumbDrag = null;
      this._isDragging = false;
      this.removeAttribute("data-dragging");
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onEnd);
      document.removeEventListener("pointercancel", onEnd);
      document.removeEventListener("lostpointercapture", onCaptureLost);
      thumb?.removeEventListener("lostpointercapture", onCaptureLost);
    };

    // The thumb captures the pointer, so its events keep coming while it is over an iframe,
    // which would receive them, and they bubble to the document.
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onEnd);
    document.addEventListener("pointercancel", onEnd);
    document.addEventListener("lostpointercapture", onCaptureLost);
    thumb?.addEventListener("lostpointercapture", onCaptureLost);
    if (pointerId === undefined) return;
    try {
      thumb?.setPointerCapture(pointerId);
    } catch {
      // It rejects a pointer that is not active, such as the one of a synthetic event.
    }
  }
}

/**
 * hp-scroll-area-thumb
 *
 * El indicador de posición dentro del scrollbar.
 * Su tamaño y posición se calculan dinámicamente según el contenido.
 */
@customElement("hp-scroll-area-thumb")
export class HeadlessScrollAreaThumb extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area-thumb");
    this.addEventListener("pointerdown", this._handlePointerDown);
    updateSoon(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("pointerdown", this._handlePointerDown);
  }

  private _handlePointerDown = (e: PointerEvent) => {
    e.preventDefault(); // the press does not focus the scrollbar, and no mouse events follow it

    const scrollbar = this.closest<HeadlessScrollAreaScrollbar>("hp-scroll-area-scrollbar");
    if (!scrollbar) return;

    const viewport = viewportOf(scrollbar);
    if (!viewport) return;

    const startPos = scrollbar.orientation === "vertical" ? e.clientY : e.clientX;
    const startScroll =
      scrollbar.orientation === "vertical" ? viewport.scrollTop : viewport.scrollLeft;

    scrollbar.startThumbDrag(startPos, startScroll, e.pointerId);
  };
}

/**
 * hp-scroll-area-corner
 *
 * Esquina donde se intersectan los dos scrollbars.
 * Solo visible cuando ambos scrollbars están activos.
 */
@customElement("hp-scroll-area-corner")
export class HeadlessScrollAreaCorner extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "scroll-area-corner");
    this.setAttribute("aria-hidden", "true");
    updateSoon(this);
  }
}
