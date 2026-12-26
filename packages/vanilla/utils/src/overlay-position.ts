/**
 * Utilities shared by overlay components (popover, dropdown-menu, context-menu, select).
 * Centralizes scroll-parent detection, anchored positioning and a rAF-driven
 * position recompute loop.
 */

/**
 * Walks up the DOM ancestors of `el` and returns every scrollable parent
 * plus `window`. Useful for attaching `scroll` listeners that should
 * reposition an overlay anchored to a trigger.
 */
export function getScrollParents(el: HTMLElement): EventTarget[] {
  const parents: EventTarget[] = [];
  let node: HTMLElement | null = el.parentElement;
  while (node) {
    const { overflow, overflowY, overflowX } = getComputedStyle(node);
    if (/auto|scroll|overlay/.test(overflow + overflowY + overflowX)) parents.push(node);
    node = node.parentElement;
  }
  parents.push(window);
  return parents;
}

/**
 * Repeatedly invokes `compute` on every animation frame until `signal`
 * is aborted. Returns no handle: cancellation is driven entirely by the
 * AbortSignal so callers can plug it into HeadlessElement's per-open
 * AbortController and have positioning stop automatically when the
 * overlay closes or the host disconnects.
 */
export function startPositionLoop(compute: () => void, signal: AbortSignal): void {
  if (signal.aborted) return;
  let rafId = 0;
  const tick = () => {
    if (signal.aborted) return;
    compute();
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
  signal.addEventListener("abort", () => cancelAnimationFrame(rafId), { once: true });
}

/** What `positionOverlay` reads from an anchor. Every element is one. */
export interface OverlayAnchor {
  getBoundingClientRect(): DOMRect;
  /** Empty while the anchor is not rendered. */
  getClientRects(): ArrayLike<DOMRect>;
}

export interface OverlayPositionOptions {
  anchor: OverlayAnchor;
  /** Must be `position: fixed` or `absolute`. */
  content: HTMLElement;
  /** Which horizontal edges of `anchor` and `content` line up. */
  align: "start" | "end";
  /** Distance in px to the anchor, and minimum horizontal distance to the viewport edges. */
  gap: number;
}

/**
 * Places `content` below `anchor`, or above it when only that side has room,
 * and keeps it horizontally inside the viewport. Writes `top`, `left`,
 * `data-side` and `data-align`. Does nothing while `anchor` is not rendered.
 *
 * The target is computed in viewport coordinates and `top`/`left` are corrected
 * by how far `content` is from it. This works for any containing block: the
 * viewport, a transformed ancestor or, with `position: absolute`, a positioned one.
 * The `translate` of `content` is kept as an offset from the target.
 *
 * The width of `content` must not depend on `left`: with `width: auto`, text wraps
 * again after moving. Rotated or skewed content and ancestors are not supported.
 */
export function positionOverlay({ anchor, content, align, gap }: OverlayPositionOptions): void {
  if (anchor.getClientRects().length === 0) return;

  const style = getComputedStyle(content);
  const anchorRect = anchor.getBoundingClientRect();
  const rect = content.getBoundingClientRect();
  const own = ownTransform(content, style);
  const scaleX = ancestorScale(rect.width, content.offsetWidth * own.scaleX);
  const scaleY = ancestorScale(rect.height, content.offsetHeight * own.scaleY);
  // Final size on screen, without the scale of an entry animation.
  const width = content.offsetWidth * scaleX;
  const height = content.offsetHeight * scaleY;

  const fitsBelow = window.innerHeight - anchorRect.bottom >= height + gap;
  const fitsAbove = anchorRect.top > height + gap;
  const side = height > 0 && !fitsBelow && fitsAbove ? "top" : "bottom";
  const top = side === "top" ? anchorRect.top - height - gap : anchorRect.bottom + gap;

  const aligned = align === "end" ? anchorRect.right - width : anchorRect.left;
  // Unlike innerWidth, clientWidth leaves out the scrollbar.
  const maxLeft = document.documentElement.clientWidth - width - gap;
  const left = Math.max(gap, Math.min(aligned, maxLeft));

  setInset(content, "left", style.left, (left - rect.left) / scaleX + own.x);
  setInset(content, "top", style.top, (top - rect.top) / scaleY + own.y);
  setAttribute(content, "data-side", side);
  setAttribute(content, "data-align", align);
}

/** Skips subpixel changes, which come from rounding and would restart CSS transitions. */
function setInset(el: HTMLElement, name: "left" | "top", current: string, delta: number) {
  const value = (parseFloat(current) || 0) + delta;
  if (!(Math.abs(parseFloat(el.style[name]) - value) < 0.1)) el.style[name] = `${value}px`;
}

function setAttribute(el: HTMLElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** `offsetWidth` is an integer, so a difference below 1px is rounding and not a scale. */
function ancestorScale(rectSize: number, layoutSize: number): number {
  return rectSize > 0 && Math.abs(rectSize - layoutSize) >= 1 ? rectSize / layoutSize : 1;
}

/** Scale of `el` by its own CSS, and how far that CSS moves its top left corner. */
function ownTransform(el: HTMLElement, style: CSSStyleDeclaration) {
  const { transform, translate, scale, transformOrigin } = style;
  const matrix =
    transform && transform !== "none"
      ? new DOMMatrixReadOnly(transform)
      : { a: 1, d: 1, e: 0, f: 0 };
  const [originX = 0, originY = 0] = numbers(transformOrigin);
  const [sx = 1, sy = sx] = numbers(scale);
  // Splits "calc(10% + 12px) 0px" only at the space outside the parentheses.
  const [tx = "", ty = ""] = (translate || "").split(/ (?![^(]*\))/);
  const scaleX = sx * matrix.a;
  const scaleY = sy * matrix.d;
  return {
    scaleX,
    scaleY,
    x: originX * (1 - scaleX) + sx * matrix.e + toPx(tx, el.offsetWidth),
    y: originY * (1 - scaleY) + sy * matrix.f + toPx(ty, el.offsetHeight),
  };
}

function numbers(value: string | undefined): number[] {
  return value && value !== "none" ? value.split(" ").map(parseFloat) : [];
}

/** Adds up a computed length: "12px", "10%" or "calc(10% - 12px)". */
function toPx(length: string, size: number): number {
  let total = 0;
  for (const [, value, unit] of length.matchAll(/([+-]? ?[\d.]+(?:e[+-]?\d+)?)(px|%)/g)) {
    const amount = Number(value.replace(" ", ""));
    total += unit === "%" ? (amount * size) / 100 : amount;
  }
  return total;
}
