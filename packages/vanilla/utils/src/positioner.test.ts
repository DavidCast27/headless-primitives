import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Positioner, type PositionAnchor, type PositionOptions } from "./index.js";

/** The window is 1000x700, and its scrollbar takes 15px more. */
const WINDOW = { width: 1000, height: 700 };

interface Box {
  width: number;
  height: number;
}

interface PanelLayout extends Box {
  /** With an automatic width: the one of its containing block. `width` is then the widest. */
  container?: number;
  minWidth?: number;
  /** `visible` is a panel that cannot scroll. */
  overflow?: "auto" | "visible";
  parent?: HTMLElement;
  /** Defaults to the parent. */
  offsetParent?: null;
  /** Where `left: 0; top: 0` puts it, in viewport coordinates. */
  origin?: { x: number; y: number };
  /** The scale of an ancestor. */
  scale?: number;
  /** An ancestor turns it over, left to right. */
  isMirrored?: true;
  /** The `max-height` of the style sheet. */
  cssMaxHeight?: number;
  /** The `max-height` of this moment, on its way to the inline one. */
  transition?: number;
  /** The margins of the style sheet: top, right, bottom and left. */
  margin?: [number, number, number, number];
  /** Where it is while `left` and `top` are `auto`. */
  staticPlace?: { left: number; top: number };
  /** Its own transform: the computed styles, and the scale and the offset that they give it. */
  own?: { css: Record<string, string>; scale: number; x: number; y: number };
  /** From right to left, with a `right` and a width of the page: it stays here, whatever `left` is. */
  heldAt?: number;
  /** Above and below, with `box-sizing: content-box`. */
  padding?: number;
  /** The largest height that it has had since the test reset it. */
  tallest?: number;
}

/** Computed styles that happy-dom does not know, or that come from a style sheet. */
const computed = new Map<Element, Record<string, () => string>>();

function compute(element: Element, styles: Record<string, string | (() => string)>) {
  const own = computed.get(element) ?? {};
  for (const [name, value] of Object.entries(styles)) {
    own[name] = typeof value === "string" ? () => value : value;
  }
  computed.set(element, own);
}

const camelCase = (name: string) => name.replace(/-./g, (match) => match[1]!.toUpperCase());

let controller: AbortController;

function el(css = "", parent: Element = document.body): HTMLElement {
  const element = document.createElement("div");
  element.style.cssText = css;
  parent.append(element);
  return element;
}

/** happy-dom has no layout: this derives every size and rect from the styles, as a browser does. */
function panelWith(layout: PanelLayout): HTMLElement {
  const { overflow = "auto", parent = document.body, origin = { x: 0, y: 0 } } = layout;
  const panel = el(`position: absolute; overflow-x: ${overflow}; overflow-y: ${overflow}`, parent);
  const [marginTop, marginRight, marginBottom, marginLeft] = layout.margin ?? [0, 0, 0, 0];
  const marginRightOf = () => panel.style.marginRight || `${marginRight}px`;
  const px = (name: string) => parseFloat(panel.style.getPropertyValue(name));
  const width = () => {
    const { container = Infinity, minWidth = 0 } = layout;
    const taken = (px("left") || 0) + marginLeft + parseFloat(marginRightOf());
    const automatic = Math.max(minWidth, Math.min(layout.width, container - taken));
    return Math.min(automatic, px("max-width") || Infinity);
  };
  // An inline value wins over the one of the style sheet.
  const { padding = 0 } = layout;
  const maxHeight = () => {
    const inline = px("max-height");
    return Number.isNaN(inline) ? (layout.cssMaxHeight ?? Infinity) : (layout.transition ?? inline);
  };
  const height = () => Math.min(layout.height, maxHeight() + padding);
  let scrollTop = 0;
  /** What is scrolled out changes with the height, as soon as something reads the layout. */
  const layOut = () => {
    scrollTop = Math.max(0, Math.min(scrollTop, layout.height - height()));
    layout.tallest = Math.max(layout.tallest ?? 0, height());
    return height();
  };
  compute(panel, {
    marginTop: `${marginTop}px`,
    marginBottom: `${marginBottom}px`,
    marginLeft: `${marginLeft}px`,
    marginRight: marginRightOf,
    maxHeight: () => (maxHeight() === Infinity ? "none" : `${maxHeight()}px`),
    height: () => `${layOut() - padding}px`,
    right: () => {
      const taken = (px("left") || 0) + marginLeft + width() + parseFloat(marginRightOf());
      return `${(layout.container ?? Infinity) - taken}px`;
    },
    left: () => panel.style.left || (layout.staticPlace ? "auto" : "0px"),
    top: () => panel.style.top || (layout.staticPlace ? "auto" : "0px"),
    ...layout.own?.css,
  });
  Object.defineProperties(panel, {
    offsetParent: { configurable: true, value: "offsetParent" in layout ? null : parent },
    offsetWidth: { get: () => Math.round(width()) },
    offsetHeight: { configurable: true, get: layOut },
    clientHeight: { get: height },
    scrollHeight: { get: () => Math.max(layout.height, height()) },
    scrollTop: {
      get: () => (layOut(), scrollTop),
      set: (value: number) => (scrollTop = value),
    },
  });
  panel.scrollTo = ((options: ScrollToOptions) => {
    panel.scrollTop = options.top!;
  }) as typeof panel.scrollTo;
  const insetOf = (name: "left" | "top") =>
    panel.style[name] ? px(name) : (layout.staticPlace?.[name] ?? 0);
  const leftInParent = () => {
    const isHeld = layout.heldAt !== undefined && panel.style.right !== "auto";
    return marginLeft + (isHeld ? layout.heldAt! : insetOf("left"));
  };
  Object.defineProperty(panel, "offsetLeft", {
    configurable: true,
    get: () => Math.round(leftInParent()),
  });
  panel.getBoundingClientRect = () => {
    const { scale = 1, isMirrored } = layout;
    const own = layout.own ?? { scale: 1, x: 0, y: 0 };
    const left = own.x + leftInParent();
    return new DOMRect(
      origin.x + scale * (isMirrored ? -left - width() : left),
      origin.y + scale * (marginTop + own.y + insetOf("top")),
      width() * scale * own.scale,
      height() * scale * own.scale,
    );
  };
  return panel;
}

/** A scroll container with its padding box at (100, 50) of 400x300, inside a border of 1px. */
function scrollBox(scale = 1): HTMLElement {
  const box = el("position: relative; overflow-x: auto; overflow-y: auto");
  box.getBoundingClientRect = () => new DOMRect(100 - scale, 50 - scale, 402 * scale, 302 * scale);
  Object.defineProperties(box, {
    offsetWidth: { value: 402 },
    offsetHeight: { value: 302 },
    clientLeft: { value: 1 },
    clientTop: { value: 1 },
    clientWidth: { value: 400 },
    clientHeight: { value: 300 },
  });
  return box;
}

const inBox = () => ({ parent: scrollBox(), origin: { x: 100, y: 50 } });

const at = (left: number, top: number, width = 80, height = 20): PositionAnchor => ({
  getBoundingClientRect: () => new DOMRect(left, top, width, height),
});

/** Starts to place `panel`. */
function place(
  panel: HTMLElement,
  anchor: PositionAnchor | (() => PositionAnchor | null),
  options: Partial<PositionOptions> = {},
): Positioner {
  const positioner = new Positioner({
    panel: () => panel,
    anchor: typeof anchor === "function" ? anchor : () => anchor,
    ...options,
  });
  positioner.start(controller.signal);
  return positioner;
}

/** Where the panel is in the viewport, and what its attributes say. */
function placeOf(panel: HTMLElement) {
  const { left, top } = panel.getBoundingClientRect();
  return [left, top, panel.getAttribute("data-side"), panel.getAttribute("data-align")];
}

const nextFrame = () => vi.advanceTimersToNextFrame();
const settle = async () => {
  for (let i = 0; i < 6; i++) await Promise.resolve();
};

const size = { width: 200, height: 100 };
const beside: Partial<PositionOptions> = { side: () => "inline-end" };

describe("Positioner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    controller = new AbortController();
    vi.stubGlobal("innerWidth", WINDOW.width + 15);
    vi.stubGlobal("innerHeight", WINDOW.height + 15);
    const root = document.documentElement;
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(WINDOW.width);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(WINDOW.height);
    const getStyle = window.getComputedStyle.bind(window);
    vi.stubGlobal("getComputedStyle", (element: Element) => {
      const style = getStyle(element);
      const own = computed.get(element);
      if (!own) return style;
      return new Proxy(style, {
        get: (_, key) => {
          if (key === "getPropertyValue") {
            return (name: string) => own[camelCase(name)]?.() ?? style.getPropertyValue(name);
          }
          return own[key as string]?.() ?? Reflect.get(style, key, style);
        },
      });
    });
  });

  afterEach(() => {
    controller.abort();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    computed.clear();
    document.body.replaceChildren();
  });

  describe("with room", () => {
    it("places the panel below the anchor, from its start edge", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200));
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("leaves the gap", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200), { gap: 8 });
      expect(placeOf(panel)).toEqual([300, 228, "bottom", "start"]);
    });

    it("places it above, or from the end edge", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200), { side: () => "top", align: () => "end", gap: 8 });
      expect(placeOf(panel)).toEqual([180, 92, "top", "end"]);
    });

    it("places it at the side", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200), beside);
      expect(placeOf(panel)).toEqual([380, 200, "inline-end", "start"]);
    });

    it("places it at the side, from the bottom edge", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200), { ...beside, align: () => "end" });
      expect(placeOf(panel)).toEqual([380, 120, "inline-end", "end"]);
    });

    it("reads the options as methods of their object", () => {
      const panel = panelWith(size);
      const options = {
        edge: "end" as const,
        panel: () => panel,
        anchor: () => at(300, 200),
        side(): "top" {
          return this.edge === "end" ? "top" : (undefined as never);
        },
        align() {
          return this.edge;
        },
      };
      new Positioner(options).start(controller.signal);
      expect(placeOf(panel)).toEqual([180, 100, "top", "end"]);
    });

    it("places it at a point", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200, 0, 0), beside);
      expect(placeOf(panel)).toEqual([300, 200, "inline-end", "start"]);
    });
  });

  describe("with a margin of the page", () => {
    const margin: PanelLayout["margin"] = [1, 2, 3, 4];

    it.each<[string, PositionAnchor, Partial<PositionOptions>, (number | string)[]]>([
      ["below", at(300, 200), {}, [304, 229, "bottom", "start"]],
      ["above", at(300, 600), {}, [304, 489, "top", "start"]],
      ["at the end edge", at(300, 200), { align: () => "end" }, [178, 229, "bottom", "end"]],
      ["at the right", at(300, 200), beside, [392, 201, "inline-end", "start"]],
      ["at the left", at(800, 200), beside, [590, 201, "inline-start", "start"]],
      ["from the bottom", at(300, 650), beside, [392, 567, "inline-end", "end"]],
    ])("keeps that distance %s", (_, anchor, options, expected) => {
      const panel = panelWith({ ...size, margin });
      place(panel, anchor, { gap: 8, ...options });
      expect(placeOf(panel)).toEqual(expected);
      nextFrame();
      expect(placeOf(panel)).toEqual(expected);
    });

    it("counts it in what fits, and in the limit", () => {
      // It needs 100px and 1 of margin below.
      const fits = panelWith({ ...size, margin });
      place(fits, at(300, 579));
      expect(placeOf(fits)).toEqual([304, 600, "bottom", "start"]);
      const isShort = panelWith({ ...size, margin });
      place(isShort, at(300, 580));
      expect(placeOf(isShort)).toEqual([304, 477, "top", "start"]);
      const tall = panelWith({ width: 200, height: 900, margin });
      place(tall, at(300, 200));
      expect(tall.style.maxHeight).toBe("479px");
    });

    it("scales it with an ancestor", () => {
      const panel = panelWith({ ...size, margin: [10, 0, 0, 20], scale: 0.5 });
      place(panel, at(300, 200));
      expect(placeOf(panel)).toEqual([310, 225, "bottom", "start"]);
    });
  });

  describe("with an automatic width", () => {
    // In a container as wide as the anchor, as the one of a menu is.
    const narrow = (left: number): PanelLayout => ({
      width: 300,
      height: 100,
      container: 80,
      minWidth: 128,
      origin: { x: left, y: 0 },
    });
    const widthOf = (panel: HTMLElement) => panel.offsetWidth;

    it("keeps the one that its container gives it, and writes no margin", () => {
      const panel = panelWith(narrow(300));
      place(panel, at(300, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([300, 220, "bottom", "start", 128]);
      expect([panel.style.marginRight, panel.style.right]).toEqual(["", ""]);
    });

    it("keeps it at the other edge of a container as wide as the anchor", () => {
      const panel = panelWith(narrow(900));
      place(panel, at(900, 200));
      for (let frame = 0; frame < 3; frame++) {
        expect([...placeOf(panel), widthOf(panel)]).toEqual([852, 220, "bottom", "end", 128]);
        nextFrame();
      }
    });

    // The left edge of the anchor leaves it 100px, and its right edge all the rest.
    it.each([
      ["at its end", 1000, 300],
      ["before its end", 1010, 300],
      ["in a small one", 110, 300],
      ["at the end of a small one", 250, 250],
    ])("has the room up to the right edge of the anchor: %s", (_, container, width) => {
      const layout = { ...narrow(980 - Math.min(container, 980)), container };
      if (container === 110) layout.origin = { x: 890, y: 0 };
      const panel = panelWith(layout);
      place(panel, at(900, 200));
      for (let frame = 0; frame < 3; frame++) {
        const expected = [980 - width, 220, "bottom", "end", width];
        expect([...placeOf(panel), widthOf(panel)]).toEqual(expected);
        nextFrame();
      }
    });

    it("has no more than the room up to there", () => {
      const panel = panelWith({ ...narrow(0), width: 3000, container: 1000 });
      panel.style.direction = "rtl";
      place(panel, at(700, 200));
      for (let frame = 0; frame < 3; frame++) {
        expect([...placeOf(panel), widthOf(panel)]).toEqual([0, 220, "bottom", "start", 780]);
        nextFrame();
      }
    });

    it("leaves the margins of the page free", () => {
      const panel = panelWith({
        ...narrow(0),
        width: 3000,
        container: 1000,
        margin: [0, 30, 0, 10],
      });
      panel.style.direction = "rtl";
      place(panel, at(700, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([0, 220, "bottom", "start", 750]);
    });

    it("has the one of a container that starts out of the window only up to there", () => {
      const panel = panelWith({
        ...narrow(-500),
        width: 3000,
        container: 1480,
        overflow: "visible",
      });
      panel.style.direction = "rtl";
      place(panel, at(900, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([0, 220, "bottom", "start", 980]);
    });

    it("goes to the edge where its lines are not wrapped", () => {
      const panel = panelWith({ ...narrow(0), container: 1000 });
      place(panel, at(800, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([580, 220, "bottom", "end", 300]);
    });

    it("is not narrower than at the left edge", () => {
      const panel = panelWith({ ...narrow(0), width: 500, container: 1000 });
      panel.style.direction = "rtl";
      place(panel, at(400, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([400, 220, "bottom", "end", 500]);
    });

    it("does not alternate when it is too wide for both edges", () => {
      const panel = panelWith({ ...narrow(0), width: 3000, minWidth: 600, container: 2000 });
      panel.style.direction = "rtl";
      place(panel, at(400, 200));
      for (let frame = 0; frame < 4; frame++) {
        expect([...placeOf(panel), widthOf(panel)]).toEqual([0, 220, "bottom", "start", 1000]);
        nextFrame();
      }
    });

    it("counts the left margin of the page as a part of the container", () => {
      const panel = panelWith({ ...narrow(730), container: 250, margin: [0, 0, 0, 10] });
      place(panel, at(900, 200));
      expect([...placeOf(panel), widthOf(panel)]).toEqual([740, 220, "bottom", "end", 240]);
    });

    it("does not change beside the anchor", () => {
      const panel = panelWith({ ...narrow(300), container: 300 });
      place(panel, at(300, 200), { ...beside, align: () => "end" });
      expect([...placeOf(panel), widthOf(panel)]).toEqual([380, 120, "inline-end", "end", 220]);
    });

    it("has it in a scaled ancestor too", () => {
      const panel = panelWith({ ...narrow(900), minWidth: 250, scale: 0.5, container: 160 });
      place(panel, at(900, 200));
      expect(widthOf(panel)).toBe(300);
    });

    it("stays at the left edge, and as wide as there, without room for its lines at any", () => {
      const panel = panelWith({ ...narrow(0), width: 900, container: 900 });
      place(panel, at(300, 200));
      for (let frame = 0; frame < 3; frame++) {
        expect([...placeOf(panel), widthOf(panel)]).toEqual([300, 220, "bottom", "start", 600]);
        nextFrame();
      }
    });

    it("writes no margin while a transition moves the panel", () => {
      const panel = panelWith({ ...narrow(900), container: 250 });
      place(panel, at(900, 200));
      const { left, marginRight } = panel.style;
      const { x, y, width, height } = panel.getBoundingClientRect();
      // Halfway, and both of them a little rounded.
      panel.getBoundingClientRect = () => new DOMRect(x + 10, y, width, height);
      Object.defineProperty(panel, "offsetLeft", { value: panel.offsetLeft + 10 });
      compute(panel, {
        left: `${parseFloat(left) + 10}px`,
        marginRight: `${parseFloat(marginRight) - 10.05}px`,
      });
      const write = vi.spyOn(panel.style, "setProperty");
      nextFrame();
      expect(write).not.toHaveBeenCalled();
      expect([panel.style.left, panel.style.marginRight]).toEqual([left, marginRight]);
    });

    it("keeps it when it opens again", async () => {
      const panel = panelWith({ ...narrow(740), container: 240, margin: [0, 10, 0, 0] });
      const positioner = place(panel, at(900, 200));
      const before = [...placeOf(panel), widthOf(panel)];
      expect(before).toEqual([740, 220, "bottom", "end", 230]);
      controller.abort();
      await settle();
      expect(panel.style.marginRight).toBe("");
      controller = new AbortController();
      positioner.start(controller.signal);
      expect([...placeOf(panel), widthOf(panel)]).toEqual(before);
    });

    // Its container is the window, and not an element as wide as the anchor.
    it("is as wide as its content near the edge of the window, when it is fixed", () => {
      const panel = panelWith({ width: 600, height: 100, container: 1000 });
      compute(panel, { position: "fixed" });
      place(panel, at(900, 200));
      for (let frame = 0; frame < 3; frame++) {
        expect([...placeOf(panel), widthOf(panel)]).toEqual([380, 220, "bottom", "end", 600]);
        nextFrame();
      }
    });

    it("does not depend on where a point is", () => {
      const panel = panelWith(narrow(300));
      place(panel, at(340, 200, 0, 0), beside);
      expect([...placeOf(panel), widthOf(panel)]).toEqual([340, 200, "inline-end", "start", 300]);
    });

    it("is not wider than the window at a point, also if it cannot scroll", () => {
      const panel = panelWith({ ...narrow(300), width: 3000, overflow: "visible" });
      place(panel, at(340, 200, 0, 0), beside);
      expect([...placeOf(panel), widthOf(panel)]).toEqual([0, 200, "inline-end", "start", 1000]);
    });
  });

  describe("from right to left", () => {
    const rtl = (layout: PanelLayout) => {
      const panel = panelWith(layout);
      panel.style.direction = "rtl";
      return panel;
    };

    it("starts at the right edge, and ends at the left one", () => {
      const panel = rtl(size);
      let align: "start" | "end" = "start";
      const positioner = place(panel, at(300, 200), { align: () => align });
      expect(placeOf(panel)).toEqual([180, 220, "bottom", "start"]);
      align = "end";
      positioner.update();
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "end"]);
    });

    it("has the inline end at the left", () => {
      const panel = rtl(size);
      place(panel, at(300, 200), beside);
      expect(placeOf(panel)).toEqual([100, 200, "inline-end", "start"]);
    });

    it("flips to the right", () => {
      const panel = rtl(size);
      place(panel, at(100, 200), beside);
      expect(placeOf(panel)).toEqual([180, 200, "inline-start", "start"]);
    });
  });

  // The browser ignores `left` then, and still says that it is the one that was written.
  describe("from right to left, with a `right` and a width of the page", () => {
    it("places the panel, and stops", () => {
      const panel = panelWith({ ...size, heldAt: 20 });
      compute(panel, { direction: "rtl" });
      place(panel, at(300, 200));
      expect(placeOf(panel)).toEqual([180, 220, "bottom", "start"]);
      for (let frame = 0; frame < 5; frame++) nextFrame();
      expect(panel.style.left).toBe("180px");
    });

    it("does it also when a transition has not moved it yet", () => {
      const panel = panelWith({ ...size, heldAt: 20 });
      compute(panel, { direction: "rtl", left: "0px" });
      place(panel, at(300, 200));
      expect(panel.style.right).toBe("auto");
    });

    it("gives the page its `right` back", async () => {
      const panel = panelWith({ ...size, heldAt: 20 });
      compute(panel, { direction: "rtl" });
      panel.style.right = "0px";
      place(panel, at(300, 200));
      expect(panel.style.right).toBe("auto");
      controller.abort();
      await settle();
      expect(panel.style.right).toBe("0px");
    });

    it("leaves `right` alone when `left` does what it says", () => {
      const panel = panelWith({ ...size, margin: [0, 0, 0, 12] });
      compute(panel, { direction: "rtl" });
      panel.style.right = "0px";
      place(panel, at(300, 200));
      expect(panel.style.right).toBe("0px");
    });
  });

  describe("without room", () => {
    it.each([
      // It needs 108px: its height and the gap.
      ["bottom", "exactly fits below", 572],
      ["top", "is 1px short below", 573],
    ] as const)("is at the %s when it %s", (side, _, top) => {
      const panel = panelWith(size);
      place(panel, at(300, top), { gap: 8 });
      const expected = side === "top" ? top - 108 : top + 28;
      expect(placeOf(panel)).toEqual([300, expected, side, "start"]);
    });

    it("goes below when it asks for the top", () => {
      const panel = panelWith(size);
      place(panel, at(300, 50), { side: () => "top" });
      expect(placeOf(panel)).toEqual([300, 70, "bottom", "start"]);
    });

    it("goes to the other side, and says so", () => {
      const panel = panelWith(size);
      place(panel, at(900, 200), beside);
      expect(placeOf(panel)).toEqual([700, 200, "inline-start", "start"]);
    });

    it("goes to the other edge, and says so", () => {
      const panel = panelWith(size);
      place(panel, at(900, 200));
      expect(placeOf(panel)).toEqual([780, 220, "bottom", "end"]);
      const atSide = panelWith(size);
      place(atSide, at(300, 650), beside);
      expect(placeOf(atSide)).toEqual([380, 570, "inline-end", "end"]);
    });

    it("puts another corner at a point", () => {
      const panel = panelWith(size);
      place(panel, at(950, 650, 0, 0), beside);
      expect(placeOf(panel)).toEqual([750, 550, "inline-start", "end"]);
    });

    it("moves into the window when no edge fits, and leaves the gap", () => {
      const panel = panelWith({ width: 800, height: 100 });
      place(panel, at(500, 200), { gap: 8 });
      expect(placeOf(panel)).toEqual([192, 228, "bottom", "start"]);
    });

    it("leaves no more gap than there is", () => {
      const panel = panelWith({ width: 994, height: 100 });
      place(panel, at(500, 200), { gap: 8 });
      expect(placeOf(panel)[0]).toBe(3);
    });
  });

  describe("with `goesByWindow`", () => {
    const keeps = { goesByWindow: true, gap: 8 } satisfies Partial<PositionOptions>;
    const end = { ...keeps, align: () => "end" } satisfies Partial<PositionOptions>;

    it.each<[string, PositionAnchor, Partial<PositionOptions>, number, string]>([
      ["lines up with it where there is room", at(300, 200), keeps, 300, "start"],
      ["moves, and does not line up with the other one", at(900, 200), keeps, 792, "start"],
      ["moves from the end edge too", at(20, 200), end, 8, "end"],
      ["leaves the gap to the window also where it fits with less", at(3, 200), keeps, 8, "start"],
      ["leaves it at the other side", at(717, 200), keeps, 717, "start"],
      ["does not go out of view to the side with its anchor", at(-500, 200), keeps, 8, "start"],
    ])("%s", (_, anchor, options, left, align) => {
      const panel = panelWith(size);
      place(panel, anchor, options);
      expect(placeOf(panel)).toEqual([left, 228, "bottom", align]);
      nextFrame();
      expect(placeOf(panel)).toEqual([left, 228, "bottom", align]);
    });

    it("leaves no more gap than there is", () => {
      const panel = panelWith({ width: 994, height: 100 });
      place(panel, at(500, 200), keeps);
      expect(placeOf(panel)[0]).toBe(3);
    });

    it("leaves no gap to a container, where its anchor can be at the edge", () => {
      const panel = panelWith({ ...size, ...inBox() });
      place(panel, at(101, 100), keeps);
      expect(placeOf(panel)).toEqual([101, 128, "bottom", "start"]);
    });

    it("starts at the right edge from right to left, and moves", () => {
      const panel = panelWith(size);
      panel.style.direction = "rtl";
      let left = 300;
      const positioner = place(panel, () => at(left, 200), keeps);
      expect(placeOf(panel)).toEqual([180, 228, "bottom", "start"]);
      left = 20;
      positioner.update();
      expect(placeOf(panel)).toEqual([8, 228, "bottom", "start"]);
    });

    it("still goes to the other side", () => {
      const panel = panelWith(size);
      place(panel, at(900, 600), keeps);
      expect(placeOf(panel)).toEqual([792, 492, "top", "start"]);
    });

    // The container goes from 50 to 350, and the window to 400.
    it.each([
      ["below if the window has room there", 60, 310, 88, "bottom"],
      ["above if it has room only there", 330, 310, 12, "top"],
      ["below if it has room on no side", 330, 390, 358, "bottom"],
    ] as const)("is %s when it is taller than its container", (_, top, height, expected, side) => {
      vi.stubGlobal("innerHeight", 400);
      const panel = panelWith({ width: 200, height, overflow: "visible", ...inBox() });
      place(panel, at(200, top), keeps);
      expect(placeOf(panel).slice(1, 3)).toEqual([expected, side]);
    });

    it("does not leave its side when the window has room on both", () => {
      const panel = panelWith({ width: 200, height: 310, overflow: "visible", ...inBox() });
      place(panel, at(200, 330), keeps);
      expect(placeOf(panel).slice(1, 3)).toEqual([358, "bottom"]);
    });

    it("shows a part of it when its anchor is below the window", () => {
      const panel = panelWith({ width: 200, height: 600, overflow: "visible" });
      place(panel, at(300, 720), keeps);
      expect(placeOf(panel)).toEqual([300, 112, "top", "start"]);
    });
  });

  describe("with `neverCovers`", () => {
    const card = {
      goesByWindow: true,
      neverCovers: true,
      gap: 8,
    } satisfies Partial<PositionOptions>;
    const tall: PanelLayout = { width: 200, height: 450, overflow: "visible" };

    it.each([
      ["below", 300, 328],
      ["below, also with more room above", 400, 428],
    ])("stays %s, with its end out of view", (_, top, expected) => {
      const panel = panelWith(tall);
      place(panel, at(300, top), card);
      expect(placeOf(panel)).toEqual([300, expected, "bottom", "start"]);
    });

    it("still opens above where it fits, and moves along the window", () => {
      const panel = panelWith(tall);
      place(panel, at(900, 500), card);
      expect(placeOf(panel)).toEqual([792, 42, "top", "start"]);
    });

    it("goes back below when it does not fit above any more", () => {
      const panel = panelWith(tall);
      let top = 500;
      const positioner = place(panel, () => at(300, top), card);
      top = 400;
      positioner.update();
      expect(placeOf(panel)).toEqual([300, 428, "bottom", "start"]);
    });

    it("does it beside the anchor too", () => {
      const panel = panelWith({ width: 600, height: 100, overflow: "visible" });
      place(panel, at(500, 200), { ...beside, neverCovers: true });
      expect(placeOf(panel)).toEqual([580, 200, "inline-end", "start"]);
    });
  });

  describe("without room on either side", () => {
    const tall = { width: 200, height: 900 };

    it("limits the height to the larger side, and does not cover the anchor", () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200), { gap: 8 });
      expect(panel.style.maxHeight).toBe("472px");
      expect(placeOf(panel)).toEqual([300, 228, "bottom", "start"]);

      const above = panelWith(tall);
      place(above, at(300, 500), { gap: 8 });
      expect(above.style.maxHeight).toBe("492px");
      expect(placeOf(above)).toEqual([300, 0, "top", "start"]);
    });

    it("does not limit one that cannot scroll, which only stays in the window", () => {
      const panel = panelWith({ width: 200, height: 600, overflow: "visible" });
      place(panel, at(300, 300), { gap: 8 });
      expect(panel.style.maxHeight).toBe("");
      expect(panel.style.maxWidth).toBe("");
      expect(placeOf(panel)).toEqual([300, 100, "bottom", "start"]);
    });

    // The user scrolls the page to see the rest. The same place in the window would never show it.
    it("leaves one that is taller than the window next to its anchor", () => {
      const panel = panelWith({ width: 200, height: 701, overflow: "visible" });
      let top = 500;
      const positioner = place(panel, () => at(300, top), { gap: 8 });
      expect(placeOf(panel)).toEqual([300, 528, "bottom", "start"]);
      top = 100;
      positioner.update();
      expect(placeOf(panel)).toEqual([300, 128, "bottom", "start"]);

      const submenu = panelWith({ width: 200, height: 701, overflow: "visible" });
      place(submenu, at(900, 500), beside);
      expect(placeOf(submenu)).toEqual([700, 500, "inline-start", "start"]);
      const wide = panelWith({ width: 700, height: 701, overflow: "visible" });
      place(wide, at(400, 500), beside);
      expect(placeOf(wide)).toEqual([300, 500, "inline-end", "start"]);
    });

    it("shows the start of one at a point that is taller than the window", () => {
      const panel = panelWith({ width: 200, height: 701, overflow: "visible" });
      place(panel, at(300, 500, 0, 0), beside);
      expect(placeOf(panel).slice(0, 2)).toEqual([300, 0]);
    });

    it("keeps one of the height of the window in it", () => {
      const panel = panelWith({ width: 200, height: 700, overflow: "visible" });
      place(panel, at(300, 500));
      expect(placeOf(panel)[1]).toBe(0);
    });

    it("moves one at a point away from it, and limits it to the window", () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200, 0, 0), beside);
      expect(panel.style.maxHeight).toBe("700px");
      expect(placeOf(panel)).toEqual([300, 0, "inline-end", "start"]);
    });

    it("limits the width to the window", () => {
      const panel = panelWith({ width: 1200, height: 100 });
      place(panel, at(300, 200), { gap: 8 });
      expect(panel.style.maxWidth).toBe("1000px");
      expect(placeOf(panel).slice(0, 2)).toEqual([0, 228]);
    });

    it("covers an anchor that leaves no room at all", () => {
      const panel = panelWith(tall);
      place(panel, at(300, -10, 80, 800));
      expect(panel.style.maxHeight).toBe("700px");
      expect(placeOf(panel)[1]).toBe(0);
    });

    it("leaves the padding and the border out of the limit of a content-box panel", () => {
      const panel = panelWith({ ...tall, padding: 20 });
      place(panel, at(300, 200));
      expect(panel.style.maxHeight).toBe("460px");
      nextFrame();
      expect(panel.style.maxHeight).toBe("460px");
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("writes no negative limit, which would be ignored", () => {
      const panel = panelWith({ ...tall, padding: 600 });
      place(panel, at(300, 200));
      expect(panel.style.maxHeight).toBe("0px");
    });

    describe("while something changes", () => {
      it("follows the room", () => {
        const panel = panelWith(tall);
        let top = 200;
        place(panel, () => at(300, top));
        expect(panel.style.maxHeight).toBe("480px");
        top = 100;
        nextFrame();
        expect(panel.style.maxHeight).toBe("580px");
        top = 250;
        nextFrame();
        expect(panel.style.maxHeight).toBe("430px");
      });

      it("has no limit once it fits", () => {
        const layout = { ...tall };
        const panel = panelWith(layout);
        place(panel, at(300, 200));
        layout.height = 300;
        nextFrame();
        expect(panel.style.maxHeight).toBe("");
        expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
      });

      it("does not go over the limit of the style sheet", () => {
        const panel = panelWith({ ...tall, cssMaxHeight: 320 });
        let top = 320;
        place(panel, () => at(300, top, 80, 100));
        // 280px below and 320px above.
        expect(panel.style.maxHeight).toBe("");
        expect(placeOf(panel)).toEqual([300, 0, "top", "start"]);
        top = 300;
        nextFrame();
        expect(panel.style.maxHeight).toBe("300px");
        top = 100;
        nextFrame();
        expect(panel.style.maxHeight).toBe("");
        expect(panel.offsetHeight).toBe(320);
      });

      // That would stop a smooth scroll, and move what is scrolled, also in an element inside.
      it.each([
        ["the anchor moves", 1, 0],
        ["the content grows", 0, 100],
      ])("never gets taller than the room when %s", (_, moves, grows) => {
        const layout: PanelLayout = { ...tall };
        const panel = panelWith(layout);
        let top = 200;
        place(panel, () => at(300, top));
        layout.tallest = 0;
        top += moves;
        layout.height += grows;
        nextFrame();
        expect(panel.style.maxHeight).toBe(`${480 - moves}px`);
        expect(layout.tallest).toBeLessThanOrEqual(480);
      });

      it("changes its side when a point goes near the other edge", () => {
        const panel = panelWith(tall);
        let left = 100;
        place(panel, () => at(left, 200, 0, 0), beside);
        expect(placeOf(panel)).toEqual([100, 0, "inline-end", "start"]);
        left = 900;
        nextFrame();
        expect(placeOf(panel)).toEqual([700, 0, "inline-start", "start"]);
      });

      it("keeps what the user scrolled to", () => {
        const panel = panelWith(tall);
        let top = 200;
        place(panel, () => at(300, top));
        panel.scrollTop = 400;
        top = 210;
        nextFrame();
        expect(panel.scrollTop).toBe(400);
      });

      // In a scaled ancestor, what should be 480 is 479.9999 in one frame and 480.0001 in the next.
      it.each(["max-height", "max-width"])("keeps the %s while only rounding changes", (name) => {
        let noise = 0.0001;
        const box = el("position: relative; overflow-x: auto; overflow-y: auto");
        // It starts out of the window: what is seen of it is 400x500.
        box.getBoundingClientRect = () => new DOMRect(noise - 50, noise - 50, 450, 550);
        Object.defineProperties(box, {
          offsetWidth: { value: 450 },
          offsetHeight: { value: 550 },
          clientWidth: { value: 450 },
          clientHeight: { value: 550 },
        });
        const panel = panelWith({ width: 1200, height: 900, parent: box });
        place(panel, () => at(0, 0, 80, 20));
        const limits = new Set<string>();
        for (let frame = 0; frame < 4; frame++) {
          noise = -noise;
          nextFrame();
          limits.add(panel.style.getPropertyValue(name));
        }
        expect([...limits]).toHaveLength(1);
      });

      it("keeps the limit when a transition starts from a larger one", () => {
        const panel = panelWith({ width: 200, height: 300, cssMaxHeight: 320 });
        // What the browser says in the frame where the limit is written.
        compute(panel, { maxHeight: "320px", height: "300px" });
        place(panel, at(300, 250, 80, 180));
        expect(panel.style.maxHeight).toBe("270px");
      });

      // `offsetHeight` is rounded, and the computed height is not.
      it("writes one limit while a transition takes the panel to it", () => {
        let current = 320;
        const panel = panelWith({ width: 200, height: 328 });
        const layout = vi.spyOn(panel, "offsetHeight", "get");
        layout.mockImplementation(() => Math.round(current + 8));
        const rect = panel.getBoundingClientRect();
        panel.getBoundingClientRect = () => new DOMRect(rect.x, rect.y, 200, current + 8);
        compute(panel, { height: () => `${current}px`, maxHeight: () => `${current}px` });
        const positioner = place(panel, at(300, 317, 80, 283));
        const limits = new Set([panel.style.maxHeight]);
        for (current of [319.783, 319.171, 318.96, 318.385, 317.87]) {
          positioner.update();
          limits.add(panel.style.maxHeight);
        }
        expect([...limits]).toEqual(["309px"]);
      });

      // Without a limit for one frame, it would show all of it, and lose what is scrolled.
      it("keeps the limit while a transition takes the panel to a larger one", () => {
        const layout: PanelLayout = { ...tall };
        const panel = panelWith(layout);
        let top = 300;
        const positioner = place(panel, () => at(300, top));
        expect(panel.style.maxHeight).toBe("380px");
        panel.scrollTop = 200;
        layout.transition = 380;
        layout.tallest = 0;
        top = 200;
        for (layout.transition of [380, 400, 440, 479]) {
          positioner.update();
          expect(panel.style.maxHeight).toBe("480px");
        }
        expect(layout.tallest).toBe(479);
        expect(panel.scrollTop).toBe(200);
      });

      it("limits a `max-height` in percent, and does not go over it", () => {
        const panel = panelWith(tall);
        compute(panel, { maxHeight: () => panel.style.maxHeight || "50%" });
        place(panel, at(300, 200));
        expect(panel.style.maxHeight).toBe("min(50%, 480px)");
      });

      it("writes the limit once while nothing changes", () => {
        const panel = panelWith(tall);
        place(panel, at(300, 200));
        // A transition of `max-height` would start again each time.
        const set = vi.spyOn(panel.style, "setProperty");
        nextFrame();
        nextFrame();
        expect(set.mock.calls.filter(([name]) => name === "max-height")).toEqual([]);
      });
    });
  });

  describe("in a container that scrolls", () => {
    it("stays in the part of it that is seen", () => {
      const panel = panelWith({ ...size, ...inBox() });
      place(panel, at(200, 300));
      expect(placeOf(panel)).toEqual([200, 200, "top", "start"]);
      const atEdge = panelWith({ ...size, ...inBox() });
      place(atEdge, at(400, 100));
      expect(placeOf(atEdge)).toEqual([280, 120, "bottom", "end"]);
    });

    it("limits the height to the larger side of the container", () => {
      const panel = panelWith({ width: 200, height: 800, ...inBox() });
      place(panel, at(200, 150));
      expect(panel.style.maxHeight).toBe("180px");
      expect(placeOf(panel)).toEqual([200, 170, "bottom", "start"]);
    });

    it("writes no limit when no part of the container is seen", () => {
      const layout = inBox();
      layout.parent.getBoundingClientRect = () => new DOMRect(99, 2000, 402, 302);
      const panel = panelWith({ width: 200, height: 800, ...layout });
      place(panel, at(200, 150));
      expect(panel.style.maxHeight).toBe("");
    });

    it.each<Record<string, string>>([
      { clipPath: "inset(0px)" },
      { transform: "matrix(0, 1, -1, 0, 0, 0)" },
    ])("stays in it too when an ancestor has %o", (effect) => {
      const layout = inBox();
      compute(document.body, effect);
      const panel = panelWith({ ...size, ...layout });
      place(panel, at(200, 300));
      expect(panel.getAttribute("data-side")).toBe("top");
    });

    it("knows the size of one that is scaled", () => {
      // What is seen of it goes from 50 to 200.
      const panel = panelWith({
        ...size,
        parent: scrollBox(0.5),
        origin: { x: 100, y: 50 },
        scale: 0.5,
      });
      place(panel, at(110, 140));
      expect(placeOf(panel)).toEqual([110, 90, "top", "start"]);
      // Its border is scaled too: what is seen of it starts at 50.
      const tall = panelWith({
        width: 200,
        height: 2000,
        parent: scrollBox(0.5),
        origin: { x: 100, y: 50 },
        scale: 0.5,
      });
      place(tall, at(110, 100, 0, 0), beside);
      expect(placeOf(tall)).toEqual([110, 50, "inline-end", "start"]);
      // And from 100 to 300.
      const scene = { parent: scrollBox(0.5), origin: { x: 100, y: 50 }, scale: 0.5 };
      const wide = panelWith({ width: 1000, height: 100, ...scene });
      place(wide, at(150, 60));
      expect(wide.style.maxWidth).toBe("400px");
      expect(placeOf(wide)).toEqual([100, 80, "bottom", "start"]);
    });

    it("does not count the overflow of the body, which is the one of the window", () => {
      const root = document.documentElement;
      compute(root, { overflowX: "visible" });
      compute(document.body, { overflowX: "hidden", overflowY: "hidden" });
      vi.spyOn(document.body, "clientHeight", "get").mockReturnValue(60);
      vi.spyOn(document.body, "clientWidth", "get").mockReturnValue(1000);
      const panel = panelWith({ ...size, parent: document.body });
      Object.defineProperty(panel, "offsetParent", { value: document.body });
      place(panel, at(200, 300));
      expect(placeOf(panel)).toEqual([200, 320, "bottom", "start"]);
    });

    it("does not count it for a fixed panel, which it does not clip", () => {
      const panel = panelWith({ ...size, parent: scrollBox(), offsetParent: null });
      panel.style.position = "fixed";
      place(panel, at(200, 300));
      expect(placeOf(panel)).toEqual([200, 320, "bottom", "start"]);
    });
  });

  describe("while it is open", () => {
    it("follows the anchor", () => {
      const panel = panelWith(size);
      let anchor = at(300, 200);
      place(panel, () => anchor);
      anchor = at(310, 240);
      nextFrame();
      expect(placeOf(panel)).toEqual([310, 260, "bottom", "start"]);
    });

    it("keeps its side while it fits there, and chooses again the next time", () => {
      const layout = { ...size };
      const panel = panelWith(layout);
      const positioner = place(panel, at(300, 620));
      expect(placeOf(panel)).toEqual([300, 520, "top", "start"]);
      // It gets shorter, as a list while the user types, and would fit below too.
      layout.height = 40;
      nextFrame();
      expect(placeOf(panel)).toEqual([300, 580, "top", "start"]);

      controller.abort();
      controller = new AbortController();
      positioner.start(controller.signal);
      expect(placeOf(panel)).toEqual([300, 640, "bottom", "start"]);
    });

    it("keeps its edge while it fits there", () => {
      const layout = { ...size };
      const panel = panelWith(layout);
      place(panel, at(900, 200));
      layout.width = 90;
      nextFrame();
      expect(placeOf(panel)).toEqual([890, 220, "bottom", "end"]);
    });

    it("goes out of view with its anchor", () => {
      const panel = panelWith(size);
      let [left, top] = [300, 200];
      const positioner = place(panel, () => at(left, top));
      top = -500;
      positioner.update();
      expect(placeOf(panel)).toEqual([300, -480, "bottom", "start"]);
      top = 1500;
      positioner.update();
      expect(placeOf(panel)).toEqual([300, 1400, "top", "start"]);
      [left, top] = [1500, 200];
      positioner.update();
      expect(placeOf(panel).slice(0, 2)).toEqual([1500, 220]);
    });

    it("leaves one that the page has in the flow as it is", () => {
      const panel = panelWith({ ...size, height: 900 });
      compute(panel, { position: "static" });
      const positioner = place(panel, at(300, 200));
      expect(panel.style.cssText).not.toMatch(/left|top|margin|max/);
      expect(panel.hasAttribute("data-side")).toBe(false);
      expect(positioner.scrollTo(el())).toBe(false);
    });

    it("leaves one that is not rendered where it is", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200));
      panel.getClientRects = () => [] as unknown as DOMRectList;
      panel.getBoundingClientRect = () => new DOMRect();
      nextFrame();
      nextFrame();
      expect([panel.style.left, panel.style.top]).toEqual(["300px", "220px"]);
    });

    it("leaves its side when it does not fit there any more", () => {
      const panel = panelWith(size);
      let top = 620;
      place(panel, () => at(300, top));
      top = 50;
      nextFrame();
      expect(placeOf(panel)).toEqual([300, 70, "bottom", "start"]);
    });

    it("takes another side and edge when they are asked for", () => {
      const panel = panelWith(size);
      let side: "bottom" | "top" = "bottom";
      let align: "start" | "end" = "start";
      place(panel, at(300, 200), { side: () => side, align: () => align });
      side = "top";
      align = "end";
      nextFrame();
      expect(placeOf(panel)).toEqual([180, 100, "top", "end"]);
    });

    it("places another panel, and gives the first one its styles back", async () => {
      const [first, second] = [panelWith(size), panelWith(size)];
      let panel: HTMLElement | null = first;
      place(first, at(300, 200, 0, 0), { panel: () => panel });
      expect(first.style.marginRight).toBe("-99999px");
      panel = second;
      nextFrame();
      await settle();
      expect(first.style.marginRight).toBe("");
      expect(placeOf(second)).toEqual([300, 200, "bottom", "start"]);
      panel = null;
      expect(nextFrame).not.toThrow();
    });

    it("leaves it where it is without an anchor, or with one that is not rendered", () => {
      const panel = panelWith(size);
      let anchor: PositionAnchor | null = at(300, 200);
      place(panel, () => anchor);
      anchor = { ...at(0, 0, 0, 0), getClientRects: () => [] };
      nextFrame();
      anchor = null;
      nextFrame();
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });
  });

  describe("coordinates", () => {
    it("corrects a containing block that is not the window", () => {
      const panel = panelWith({ ...size, origin: { x: 240, y: 140 } });
      place(panel, at(300, 200));
      expect([panel.style.left, panel.style.top]).toEqual(["60px", "80px"]);
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("corrects the scale of an ancestor, also in the limits", () => {
      const origin = { x: 240, y: 140 };
      const panel = panelWith({ width: 200, height: 1600, origin, scale: 0.5 });
      place(panel, at(300, 200));
      expect(panel.style.maxHeight).toBe("960px");
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("moves it the other way in an ancestor that mirrors it", () => {
      const parent = el();
      compute(parent, { transform: "matrix(-1, 0, 0, 1, 0, 0)" });
      const origin = { x: 400, y: 100 };
      const panel = panelWith({ ...size, parent, origin, isMirrored: true });
      const positioner = place(panel, at(300, 200));
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
      positioner.update();
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("does not limit the width of a panel that cannot scroll", () => {
      const panel = panelWith({ width: 3000, height: 100, overflow: "visible" });
      place(panel, at(300, 200));
      expect(panel.style.maxWidth).toBe("");
    });

    it("limits the width in the pixels of the panel", () => {
      const panel = panelWith({ width: 3000, height: 100, scale: 0.5 });
      place(panel, at(300, 200));
      expect(panel.style.maxWidth).toBe("2000px");
    });

    it("places a panel without coordinates of its own", () => {
      const panel = panelWith({ ...size, staticPlace: { left: 30, top: 50 } });
      place(panel, at(300, 200));
      expect(placeOf(panel)).toEqual([300, 220, "bottom", "start"]);
    });

    it("places it where it is going to be after an entry animation", () => {
      const css = { translate: "0px -8px", scale: "0.5", transformOrigin: "100px 50px" };
      const own = { css, scale: 0.5, x: 50, y: 25 - 8 };
      const panel = panelWith({ ...size, own });
      // It has room for the 100px that it is going to have, and not for more.
      place(panel, at(300, 580));
      expect([panel.style.left, panel.style.top]).toEqual(["300px", "600px"]);
      expect(panel.getAttribute("data-side")).toBe("bottom");
      const isShort = panelWith({ ...size, own });
      place(isShort, at(300, 581));
      expect(isShort.getAttribute("data-side")).toBe("top");
    });

    it("knows the scale of an ancestor while its own one is 0", () => {
      const parent = el();
      compute(parent, { transform: "matrix(0.5, 0, 0, 0.5, 0, 0)" });
      const own = { css: { scale: "0", transformOrigin: "100px 50px" }, scale: 0, x: 100, y: 50 };
      const panel = panelWith({ ...size, parent, scale: 0.5, own });
      // It has room for the 50px that it is going to have, and not for 100.
      place(panel, at(300, 600));
      expect([panel.style.left, panel.style.top]).toEqual(["600px", "1240px"]);
      expect(panel.getAttribute("data-side")).toBe("bottom");
    });

    it("takes an anchor of its width up to the edge of the window for room", () => {
      const panel = panelWith({ width: 333.6, height: 100 });
      place(panel, at(1000 - 333.6, 200, 333.6));
      expect(placeOf(panel).slice(2)).toEqual(["bottom", "start"]);
      // The layout can also put the end of the panel a little out of the window.
      const isOut = panelWith({ width: 333.6, height: 100 });
      place(isOut, at(1000.3 - 333.6, 200, 100));
      expect(placeOf(isOut).slice(2)).toEqual(["bottom", "start"]);
    });

    it("lines up the end of a panel whose width is not an integer", () => {
      const panel = panelWith({ width: 100.4, height: 100 });
      place(panel, at(300, 200, 200), { align: () => "end" });
      expect(parseFloat(panel.style.left)).toBeCloseTo(500 - 100.4, 5);
    });

    it("does not write a difference that comes from rounding", () => {
      const panel = panelWith(size);
      let left = 300;
      place(panel, () => at(left, 200));
      left = 300.05;
      nextFrame();
      expect(panel.style.left).toBe("300px");
    });
  });

  describe("the inline styles of the page", () => {
    const tall = { width: 200, height: 900 };
    const NAMES = ["max-height", "max-width", "margin-right", "right"];
    const stylesOf = ({ style }: HTMLElement) => NAMES.map((name) => style.getPropertyValue(name));
    const end = () => {
      controller.abort();
      return settle();
    };

    it("come back when it ends", async () => {
      const panel = panelWith(tall);
      panel.style.maxHeight = "800px";
      panel.style.marginRight = "3px";
      const before = stylesOf(panel);
      place(panel, at(300, 200, 0, 0));
      expect(stylesOf(panel)).toEqual(["500px", "", "-99999px", "auto"]);
      await end();
      expect(stylesOf(panel)).toEqual(before);
    });

    it("come back with their priority", async () => {
      const panel = panelWith(tall);
      panel.style.setProperty("max-height", "800px", "important");
      place(panel, at(300, 200));
      expect(panel.style.maxHeight).toBe("480px");
      await end();
      expect(panel.style.getPropertyValue("max-height")).toBe("800px");
      expect(panel.style.getPropertyPriority("max-height")).toBe("important");
    });

    it("stay when the page wrote them while it was open", async () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200));
      panel.style.maxHeight = "90px";
      await end();
      expect(panel.style.maxHeight).toBe("90px");
    });

    it("do not win while it is open", async () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200));
      panel.style.maxHeight = "600px";
      nextFrame();
      expect(panel.style.maxHeight).toBe("480px");
      await end();
      expect(panel.style.maxHeight).toBe("600px");
    });

    it("come back once it has faded out", async () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200));
      let finish!: () => void;
      const finished = new Promise<void>((resolve) => (finish = resolve));
      // What closes the panel starts the transition after the signal ends.
      controller.abort();
      panel.getAnimations = () => [{ finished } as unknown as Animation];
      await settle();
      expect(panel.style.maxHeight).toBe("480px");
      finish();
      await settle();
      expect(stylesOf(panel)).toEqual(["", "", "", ""]);
    });

    it("do not decide the side when it opens again while it fades out", () => {
      // There is more room above, and it fits below.
      const panel = panelWith({ width: 1200, height: 100 });
      const positioner = place(panel, at(300, 400));
      expect(panel.style.maxWidth).toBe("1000px");
      expect(placeOf(panel)).toEqual([0, 420, "bottom", "start"]);
      controller.abort();
      controller = new AbortController();
      positioner.start(controller.signal);
      expect(placeOf(panel)).toEqual([0, 420, "bottom", "start"]);
    });

    it("come back after the last of two that placed the same panel", async () => {
      const panel = panelWith(tall);
      place(panel, at(300, 200));
      controller.abort();
      controller = new AbortController();
      place(panel, at(300, 200));
      await settle();
      expect(panel.style.maxHeight).toBe("480px");
      await end();
      expect(stylesOf(panel)).toEqual(["", "", "", ""]);
    });
  });

  describe("the end", () => {
    it("asks for no more frames", () => {
      const panel = panelWith(size);
      place(panel, at(300, 200));
      nextFrame();
      expect(vi.getTimerCount()).toBe(1);
      controller.abort();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("asks for no more frames when the anchor is what ends it", () => {
      const panel = panelWith(size);
      let frames = 0;
      place(panel, () => {
        if (frames++ === 1) controller.abort();
        return at(300, 200);
      });
      nextFrame();
      expect(vi.getTimerCount()).toBe(0);
      expect(frames).toBe(2);
    });

    it("places nothing before the start, after the end or with an ended signal", () => {
      const panel = panelWith(size);
      const positioner = new Positioner({ panel: () => panel, anchor: () => at(300, 200) });
      positioner.update();
      positioner.start(AbortSignal.abort());
      expect(vi.getTimerCount()).toBe(0);
      expect(panel.style.left).toBe("");
      positioner.start(controller.signal);
      controller.abort();
      panel.style.left = "7px";
      positioner.update();
      expect(panel.style.left).toBe("7px");
    });

    it("of an earlier start does not end a later one", () => {
      const panel = panelWith(size);
      let left = 300;
      const positioner = place(panel, () => at(left, 200));
      const earlier = controller;
      controller = new AbortController();
      positioner.start(controller.signal);
      expect(vi.getTimerCount()).toBe(1);
      earlier.abort();
      left = 320;
      nextFrame();
      expect(placeOf(panel)[0]).toBe(320);
    });
  });

  describe("scrollTo()", () => {
    /** Items of 50px in a panel for 480px, from 220 to 700. */
    function openList(count = 20, layout: Partial<PanelLayout> = {}) {
      const panel = panelWith({ width: 200, height: count * 50, ...layout });
      const items = Array.from({ length: count }, (_, i) => {
        const item = el("", panel);
        item.getBoundingClientRect = () => {
          const { left, top, width } = panel.getBoundingClientRect();
          return new DOMRect(left, top + i * 50 - panel.scrollTop, width, 50);
        };
        return item;
      });
      return { panel, items, positioner: place(panel, at(300, 200)) };
    }

    it("scrolls the panel as far as it needs", () => {
      const { panel, items, positioner } = openList();
      expect(positioner.scrollTo(items[2])).toBe(true);
      expect(panel.scrollTop).toBe(0);
      expect(positioner.scrollTo(items[19])).toBe(true);
      expect(panel.scrollTop).toBe(520);
      expect(positioner.scrollTo(items[0])).toBe(true);
      expect(panel.scrollTop).toBe(0);
    });

    it("does not wait for a smooth scroll", () => {
      const { panel, items, positioner } = openList();
      const scrollTo = vi.spyOn(panel, "scrollTo");
      positioner.scrollTo(items[19]);
      expect(scrollTo).toHaveBeenCalledWith({ top: 520, behavior: "instant" });
    });

    it("leaves room for the scroll-padding, which a sticky label can cover", () => {
      const { panel, items, positioner } = openList();
      compute(panel, { scrollPaddingTop: "30px", scrollPaddingBottom: "10px" });
      positioner.scrollTo(items[19]);
      expect(panel.scrollTop).toBe(520);
      positioner.scrollTo(items[5]);
      expect(panel.scrollTop).toBe(220);
      positioner.scrollTo(items[15]);
      expect(panel.scrollTop).toBe(330);
    });

    it.each([
      ["a scroll-padding in percent", () => ({ scrollPaddingTop: "10%" }), {}],
      ["a turned ancestor", () => ({}), { rotate: "20deg" }],
    ])("does nothing with %s, and says so", (_, ofPanel, ofParent) => {
      const layout = inBox();
      compute(layout.parent, ofParent as Record<string, string>);
      const { panel, items, positioner } = openList(20, layout);
      compute(panel, ofPanel() as Record<string, string>);
      expect(positioner.scrollTo(items[19])).toBe(false);
      expect(panel.scrollTop).toBe(0);
    });

    it("says when the panel is not where it was placed", () => {
      const { panel, items, positioner } = openList();
      panel.style.top = "100px";
      expect(positioner.scrollTo(items[0])).toBe(true);
      panel.style.top = "260px";
      expect(positioner.scrollTo(items[0])).toBe(false);
    });

    it("does not count a part of a pixel out of view", () => {
      const { panel, items, positioner } = openList();
      // It is 480px high, and the window 700px.
      panel.style.top = "220.9px";
      expect(positioner.scrollTo(items[0])).toBe(true);
      panel.style.top = "221.1px";
      expect(positioner.scrollTo(items[0])).toBe(false);
    });

    it("does not count where a transition has the panel, on its way to a place in view", () => {
      const { panel, items, positioner } = openList();
      panel.getAnimations = () => [{} as Animation];
      panel.style.top = "900px";
      expect(positioner.scrollTo(items[19]!)).toBe(true);
      expect(panel.scrollTop).toBe(520);
    });

    it("does not count the little that an entry animation moves the others", () => {
      const { panel, items } = openList(10);
      // Nothing of this anchor is seen, and the panel is at 3px from the top.
      const positioner = place(panel, at(300, -25), { gap: 8 });
      panel.getAnimations = () => [{} as Animation];
      panel.style.top = "-10px";
      expect(positioner.scrollTo(items[0]!)).toBe(true);
      panel.style.top = "-20px";
      expect(positioner.scrollTo(items[0]!)).toBe(false);
    });

    it("does nothing after the end", () => {
      const { panel, items, positioner } = openList();
      controller.abort();
      expect(positioner.scrollTo(items[19])).toBe(false);
      expect(panel.scrollTop).toBe(0);
    });
  });
});
