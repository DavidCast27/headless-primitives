import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { positionOverlay } from "./index.js";

interface Layout {
  /** Layout size. `offsetWidth` and `offsetHeight` round it. */
  width: number;
  height: number;
  /** Viewport position of the containing block. Not 0,0 under a transformed ancestor. */
  origin?: { x: number; y: number };
  /** Scale applied by an ancestor. */
  ancestorScale?: number;
  /** Computed style of the content, and the box it produces: size factor and corner offset. */
  own?: { css: Record<string, string>; scale: number; x: number; y: number };
}

const size = { width: 200, height: 100 };
const styles = new Map<Element, () => Record<string, string>>();

function anchorAt(left: number, top: number, width = 80, height = 40): HTMLElement {
  const el = document.createElement("div");
  el.getBoundingClientRect = () => new DOMRect(left, top, width, height);
  return el;
}

/** happy-dom has no layout: this derives the rect from top/left, as a browser would. */
function contentWith(layout: Layout): HTMLElement {
  const el = document.createElement("div");
  const left = () => parseFloat(el.style.left) || 0;
  const top = () => parseFloat(el.style.top) || 0;
  Object.defineProperty(el, "offsetWidth", { get: () => Math.round(layout.width) });
  Object.defineProperty(el, "offsetHeight", { get: () => Math.round(layout.height) });
  el.getBoundingClientRect = () => {
    const { width, height, origin = { x: 0, y: 0 }, ancestorScale = 1 } = layout;
    const own = layout.own ?? { scale: 1, x: 0, y: 0 };
    return new DOMRect(
      origin.x + ancestorScale * (left() + own.x),
      origin.y + ancestorScale * (top() + own.y),
      width * ancestorScale * own.scale,
      height * ancestorScale * own.scale,
    );
  };
  styles.set(el, () => ({
    left: `${left()}px`,
    top: `${top()}px`,
    transform: "none",
    translate: "none",
    scale: "none",
    transformOrigin: `${layout.width / 2}px ${layout.height / 2}px`,
    ...layout.own?.css,
  }));
  return el;
}

function place(content: HTMLElement, anchor: HTMLElement, align: "start" | "end" = "start") {
  positionOverlay({ anchor, content, align, gap: 8 });
  return [parseFloat(content.style.left), parseFloat(content.style.top)];
}

describe("positionOverlay", () => {
  beforeEach(() => {
    // The difference with clientWidth is a scrollbar.
    vi.stubGlobal("innerWidth", 1015);
    vi.stubGlobal("innerHeight", 800);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    vi.stubGlobal("getComputedStyle", (el: Element) => styles.get(el)?.());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    styles.clear();
  });

  it("places the content below the anchor", () => {
    const content = contentWith(size);
    expect(place(content, anchorAt(250, 150))).toEqual([250, 198]);
    expect(content.getAttribute("data-side")).toBe("bottom");
    expect(content.getAttribute("data-align")).toBe("start");
  });

  it("aligns the right edges with align end", () => {
    const content = contentWith(size);
    expect(place(content, anchorAt(400, 150), "end")).toEqual([280, 198]);
    expect(content.getAttribute("data-align")).toBe("end");
  });

  describe("side", () => {
    it.each([
      // The content needs 108px: its height plus the gap.
      ["bottom", "exactly fits below", 652, 800],
      ["top", "is 1px short below", 653, 800],
      ["bottom", "is 1px short on both sides", 108, 250],
      ["top", "fits only above", 109, 250],
    ])("is %s when the content %s", (side, _, anchorTop, viewportHeight) => {
      vi.stubGlobal("innerHeight", viewportHeight);
      const content = contentWith(size);
      const [, top] = place(content, anchorAt(250, anchorTop));
      expect(content.getAttribute("data-side")).toBe(side);
      expect(top).toBe(side === "top" ? anchorTop - 108 : anchorTop + 48);
    });
  });

  it("keeps the gap to the scrollbar on the right", () => {
    expect(place(contentWith(size), anchorAt(900, 150))[0]).toBe(792); // 1000 - 200 - 8
  });

  it("keeps the gap to the left edge of the viewport", () => {
    expect(place(contentWith(size), anchorAt(20, 150), "end")[0]).toBe(8);
  });

  it("keeps the start of content that is wider than the viewport visible", () => {
    expect(place(contentWith({ width: 1200, height: 100 }), anchorAt(250, 150))[0]).toBe(8);
  });

  it("compensates a containing block that is not the viewport", () => {
    const content = contentWith({ ...size, origin: { x: 240, y: 140 } });
    expect(place(content, anchorAt(250, 150))).toEqual([10, 58]);
  });

  it("compensates a scaled ancestor", () => {
    const content = contentWith({ ...size, origin: { x: 100, y: 50 }, ancestorScale: 0.5 });
    place(content, anchorAt(250, 150), "end");
    const rect = content.getBoundingClientRect();
    expect([rect.right, rect.top]).toEqual([330, 198]);
  });

  it("does not take the rounding of offsetWidth for a scale", () => {
    const content = contentWith({ width: 50.4, height: 20.4, origin: { x: 500, y: 500 } });
    const [left, top] = place(content, anchorAt(250, 150));
    expect(left).toBeCloseTo(-250, 6);
    expect(top).toBeCloseTo(-302, 6);
  });

  // The corner offset of a scale around the center is half of the size it removes.
  it.each([
    [
      "transform",
      { css: { transform: "matrix(0.9, 0, 0, 0.9, 4, -6)" }, scale: 0.9, x: 10 + 4, y: 5 - 6 },
    ],
    ["scale", { css: { scale: "0.9" }, scale: 0.9, x: 10, y: 5 }],
    [
      "scale and transform",
      // The scale also applies to the translation of the matrix.
      {
        css: { scale: "0.5", transform: "matrix(0.8, 0, 0, 0.8, 20, -10)" },
        scale: 0.4,
        x: 60 + 10,
        y: 30 - 5,
      },
    ],
  ])("does not follow an entry animation that uses %s", (_, own) => {
    const layout: Layout = { ...size, own };
    const content = contentWith(layout);
    const anchor = anchorAt(250, 150);
    const during = place(content, anchor);
    layout.own = undefined;
    const after = place(content, anchor);
    for (const [left, top] of [during, after]) {
      expect(left).toBeCloseTo(250, 6);
      expect(top).toBeCloseTo(198, 6);
    }
  });

  it.each([
    ["12px", 12, 0],
    ["0px -12px", 0, -12],
    ["10% 50%", 20, 50],
    ["calc(10% + 12px) 0px", 32, 0],
    ["0px calc(50% - 12px)", 0, 38],
    ["1e-05px -2e+01px", 0.00001, -20],
  ])("keeps translate: %s as an offset", (translate, x, y) => {
    const content = contentWith({ ...size, own: { css: { translate }, scale: 1, x, y } });
    place(content, anchorAt(250, 150));
    const rect = content.getBoundingClientRect();
    expect(rect.left).toBeCloseTo(250 + x, 6);
    expect(rect.top).toBeCloseTo(198 + y, 6);
  });

  it("writes nothing when only subpixel rounding changes", () => {
    const layout: Layout = { ...size, origin: { x: 0, y: 0 } };
    const content = contentWith(layout);
    const anchor = anchorAt(250, 150);
    place(content, anchor);
    const setAttribute = vi.spyOn(content, "setAttribute");
    layout.origin = { x: 0.05, y: -0.05 };
    expect(place(content, anchor)).toEqual([250, 198]);
    layout.origin = { x: 0.5, y: -0.5 };
    expect(place(content, anchor)).toEqual([249.5, 198.5]);
    expect(setAttribute).not.toHaveBeenCalledWith("data-side", expect.anything());
    expect(setAttribute).not.toHaveBeenCalledWith("data-align", expect.anything());
  });

  it("leaves the content in place while the anchor is not rendered", () => {
    const content = contentWith(size);
    place(content, anchorAt(250, 150));
    const hidden = anchorAt(0, 0, 0, 0);
    hidden.getClientRects = () => [] as unknown as DOMRectList;
    expect(place(content, hidden)).toEqual([250, 198]);
  });

  it("accepts an anchor that is not an element, such as one line of a wrapped link", () => {
    const line = new DOMRect(250, 150, 80, 20);
    const content = contentWith(size);
    positionOverlay({
      anchor: { getBoundingClientRect: () => line, getClientRects: () => [line] },
      content,
      align: "start",
      gap: 8,
    });
    expect([content.style.left, content.style.top]).toEqual(["250px", "178px"]);
  });
});
