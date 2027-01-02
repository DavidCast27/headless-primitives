/** What a panel is placed next to. Every element is one. */
export interface PositionAnchor {
  /** In viewport coordinates. For a panel at the pointer, a rectangle without size. */
  getBoundingClientRect(): DOMRect;
  /** Empty while the anchor is not rendered: the panel stays where it is. */
  getClientRects?(): ArrayLike<DOMRect>;
}

/** Everything but `gap` is read on each use, because it can change while the panel is open. */
export interface PositionOptions {
  /** Must be `position: absolute` or `fixed`. */
  panel(): HTMLElement | null;
  anchor(): PositionAnchor | null;
  /** The side of the anchor where it goes if there is room. Defaults to `bottom`. */
  side?(): "bottom" | "top" | "inline-end";
  /**
   * The edge of the anchor that it lines up with, in the direction of the text of the panel. With
   * `inline-end`, `start` is the top edge. Defaults to `start`.
   */
  align?(): "start" | "end";
  /** The distance to the anchor in px. Defaults to 0. */
  gap?: number;
}

type Side = "top" | "bottom" | "inline-start" | "inline-end";
type Align = "start" | "end";

const OPPOSITE_SIDE = { bottom: "top", top: "bottom", "inline-end": "inline-start" } as const;
const OPPOSITE_ALIGN = { start: "end", end: "start" } as const;

/** Less than half of an item, so that one at the edge of the panel is still in view. */
const ENTRY_ANIMATION_PX = 16;

/**
 * Places a panel next to an anchor, where the user can see it: inside the window, and inside every
 * container that clips it.
 *
 * - Without room at its side, it goes to the opposite one. It keeps the side while it fits there.
 * - Without room on any of the two, a panel that can scroll gets a `max-height`, and does not cover
 *   its anchor. One with `overflow: visible` keeps its size, and covers it.
 * - Without room from its edge of the anchor, it lines up with the other one, or else moves as far
 *   as it needs.
 *
 * It writes `data-side` and `data-align`, and these inline styles: `left` and `top`; `max-width`
 * and `max-height` when it needs them; and `right` and `margin-right`, which keep the automatic
 * width the same in every position. When it ends, the page gets its own values back of all of them
 * but `left` and `top`.
 *
 * Inside an ancestor that is scaled, turned or skewed, or that has a `clip-path`, it looks at the
 * window only. In a turned or skewed one, the box around the panel is what it places.
 */
export class Positioner {
  private _options: PositionOptions;
  private _signal: AbortSignal | null = null;
  private _frame = 0;
  private _panel: HTMLElement | null = null;
  private _side = new Kept<Side>();
  private _align = new Kept<Align>();
  /** Where nothing clips the panel, if that is known. */
  private _visibleArea: Area | null = null;
  /** What the limits of its size depend on. */
  private _limitedFor = "";

  constructor(options: PositionOptions) {
    this._options = options;
  }

  /** Places the panel, and follows the anchor until the signal ends. */
  start(signal: AbortSignal): void {
    if (signal.aborted) return;
    this._end();
    this._signal = signal;
    // An earlier start that ends now is not the one that places it.
    const end = () => this._signal === signal && this._end();
    signal.addEventListener("abort", end, { once: true });
    const follow = () => {
      this.update();
      // What gives the panel or the anchor can end it, or start it again.
      if (this._signal === signal) this._frame = requestAnimationFrame(follow);
    };
    follow();
  }

  private _end(): void {
    cancelAnimationFrame(this._frame);
    this._signal = null;
    this._changePanel(null);
  }

  /** Places the panel now, and not in the next frame. Does nothing if it is not started. */
  update(): void {
    if (!this._signal) return;
    const { side, align, gap = 0 } = this._options;
    const panel = this._options.panel();
    const anchor = this._options.anchor();
    if (!this._signal) return;
    if (panel !== this._panel) this._changePanel(panel);
    if (!panel || !anchor || anchor.getClientRects?.().length === 0) return;

    const visible = clipArea(windowArea(), panel);
    const area = visible ?? windowArea();
    this._visibleArea = visible;
    const around = anchor.getBoundingClientRect();
    const askedSide = side?.() ?? "bottom";
    const askedAlign = align?.() ?? "start";
    const isBeside = askedSide === "inline-end";

    freeWidth(panel);
    const style = getComputedStyle(panel);
    // `auto` is not always resolved, and then it is not known what to correct.
    if (Number.isNaN(parseFloat(style.left))) panel.style.left = "0px";
    if (Number.isNaN(parseFloat(style.top))) panel.style.top = "0px";
    const isRtl = style.direction === "rtl";
    const canScroll = style.overflowY !== "visible";
    const scale = scaleAround(panel, style);

    const room = { area, top: around.top, bottom: around.bottom, askedSide, scale };
    const limitedFor = () => {
      const { maxWidth, maxHeight } = panel.style;
      return JSON.stringify([room, panel.scrollWidth, panel.scrollHeight, maxWidth, maxHeight]);
    };
    const isLimited = hasLimits(panel);
    // Its own limits hide the size that it would have. While nothing changes they are still right,
    // and to take them off would start a transition again in each frame.
    const keepsLimits = isLimited && this._limitedFor === limitedFor();
    const { scrollTop } = panel;
    if (isLimited && !keepsLimits) restoreStyles(panel, LIMITS);

    const limit = (name: "max-width" | "max-height", available: number) => {
      if (canScroll && !keepsLimits) limitSize(panel, style, name, available);
    };
    const x = { start: around.left, end: around.right, min: area.left, max: area.right };
    const y = { start: around.top, end: around.bottom, min: area.top, max: area.bottom };
    const [main, cross] = isBeside ? [x, y] : [y, x];
    const widthOf = () => panel.offsetWidth * scale.x;
    const heightOf = () => panel.offsetHeight * scale.y;
    const mainSize = isBeside ? widthOf : heightOf;
    const crossSize = isBeside ? heightOf : widthOf;

    const isAfter = (side: Side) =>
      isBeside ? (side === "inline-end") !== isRtl : side === "bottom";
    const isAtEnd = (align: Align) => (align === "end") !== (isRtl && !isBeside);
    const startOfSide = (side: Side, size: number) =>
      isAfter(side) ? main.end + gap : main.start - gap - size;
    const startOfEdge = (align: Align, size: number) =>
      isAtEnd(align) ? cross.end - size : cross.start;
    const roomAt = (side: Side) =>
      isAfter(side)
        ? main.max - Math.max(main.min, main.end + gap)
        : Math.min(main.max, main.start - gap) - main.min;

    limit("max-width", (area.right - area.left) / scale.x);
    let size = mainSize();
    const other = OPPOSITE_SIDE[askedSide];
    let chosenSide = keepsLimits
      ? this._side.current
      : this._side.choose(askedSide, other, (side) => fits(startOfSide(side, size), size, main));
    if (!chosenSide) {
      // A panel beside its anchor is not limited by it, and covers it on any of the two sides.
      chosenSide = !isBeside && roomAt(other) > roomAt(askedSide) ? other : askedSide;
      this._side.current = chosenSide;
    }
    const largest = isBeside ? 0 : roomAt(chosenSide);
    limit("max-height", (largest > 0 ? largest : area.bottom - area.top) / scale.y);
    size = mainSize();
    const along = clamp(startOfSide(chosenSide, size), size, main);

    size = crossSize();
    const chosenAlign =
      this._align.choose(askedAlign, OPPOSITE_ALIGN[askedAlign], (align) =>
        fits(startOfEdge(align, size), size, cross),
      ) ?? askedAlign;
    const across = clamp(startOfEdge(chosenAlign, size), size, cross, gap);

    if (hasLimits(panel)) {
      this._limitedFor = limitedFor();
      // Without the limits there was less to scroll.
      if (panel.scrollTop !== scrollTop) panel.scrollTo({ top: scrollTop, behavior: "instant" });
    }
    const [left, top] = isBeside ? [along, across] : [across, along];
    // It is corrected by how far it is from there. That is right in any containing block.
    const rect = panel.getBoundingClientRect();
    const own = ownTransform(panel, style);
    const [dx, dy] = [left - rect.left, top - rect.top];
    // An ancestor that only moves it changes no distance.
    const back = visible ? null : turnBack(panel, dx, dy);
    setInset(panel, "left", style.left, (back?.x ?? dx / scale.x) + own.x);
    setInset(panel, "top", style.top, (back?.y ?? dy / scale.y) + own.y);
    setAttribute(panel, "data-side", chosenSide);
    setAttribute(panel, "data-align", chosenAlign);
  }

  /**
   * Scrolls the panel until `item` is in view, and nothing else. Returns whether it is. If not, as
   * in a scaled ancestor, only the browser can bring it into view, by scrolling everything.
   */
  scrollTo(item: HTMLElement): boolean {
    const visible = this._visibleArea;
    const content = this._panel;
    if (!visible || !content) return false;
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
    const above = start - toNumber(scrollPaddingTop) - toNumber(scrollMarginTop);
    const below = end + toNumber(scrollPaddingBottom) + toNumber(scrollMarginBottom);
    const distance = above < 0 ? above : below > 0 ? Math.min(above, below) : 0;
    if (distance) content.scrollTo({ top: content.scrollTop + distance, behavior: "instant" });

    const after = item.getBoundingClientRect();
    const area = clipArea({ left, top, right, bottom }, item, content);
    return !!area && after.top >= area.top - 1 && after.bottom <= area.bottom + 1;
  }

  /** The next panel starts again: nothing of the last one is kept. */
  private _changePanel(panel: HTMLElement | null): void {
    const last = this._panel;
    this._panel = panel;
    this._side.current = null;
    this._align.current = null;
    this._visibleArea = null;
    this._limitedFor = "";
    if (panel) placedBy.set(panel, this);
    if (last && placedBy.get(last) === this) {
      placedBy.delete(last);
      void restoreAfterExit(last);
    }
  }
}

/** One of two opposite places. It stays the same while it fits, unless another one is asked for. */
class Kept<T extends Side | Align> {
  current: T | null = null;
  private _asked: T | null = null;

  /** Returns null if it fits in none of the two. */
  choose(asked: T, opposite: T, doesFit: (place: T) => boolean): T | null {
    if (asked !== this._asked) this.current = null;
    this._asked = asked;
    const places = [this.current ?? asked, asked, opposite];
    return (this.current = places.find(doesFit) ?? null);
  }
}

// Inline styles

const LIMITS = ["max-width", "max-height"];

/** Who places each panel now. Another `Positioner` can take it from one that ended. */
const placedBy = new WeakMap<HTMLElement, Positioner>();

interface OwnStyle {
  /** The value that this wrote. */
  own: string;
  /** The ones of the page that it replaced. */
  page: string;
  priority: string;
}

/** By panel and name. They outlive their `Positioner` while the panel fades out. */
const ownStyles = new WeakMap<HTMLElement, Map<string, OwnStyle>>();

function writeStyle(panel: HTMLElement, name: string, value: string): void {
  const { style } = panel;
  const styles = ownStyles.get(panel) ?? new Map<string, OwnStyle>();
  ownStyles.set(panel, styles);
  const page = style.getPropertyValue(name);
  const last = styles.get(name);
  const isOwn = !!last && page === last.own;
  const priority = isOwn ? last.priority : style.getPropertyPriority(name);
  style.setProperty(name, value);
  const own = style.getPropertyValue(name);
  styles.set(name, { own, page: isOwn ? last.page : page, priority });
}

function restoreStyles(panel: HTMLElement, names?: string[]): void {
  const styles = ownStyles.get(panel);
  styles?.forEach(({ own, page, priority }, name) => {
    if (names && !names.includes(name)) return;
    styles.delete(name);
    // The page may have written another one meanwhile.
    if (panel.style.getPropertyValue(name) === own) panel.style.setProperty(name, page, priority);
  });
}

/** The panel would change its size while it fades out. */
async function restoreAfterExit(panel: HTMLElement): Promise<void> {
  // The transition starts with the state that the component writes once this has ended.
  await Promise.resolve();
  const animations = panel.getAnimations?.() ?? [];
  if (animations.length) await Promise.allSettled(animations.map(({ finished }) => finished));
  if (!placedBy.has(panel)) restoreStyles(panel);
}

function hasLimits(panel: HTMLElement): boolean {
  const styles = ownStyles.get(panel);
  return LIMITS.some((name) => styles?.has(name));
}

/**
 * In a narrow container, the automatic width depends on `left`, and `left` on the width. This leaves
 * room for all of it. With a `right` of the page, the panel would fill that room.
 */
function freeWidth(panel: HTMLElement): void {
  writeStyle(panel, "margin-right", "-99999px");
  writeStyle(panel, "right", "auto");
}

/** Makes the panel fit in `available`, which is in its own pixels. */
function limitSize(
  panel: HTMLElement,
  style: CSSStyleDeclaration,
  name: "max-width" | "max-height",
  available: number,
): void {
  const size = name === "max-width" ? panel.offsetWidth : panel.offsetHeight;
  // Without any visible part there is nothing to fit in.
  if (available <= 0 || size <= available) return;
  // With `box-sizing: content-box`, the limit does not count the padding and the border.
  const inner = parseFloat(name === "max-width" ? style.width : style.height) || size;
  writeStyle(panel, name, `${Math.max(0, Math.floor(available - (size - inner)))}px`);
}

// Places. All of them are in viewport coordinates.

type Area = Record<"left" | "top" | "right" | "bottom", number>;

interface Range {
  min: number;
  max: number;
}

function fits(start: number, size: number, { min, max }: Range): boolean {
  return start >= min && start + size <= max;
}

/** The nearest start where it is inside, and that far from the ends if there is so much room. */
function clamp(start: number, size: number, { min, max }: Range, distance = 0): number {
  if (fits(start, size, { min, max })) return start;
  const margin = Math.max(0, Math.min(distance, (max - min - size) / 2));
  return Math.max(min + margin, Math.min(start, max - margin - size));
}

/** What the window shows, without its scrollbars. */
function windowArea(): Area {
  const { clientWidth, clientHeight } = document.documentElement;
  // In quirks mode, clientHeight is the height of the document.
  const right = Math.min(window.innerWidth, clientWidth || Infinity);
  const bottom = Math.min(window.innerHeight, clientHeight || Infinity);
  return { left: 0, top: 0, right, bottom };
}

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

// Coordinates

/** Skips subpixel changes, which come from rounding and would restart CSS transitions. */
function setInset(el: HTMLElement, name: "left" | "top", current: string, delta: number) {
  const value = toNumber(current) + delta;
  if (!(Math.abs(parseFloat(el.style[name]) - value) < 0.1)) el.style[name] = `${value}px`;
}

function setAttribute(el: HTMLElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** The scale that the ancestors give to `el`, without the one of its own entry animation. */
function scaleAround(el: HTMLElement, style: CSSStyleDeclaration) {
  const rect = el.getBoundingClientRect();
  const own = ownTransform(el, style);
  return {
    x: ancestorScale(rect.width, el.offsetWidth * own.scaleX),
    y: ancestorScale(rect.height, el.offsetHeight * own.scaleY),
  };
}

/**
 * A distance on the screen, in the coordinates of `el`. Returns null unless its ancestors mirror it
 * or turn it by more than 45 degrees: each correction that ignores that moves it further away.
 */
function turnBack(el: Element, x: number, y: number): DOMPoint | null {
  let map = new DOMMatrix();
  for (let box = parentOf(el); box; box = parentOf(box)) {
    const { transform, rotate, scale, zoom } = getComputedStyle(box);
    const own = transform && transform !== "none" ? new DOMMatrix(transform) : new DOMMatrix();
    const [angle] = numbers(rotate);
    const [sx = 1, sy = sx] = numbers(scale);
    const size = parseFloat(zoom) || 1;
    const around = new DOMMatrix().rotate(angle || 0).scale(sx * size, sy * size);
    map = around.multiply(own).multiply(map);
  }
  if (map.a >= Math.abs(map.b) && map.d >= Math.abs(map.c)) return null;
  // With `w: 0` it is a distance and not a point.
  return map.inverse().transformPoint({ x, y, z: 0, w: 0 });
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

/** `auto` is 0. */
function toNumber(length: string): number {
  return parseFloat(length) || 0;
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
