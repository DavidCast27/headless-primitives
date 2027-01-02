/** What a panel is placed next to. Every element is one. */
export interface PositionAnchor {
  /** In viewport coordinates. For a panel at the pointer, a rectangle without size. */
  getBoundingClientRect(): DOMRect;
  /** Empty while it is not rendered: the panel stays where it is. */
  getClientRects?(): ArrayLike<DOMRect>;
}

/** What is a function is read on each use, because it can change while the panel is open. */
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
  /**
   * For a panel with any content, that the user does not scroll to see the rest of. Without room from
   * its edge of the anchor, it only moves, and it always stays `gap` away from the edges of the
   * window on that axis. One that is taller than its container goes to the side where the window has
   * room for it, and not always to the one that it asks for.
   */
  goesByWindow?: boolean;
  /**
   * For a panel whose anchor the user still has to reach, such as a link. Without room on either
   * side, it stays next to its anchor, with its end out of view, and does not move over it.
   */
  neverCovers?: boolean;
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
 *   its anchor. One with `overflow: visible` keeps its size, and covers it, unless it has
 *   `neverCovers`.
 * - Without room from its edge of the anchor, it lines up with the other one, or else moves as far
 *   as it needs. With `goesByWindow` it only moves.
 * - Two panels go with their anchor when the page scrolls, also out of view: one that is still
 *   taller than all that can be seen, and one whose anchor is out of view.
 *
 * It writes `data-side` and `data-align`, and these inline styles: `left` and `top`; `max-width`
 * and `max-height` when it needs them; and `right` and `margin-right`, which keep the automatic
 * width the same in every position. When it ends, the page gets its own values back of all of them
 * but `left` and `top`.
 *
 * It does not know what a `clip-path` cuts. In an ancestor that is turned or skewed, it goes by the
 * boxes around the panel and around what clips it.
 */
export class Positioner {
  private _options: PositionOptions;
  private _signal: AbortSignal | null = null;
  private _frame = 0;
  private _panel: HTMLElement | null = null;
  private _side = new Kept<Side>();
  private _align = new Kept<Align>();
  /** Where nothing clips the panel. */
  private _visibleArea: Area | null = null;
  /** Whether the last place is inside of it, also if a transition has not taken the panel there. */
  private _isInView = false;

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
    const { gap = 0, goesByWindow = false, neverCovers = false } = this._options;
    const panel = this._options.panel();
    const anchor = this._options.anchor();
    if (!this._signal) return;
    if (panel !== this._panel) this._changePanel(panel);
    if (!panel || !anchor || [panel, anchor].some((it) => it.getClientRects?.().length === 0)) {
      return;
    }

    const around = anchor.getBoundingClientRect();
    const askedSide = this._options.side?.() ?? "bottom";
    const askedAlign = this._options.align?.() ?? "start";
    const isBeside = askedSide === "inline-end";

    const style = getComputedStyle(panel);
    // The page shows it in the flow, for example in a narrow window: it has no place to look for.
    if (style.position === "static") return;
    const view = windowArea();
    const area = clipArea({ ...view }, panel);
    this._visibleArea = area;
    // `auto` is not always resolved, and then it is not known what to correct.
    if (Number.isNaN(parseFloat(style.left))) panel.style.left = "0px";
    if (Number.isNaN(parseFloat(style.top))) panel.style.top = "0px";
    // From right to left, `left` does nothing in a panel with a `right` and a width of the page.
    const marginEdge = panel.offsetLeft - toNumber(style.marginLeft);
    if (Math.abs(marginEdge - toNumber(style.left)) > 1) writeStyle(panel, style, "right", "auto");
    const isRtl = style.direction === "rtl";
    const canScroll = style.overflowY !== "visible";
    const isAtPoint = !around.width && !around.height;
    const map = mapAround(panel);
    const scale = scaleAround(panel, style, map);
    /** The `left` and `top` that put it there. It is corrected by how far it is now. */
    const insetsAt = (left: number, top: number) => {
      const rect = panel.getBoundingClientRect();
      const own = ownTransform(panel, style);
      const [dx, dy] = [left - rect.left, top - rect.top];
      const { x, y } = turnBack(map, dx, dy) ?? { x: dx / scale.x, y: dy / scale.y };
      return [toNumber(style.left) + x + own.x, toNumber(style.top) + y + own.y] as const;
    };

    // On the screen, and without its entry animation. `offsetWidth` is an integer.
    const { scaleX, scaleY } = ownTransform(panel, style);
    const widthOf = () =>
      scaleX ? panel.getBoundingClientRect().width / scaleX : panel.offsetWidth * scale.x;
    const heightOf = () =>
      scaleY ? panel.getBoundingClientRect().height / scaleY : panel.offsetHeight * scale.y;

    // The automatic width comes from what `left` and `margin-right` leave of the container. With
    // the same sum in every place, it is always the one that it has from the edge of its anchor. The
    // container of a fixed panel is the window, where an anchor can be next to the right edge: that
    // one always has the width that it has from the left edge.
    const pageMarginRight = toNumber(pageStyleOf(panel, style, "margin-right"));
    const edge = isBeside ? around.right : around.left;
    const [startLeft] = insetsAt(style.position === "fixed" ? area.left : edge, around.top);
    const startSum = startLeft + toNumber(style.marginLeft) + pageMarginRight;
    const isAtEnd = (align: Align) => (align === "end") !== (isRtl && !isBeside);
    // Lined up with the right edge, it has the whole container, or all up to there if the container
    // goes on after the anchor, or is scaled. It also has the whole container before it lines up
    // with any: one with wrapped lines would always fit at the left edge.
    const marginLeft = toNumber(style.marginLeft);
    const outside = toNumber(style.left) + toNumber(style.marginRight) + toNumber(style.right);
    const container = outside + marginLeft + widthOf() / scale.x;
    const room = (around.right - area.left) / scale.x - pageMarginRight;
    const afterEdge = container - marginLeft - startLeft;
    const isLonger = afterEdge > (around.right - edge) / scale.x + 0.5 || scale.x !== 1;
    const sumAt = (align: Align | null | undefined) => {
      if (isBeside || !isAtEnd(align ?? askedAlign)) return startSum;
      const sum = container - marginLeft - room;
      return Math.min(startSum, isLonger ? sum : Math.max(sum, pageMarginRight));
    };
    const { current } = this._align;
    let sum =
      current === undefined && !isBeside ? Math.min(startSum, pageMarginRight) : sumAt(current);
    // While a transition moves the panel, the two of them change, and the sum does not.
    const keepSum = () => {
      if (isNear(toNumber(style.left) + toNumber(style.marginRight), sum)) return;
      setMarginRight(panel, style, sum - toNumber(style.left));
    };
    if (isAtPoint) {
      // It can be anywhere in the container, also where nothing is left.
      writeStyle(panel, style, "margin-right", "-99999px");
      writeStyle(panel, style, "right", "auto");
    } else {
      keepSum();
    }

    const marginOf = (value: string, scale: number) => toNumber(value) * scale;
    const x = {
      ...placesNextTo(
        around.left,
        around.right,
        marginOf(style.marginLeft, scale.x),
        pageMarginRight * scale.x,
      ),
      min: area.left,
      max: area.right,
    };
    const y = {
      ...placesNextTo(
        around.top,
        around.bottom,
        marginOf(style.marginTop, scale.y),
        marginOf(style.marginBottom, scale.y),
      ),
      min: area.top,
      max: area.bottom,
    };
    const [main, cross] = isBeside ? [x, y] : [y, x];
    const mainSize = isBeside ? widthOf : heightOf;
    const crossSize = isBeside ? heightOf : widthOf;

    const isAfter = (side: Side) =>
      isBeside ? (side === "inline-end") !== isRtl : side === "bottom";
    const startOfSide = (side: Side, size: number) =>
      isAfter(side) ? main.after + gap : main.before - gap - size;
    const startOfEdge = (align: Align, size: number) =>
      isAtEnd(align) ? cross.end - size : cross.start;
    const roomAt = (side: Side) =>
      isAfter(side)
        ? main.max - Math.max(main.min, main.after + gap)
        : Math.min(main.max, main.before - gap) - main.min;

    const other = OPPOSITE_SIDE[askedSide];
    const isOtherLarger = !isBeside && roomAt(other) > roomAt(askedSide);
    if (canScroll || isAtPoint) {
      limitSize(panel, style, "max-width", widthOf() / scale.x, (area.right - area.left) / scale.x);
    }
    const chooseAlign = () => {
      const size = crossSize();
      const fitsFrom = (align: Align) => fits(startOfEdge(align, size), size, cross);
      const doesFit = goesByWindow ? () => true : fitsFrom;
      return this._align.choose(askedAlign, OPPOSITE_ALIGN[askedAlign], doesFit);
    };
    // Its height depends on its width.
    if (!isBeside && !isAtPoint) {
      sum = sumAt(chooseAlign());
      keepSum();
    }
    if (canScroll) {
      // A panel beside its anchor is not limited by it, and can cover it.
      const largest = isBeside ? 0 : roomAt(isOtherLarger ? other : askedSide);
      const height = largest > 0 ? largest : area.bottom - area.top;
      limitSize(panel, style, "max-height", heightOf() / scale.y, height / scale.y);
    }
    // Otherwise it goes with its anchor when the page scrolls. The user sees the rest of a panel
    // that is too tall like that, and one without its anchor would stay alone over the page.
    const staysInX = isAtPoint || overlaps(around, area);
    const isTooTall = !isAtPoint && !canFit(heightOf(), y);
    const staysInY = staysInX && !isTooTall;
    this._isInView = staysInX && staysInY;
    let size = mainSize();
    const hasRoomInWindow = (side: Side) => {
      const { min, max } = rangeOf(view, isBeside);
      const start = startOfSide(side, size);
      return isAfter(side) ? start + size < max + 0.5 : start > min - 0.5;
    };
    const movesIntoView = !neverCovers && (isBeside ? staysInX : staysInY);
    const isOtherBetter =
      goesByWindow && !movesIntoView
        ? !hasRoomInWindow(askedSide) && hasRoomInWindow(other)
        : isOtherLarger && !isTooTall;
    const chosenSide =
      this._side.choose(askedSide, other, (side) => fits(startOfSide(side, size), size, main)) ??
      (isOtherBetter ? other : askedSide);
    let along = startOfSide(chosenSide, size);
    if (movesIntoView) along = clamp(along, size, main);

    const chosenAlign = chooseAlign() ?? askedAlign;
    size = crossSize();
    let across = startOfEdge(chosenAlign, size);
    if (isBeside ? staysInY : staysInX) across = clamp(across, size, cross, gap);
    if (goesByWindow) across = moveInside(across, size, rangeOf(view, !isBeside), gap);

    const [left, top] = isBeside ? insetsAt(along, across) : insetsAt(across, along);
    setInset(panel, "left", left);
    setInset(panel, "top", top);
    if (!isAtPoint) setMarginRight(panel, style, sum - parseFloat(panel.style.left));
    setAttribute(panel, "data-side", chosenSide);
    setAttribute(panel, "data-align", chosenAlign);
  }

  /**
   * Scrolls the panel until `item` is in view, and nothing else. Returns whether it is. If not, as
   * in a turned ancestor, only the browser can bring it into view, by scrolling everything.
   */
  scrollTo(item: HTMLElement): boolean {
    const visible = this._visibleArea;
    const content = this._panel;
    if (!visible || !content || !isStraight(mapAround(content))) return false;
    const { left, top, right, bottom } = content.getBoundingClientRect();
    const isMoving = Boolean(content.getAnimations?.().length);
    // On its way to a place in view, the browser would scroll the page to where it is now.
    if (!isMoving || !this._isInView) {
      const slack = isMoving ? ENTRY_ANIMATION_PX : 1;
      if (left < visible.left - slack || right > visible.right + slack) return false;
      if (top < visible.top - slack || bottom > visible.bottom + slack) return false;
    }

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
    return after.top >= area.top - 1 && after.bottom <= area.bottom + 1;
  }

  /** The next panel starts again: nothing of the last one is kept. */
  private _changePanel(panel: HTMLElement | null): void {
    const last = this._panel;
    this._panel = panel;
    this._side.current = undefined;
    this._align.current = undefined;
    this._visibleArea = null;
    this._isInView = false;
    if (panel) placedBy.set(panel, this);
    if (last && placedBy.get(last) === this) {
      placedBy.delete(last);
      void restoreAfterExit(last);
    }
  }
}

/** One of two opposite places. It stays the same while it fits, unless another one is asked for. */
class Kept<T extends Side | Align> {
  /** Null if it fits in none of the two, and undefined before it is chosen. */
  current: T | null | undefined;
  private _asked: T | null = null;

  /** Returns null if it fits in none of the two. */
  choose(asked: T, opposite: T, doesFit: (place: T) => boolean): T | null {
    if (asked !== this._asked) this.current = undefined;
    this._asked = asked;
    const places = [this.current ?? asked, asked, opposite];
    return (this.current = places.find(doesFit) ?? null);
  }
}

// Inline styles

/** Who places each panel now. Another `Positioner` can take it from one that ended. */
const placedBy = new WeakMap<HTMLElement, Positioner>();

interface OwnStyle {
  /** The value that this wrote. */
  own: string;
  /** The ones of the page that it replaced. */
  page: string;
  priority: string;
  /** What the panel had with them, or with a style sheet. */
  computed: string;
}

/** By panel and name. They outlive their `Positioner` while the panel fades out. */
const ownStyles = new WeakMap<HTMLElement, Map<string, OwnStyle>>();

/** What this wrote, unless the page has written another one meanwhile. */
function ownStyleOf(panel: HTMLElement, name: string): OwnStyle | undefined {
  const last = ownStyles.get(panel)?.get(name);
  return last?.own === panel.style.getPropertyValue(name) ? last : undefined;
}

/** The computed value that the page gives to the panel. */
function pageStyleOf(panel: HTMLElement, style: CSSStyleDeclaration, name: string): string {
  return ownStyleOf(panel, name)?.computed ?? style.getPropertyValue(name);
}

function writeStyle(
  panel: HTMLElement,
  computed: CSSStyleDeclaration,
  name: string,
  value: string,
): void {
  const { style } = panel;
  const last = ownStyleOf(panel, name) ?? {
    page: style.getPropertyValue(name),
    priority: style.getPropertyPriority(name),
    computed: computed.getPropertyValue(name),
  };
  if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
  const styles = ownStyles.get(panel) ?? new Map<string, OwnStyle>();
  styles.set(name, { ...last, own: style.getPropertyValue(name) });
  ownStyles.set(panel, styles);
}

/** Gives the page one of its styles back, or all of them. */
function restoreStyles(panel: HTMLElement, only?: string): void {
  const styles = ownStyles.get(panel);
  styles?.forEach(({ page, priority }, name) => {
    if (only && name !== only) return;
    if (ownStyleOf(panel, name)) panel.style.setProperty(name, page, priority);
    styles.delete(name);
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

/**
 * Makes the panel fit in `available`, and not larger than the page lets it be. Both `size`, the one
 * that it has, and `available` are in its own pixels, with their fractions. A limit only changes to another one, or goes when it limits nothing: without it for a
 * moment, the panel would lose what the user scrolled to.
 */
function limitSize(
  panel: HTMLElement,
  style: CSSStyleDeclaration,
  name: "max-width" | "max-height",
  size: number,
  available: number,
): void {
  const isWidth = name === "max-width";
  const inner = () => parseFloat(isWidth ? style.width : style.height);
  // Without any visible part there is nothing to fit in.
  if (available <= 0 || (size <= available && !ownStyleOf(panel, name))) return;
  // With `box-sizing: content-box`, the limit does not count the padding and the border.
  const exact = available - (size - (inner() || size));
  const last = parseFloat(/[\d.]+(?=px\)?$)/.exec(ownStyleOf(panel, name)?.own ?? "")?.[0] ?? "");
  // In a scaled ancestor, 189 is 188.9999 in some frames: the last limit stays if it is as good.
  const isAsGood = last < exact + 0.05 && last > exact - 1.01;
  const limit = isAsGood ? last : Math.max(0, Math.floor(exact));
  const ofPage = pageStyleOf(panel, style, name);
  const isPercent = ofPage.includes("%");
  if (!isPercent && parseFloat(ofPage) <= limit) return restoreStyles(panel, name);
  writeStyle(panel, style, name, isPercent ? `min(${ofPage}, ${limit}px)` : `${limit}px`);
  // While a transition changes the limit, `style` has the value of that moment.
  const current = parseFloat(style.getPropertyValue(name)) || limit;
  if (inner() < Math.min(limit, current) - 1) restoreStyles(panel, name);
}

// Places. All of them are in viewport coordinates.

type Area = Record<"left" | "top" | "right" | "bottom", number>;

interface Range {
  min: number;
  max: number;
}

function rangeOf({ left, top, right, bottom }: Area, isHorizontal: boolean): Range {
  return isHorizontal ? { min: left, max: right } : { min: top, max: bottom };
}

/**
 * On one axis, where a panel starts or ends next to an anchor. The margins that the page gives to
 * the panel are more distance to the anchor, or to the edge that it lines up with.
 */
function placesNextTo(start: number, end: number, marginStart: number, marginEnd: number) {
  return {
    start: start + marginStart,
    end: end - marginEnd,
    before: start - marginEnd,
    after: end + marginStart,
  };
}

/** Less than a pixel out of it comes from rounding. */
function fits(start: number, size: number, { min, max }: Range): boolean {
  return start > min - 0.5 && start + size < max + 0.5;
}

/** Whether a part of `rect` is in `area`. */
function overlaps(rect: Area, area: Area): boolean {
  const { left, top, right, bottom } = rect;
  return right > area.left && left < area.right && bottom > area.top && top < area.bottom;
}

/** Whether there is a start where it fits. */
function canFit(size: number, { min, max }: Range): boolean {
  return size < max - min + 1;
}

/** Moves only what does not fit. That one is then `distance` away from the end. */
function clamp(start: number, size: number, range: Range, distance = 0): number {
  return fits(start, size, range) ? start : moveInside(start, size, range, distance);
}

/** The nearest start where it is inside, and that far from the ends if there is so much room. */
function moveInside(start: number, size: number, { min, max }: Range, distance: number): number {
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

/** Cuts `area` down to what the overflow of the ancestors of `element`, up to `last`, shows. */
function clipArea(area: Area, element: Element, last?: Element): Area {
  const { documentElement: root, body } = document;
  let clipping = clippingParent(element);
  for (let box = parentOf(element); box; box = box === last ? null : parentOf(box)) {
    if (box !== clipping || box === root) continue;
    clipping = clippingParent(box);

    const style = getComputedStyle(box);
    const containsPaint =
      /paint|strict|content/.test(style.contain) || style.contentVisibility === "auto";
    // The overflow of the body applies to the viewport, unless the root element has its own.
    const isOfViewport = box === body && getComputedStyle(root).overflowX === "visible";
    // Overflow does not apply to the rows of a table, nor to groups of them.
    if (isOfViewport || /^table-(row|header|footer)/.test(style.display)) continue;
    const rect = box.getBoundingClientRect();
    const { offsetWidth, offsetHeight } = box as HTMLElement;
    const scaleX = scaleOf(rect.width, offsetWidth);
    const scaleY = scaleOf(rect.height, offsetHeight);
    const left = rect.left + box.clientLeft * scaleX;
    const top = rect.top + box.clientTop * scaleY;
    // An inline element has no client size and does not clip, whatever its overflow is.
    if ((containsPaint || style.overflowX !== "visible") && box.clientWidth > 0) {
      area.left = Math.max(area.left, left);
      area.right = Math.min(area.right, left + box.clientWidth * scaleX);
    }
    if ((containsPaint || style.overflowY !== "visible") && box.clientHeight > 0) {
      area.top = Math.max(area.top, top);
      area.bottom = Math.min(area.bottom, top + box.clientHeight * scaleY);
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

/** A subpixel difference comes from rounding, and to write it would restart CSS transitions. */
function isNear(a: number, b: number): boolean {
  return Math.abs(a - b) < 0.1;
}

function setInset(el: HTMLElement, name: "left" | "top", value: number) {
  if (!isNear(parseFloat(el.style[name]), value)) el.style[name] = `${value}px`;
}

function setMarginRight(panel: HTMLElement, style: CSSStyleDeclaration, value: number) {
  const name = "margin-right";
  const own = ownStyleOf(panel, name)?.own ?? "";
  if (isNear(toNumber(pageStyleOf(panel, style, name)), value)) restoreStyles(panel, name);
  else if (!isNear(parseFloat(own), value)) writeStyle(panel, style, name, `${value}px`);
}

function setAttribute(el: HTMLElement, name: string, value: string) {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
}

/** The scale that the ancestors give to `el`, without the one of its own entry animation. */
function scaleAround(el: HTMLElement, style: CSSStyleDeclaration, map: DOMMatrix | null) {
  const rect = el.getBoundingClientRect();
  const { scaleX, scaleY } = ownTransform(el, style);
  const { a = 1, b = 0, c = 0, d = 1 } = map ?? {};
  // A closed panel can have a scale of 0, and then no size to measure.
  return {
    x: scaleX ? scaleOf(rect.width, el.offsetWidth * scaleX) : Math.hypot(a, b),
    y: scaleY ? scaleOf(rect.height, el.offsetHeight * scaleY) : Math.hypot(c, d),
  };
}

/** What the ancestors of `el` do to a distance in it. Null if it is nothing, as in most pages. */
function mapAround(el: Element): DOMMatrix | null {
  let map: DOMMatrix | null = null;
  for (let box = parentOf(el); box; box = parentOf(box)) {
    const { transform, rotate, scale, zoom } = getComputedStyle(box);
    const hasEffect = [transform, rotate, scale].some((value) => value && value !== "none");
    if (!hasEffect && (zoom || "1") === "1") continue;
    const own = transform && transform !== "none" ? new DOMMatrix(transform) : new DOMMatrix();
    const [angle] = numbers(rotate);
    const [sx = 1, sy = sx] = numbers(scale);
    const size = parseFloat(zoom) || 1;
    const around = new DOMMatrix().rotate(angle || 0).scale(sx * size, sy * size);
    map = around.multiply(own).multiply(map ?? undefined);
  }
  return map;
}

/** Whether its horizontal and vertical lines stay like that, and in the same direction. */
function isStraight(map: DOMMatrix | null): boolean {
  if (!map) return true;
  const { a, b, c, d } = map;
  return a > 0 && d > 0 && Math.max(Math.abs(b), Math.abs(c)) < 1e-6;
}

/**
 * A distance on the screen, before what `map` does to it. Returns null unless that mirrors it or
 * turns it by more than 45 degrees: each correction that ignores it moves the panel further away.
 */
function turnBack(map: DOMMatrix | null, x: number, y: number): DOMPoint | null {
  if (!map || (map.a >= Math.abs(map.b) && map.d >= Math.abs(map.c))) return null;
  // With `w: 0` it is a distance and not a point.
  return map.inverse().transformPoint({ x, y, z: 0, w: 0 });
}

/** `offsetWidth` is an integer, so a difference below 1px is rounding and not a scale. */
function scaleOf(rectSize: number, layoutSize: number): number {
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
