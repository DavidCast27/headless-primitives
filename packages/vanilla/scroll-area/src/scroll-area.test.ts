import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessScrollArea, HeadlessScrollAreaScrollbar } from "./scroll-area.js";

const raf = () => new Promise((r) => requestAnimationFrame(r));

function createScrollArea(orientation = "vertical") {
  const root = document.createElement("hp-scroll-area") as HeadlessScrollArea;
  root.setAttribute("orientation", orientation);

  const viewport = document.createElement("hp-scroll-area-viewport");
  const content = document.createElement("hp-scroll-area-content");
  viewport.appendChild(content);
  root.appendChild(viewport);

  const vScrollbar = document.createElement(
    "hp-scroll-area-scrollbar",
  ) as HeadlessScrollAreaScrollbar;
  vScrollbar.setAttribute("orientation", "vertical");
  const vThumb = document.createElement("hp-scroll-area-thumb");
  vScrollbar.appendChild(vThumb);
  root.appendChild(vScrollbar);

  const hScrollbar = document.createElement(
    "hp-scroll-area-scrollbar",
  ) as HeadlessScrollAreaScrollbar;
  hScrollbar.setAttribute("orientation", "horizontal");
  const hThumb = document.createElement("hp-scroll-area-thumb");
  hScrollbar.appendChild(hThumb);
  root.appendChild(hScrollbar);

  const corner = document.createElement("hp-scroll-area-corner");
  root.appendChild(corner);

  document.body.appendChild(root);
  return { root, viewport, content, vScrollbar, hScrollbar, vThumb, hThumb, corner };
}

describe("HeadlessScrollArea", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("should register all custom elements", () => {
    expect(customElements.get("hp-scroll-area")).toBeDefined();
    expect(customElements.get("hp-scroll-area-viewport")).toBeDefined();
    expect(customElements.get("hp-scroll-area-content")).toBeDefined();
    expect(customElements.get("hp-scroll-area-scrollbar")).toBeDefined();
    expect(customElements.get("hp-scroll-area-thumb")).toBeDefined();
    expect(customElements.get("hp-scroll-area-corner")).toBeDefined();
  });

  it("should set data-hp-component on all parts", async () => {
    const { root, viewport, content, vScrollbar, vThumb, corner } = createScrollArea();
    await raf();
    expect(root.getAttribute("data-hp-component")).toBe("scroll-area");
    expect(viewport.getAttribute("data-hp-component")).toBe("scroll-area-viewport");
    expect(content.getAttribute("data-hp-component")).toBe("scroll-area-content");
    expect(vScrollbar.getAttribute("data-hp-component")).toBe("scroll-area-scrollbar");
    expect(vThumb.getAttribute("data-hp-component")).toBe("scroll-area-thumb");
    expect(corner.getAttribute("data-hp-component")).toBe("scroll-area-corner");
  });

  it("should set data-orientation on root", async () => {
    const { root } = createScrollArea("vertical");
    await raf();
    expect(root.getAttribute("data-orientation")).toBe("vertical");
  });

  it("should update data-orientation when property changes", async () => {
    const { root } = createScrollArea("vertical");
    await raf();
    root.orientation = "horizontal";
    expect(root.getAttribute("data-orientation")).toBe("horizontal");
  });

  it("should set role=scrollbar on scrollbars", async () => {
    const { vScrollbar, hScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("role")).toBe("scrollbar");
    expect(hScrollbar.getAttribute("role")).toBe("scrollbar");
  });

  it("should set aria-orientation on scrollbars", async () => {
    const { vScrollbar, hScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("aria-orientation")).toBe("vertical");
    expect(hScrollbar.getAttribute("aria-orientation")).toBe("horizontal");
  });

  it("should set data-orientation on scrollbars", async () => {
    const { vScrollbar, hScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("data-orientation")).toBe("vertical");
    expect(hScrollbar.getAttribute("data-orientation")).toBe("horizontal");
  });

  it("should set tabindex=0 on scrollbars for keyboard navigation", async () => {
    const { vScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("tabindex")).toBe("0");
  });

  it("should set aria-hidden=true on corner", async () => {
    const { corner } = createScrollArea();
    await raf();
    expect(corner.getAttribute("aria-hidden")).toBe("true");
  });

  it("should set aria-valuemin=0 on scrollbars", async () => {
    const { vScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("aria-valuemin")).toBe("0");
  });

  it("should assign a unique id to viewport", async () => {
    const { viewport } = createScrollArea();
    await raf();
    expect(viewport.id).toMatch(/^hp-scroll-area-viewport-/);
  });

  it("should link scrollbar aria-controls to viewport id", async () => {
    const { viewport, vScrollbar } = createScrollArea();
    await raf();
    expect(vScrollbar.getAttribute("aria-controls")).toBe(viewport.id);
  });

  it("should update scrollbar orientation via property setter", async () => {
    const { vScrollbar } = createScrollArea();
    await raf();
    vScrollbar.orientation = "horizontal";
    expect(vScrollbar.getAttribute("data-orientation")).toBe("horizontal");
    expect(vScrollbar.getAttribute("aria-orientation")).toBe("horizontal");
  });

  // React assigns null or undefined to clear a property.
  describe("orientation without a value", () => {
    it.each([null, undefined, ""])("restores vertical on the root when it is %j", async (empty) => {
      const { root } = createScrollArea("horizontal");
      await raf();
      expect(root.getAttribute("data-orientation")).toBe("horizontal");
      Object.assign(root, { orientation: empty });
      expect(root.orientation).toBe("vertical");
      expect(root.getAttribute("data-orientation")).toBe("vertical");
    });

    it.each([null, undefined, ""])(
      "restores vertical on a scrollbar when it is %j",
      async (empty) => {
        const { hScrollbar } = createScrollArea();
        await raf();
        expect(hScrollbar.getAttribute("aria-orientation")).toBe("horizontal");
        Object.assign(hScrollbar, { orientation: empty });
        expect(hScrollbar.orientation).toBe("vertical");
        expect(hScrollbar.getAttribute("data-orientation")).toBe("vertical");
        expect(hScrollbar.getAttribute("aria-orientation")).toBe("vertical");
      },
    );

    it("restores vertical when the orientation attribute is removed", async () => {
      const { root, hScrollbar } = createScrollArea("horizontal");
      await raf();
      root.removeAttribute("orientation");
      hScrollbar.removeAttribute("orientation");
      expect(root.getAttribute("data-orientation")).toBe("vertical");
      expect(hScrollbar.getAttribute("data-orientation")).toBe("vertical");
      expect(hScrollbar.getAttribute("aria-orientation")).toBe("vertical");
    });
  });

  describe("thumb drag", () => {
    let parts: ReturnType<typeof createScrollArea>;

    function pointer(target: EventTarget, type: string, init: PointerEventInit = {}) {
      const event = new PointerEvent(type, {
        clientX: 0,
        clientY: 0,
        pointerId: 1,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      target.dispatchEvent(event);
      return event;
    }

    function setSizes(element: Element, sizes: Record<string, number>) {
      for (const [name, value] of Object.entries(sizes)) {
        Object.defineProperty(element, name, { configurable: true, value });
      }
    }

    beforeEach(async () => {
      parts = createScrollArea();
      await raf();
      // happy-dom has no layout. With these sizes, 1px of pointer travel scrolls 4px.
      setSizes(parts.viewport, {
        clientHeight: 200,
        scrollHeight: 800,
        clientWidth: 200,
        scrollWidth: 800,
      });
      setSizes(parts.vScrollbar, { clientHeight: 200 });
      setSizes(parts.hScrollbar, { clientWidth: 200 });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("follows the pointer and ends on release", () => {
      const { viewport, vScrollbar, vThumb } = parts;

      const down = pointer(vThumb, "pointerdown", { clientY: 10 });
      expect(down.defaultPrevented).toBe(true);
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);

      pointer(document, "pointermove", { clientY: 50 });
      expect(viewport.scrollTop).toBe(160);

      pointer(document, "pointerup", { clientY: 50 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(160);
    });

    it("follows the pointer along a horizontal scrollbar", () => {
      const { viewport, hScrollbar, hThumb } = parts;
      pointer(hThumb, "pointerdown", { clientX: 10, clientY: 195 });
      pointer(document, "pointermove", { clientX: 30, clientY: 400 });
      expect(viewport.scrollLeft).toBe(80);
      expect(viewport.scrollTop).toBe(0);
      pointer(document, "pointerup", { clientX: 30 });
      expect(hScrollbar.hasAttribute("data-dragging")).toBe(false);
    });

    // The browser clamps scrollTop; here it only has to keep following.
    it("keeps following the pointer outside the scrollbar", () => {
      const { viewport, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientX: 900, clientY: 510 });
      expect(viewport.scrollTop).toBe(2000);
      pointer(document, "pointermove", { clientX: -300, clientY: -40 });
      expect(viewport.scrollTop).toBe(-200);
    });

    it("captures the pointer on the thumb", () => {
      const capture = vi.spyOn(parts.vThumb, "setPointerCapture");
      pointer(parts.vThumb, "pointerdown", { pointerId: 7 });
      expect(capture.mock.calls).toEqual([[7]]);
    });

    it("still drags when the capture throws", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      vi.spyOn(vThumb, "setPointerCapture").mockImplementation(() => {
        throw new DOMException("No active pointer", "NotFoundError");
      });
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      expect(viewport.scrollTop).toBe(40);
      pointer(document, "pointerup");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);
    });

    // A release in a browser, also over an iframe: the thumb has the capture, so it gets the
    // `pointerup`, and the capture ends after it.
    it("ends the drag when the release arrives at the thumb", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(vThumb, "pointermove", { clientY: 20 });
      pointer(vThumb, "pointerup", { clientY: 20 });
      pointer(vThumb, "lostpointercapture");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(40);
    });

    it("ends the drag on pointercancel", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      expect(viewport.scrollTop).toBe(40);
      pointer(vThumb, "pointercancel");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(40);
    });

    // The pointer was taken away, so no `pointerup` arrives.
    it("ends the drag when the thumb loses the capture", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      expect(viewport.scrollTop).toBe(40);
      pointer(vThumb, "lostpointercapture");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(40);
    });

    // The browser reports the capture of a removed element as lost at the document.
    it("ends the drag when the thumb is removed", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      expect(viewport.scrollTop).toBe(40);
      vThumb.remove();
      pointer(document, "lostpointercapture");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(40);
    });

    it("keeps dragging when another capture is lost", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      const grip = vThumb.appendChild(document.createElement("span"));

      // Touch captures the pressed element first, which loses the pointer to the thumb.
      pointer(grip, "pointerdown", { clientY: 10 });
      pointer(grip, "lostpointercapture");
      pointer(vThumb, "lostpointercapture", { pointerId: 2 });
      pointer(document, "lostpointercapture", { pointerId: 2 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);

      pointer(document, "pointermove", { clientY: 20 });
      expect(viewport.scrollTop).toBe(40);
    });

    it("ignores a second pointer during the drag", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      const capture = vi.spyOn(vThumb, "setPointerCapture");
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });

      pointer(vThumb, "pointerdown", { clientY: 100, pointerId: 2 });
      pointer(document, "pointermove", { clientY: 150, pointerId: 2 });
      expect(viewport.scrollTop).toBe(40);
      pointer(document, "pointerup", { pointerId: 2 });
      pointer(document, "pointercancel", { pointerId: 2 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);
      expect(capture.mock.calls).toEqual([[1]]);

      pointer(document, "pointermove", { clientY: 30 });
      expect(viewport.scrollTop).toBe(80);
      pointer(document, "pointerup");
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);
    });

    it("drags again after a drag ended", () => {
      const { viewport, vScrollbar, vThumb } = parts;
      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      pointer(vThumb, "lostpointercapture");

      pointer(vThumb, "pointerdown", { clientY: 20, pointerId: 2 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);
      pointer(document, "pointermove", { clientY: 25, pointerId: 2 });
      expect(viewport.scrollTop).toBe(60);
      pointer(document, "pointerup", { pointerId: 2 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);
    });

    it("removes its listeners when the drag ends", () => {
      const targets = [document, parts.vThumb].map((target) => ({
        added: vi.spyOn(target, "addEventListener"),
        removed: vi.spyOn(target, "removeEventListener"),
      }));

      pointer(parts.vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      pointer(document, "pointerup");

      const listened = targets.map(({ added }) => added.mock.calls.map(([type]) => type).sort());
      expect(listened).toEqual([
        ["lostpointercapture", "pointercancel", "pointermove", "pointerup"],
        ["lostpointercapture"],
      ]);
      for (const { added, removed } of targets) {
        for (const [type, listener] of added.mock.calls) {
          expect(removed).toHaveBeenCalledWith(type, listener);
        }
      }
    });

    it("ends the drag when the scrollbar is disconnected, and drags again once it is back", () => {
      const { root, viewport, vScrollbar, vThumb } = parts;
      const targets = [document, vThumb].map((target) => ({
        added: vi.spyOn(target, "addEventListener"),
        removed: vi.spyOn(target, "removeEventListener"),
      }));

      pointer(vThumb, "pointerdown", { clientY: 10 });
      vScrollbar.remove();
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);
      expect(targets.map(({ added }) => added.mock.calls.length)).toEqual([4, 1]);
      for (const { added, removed } of targets) {
        for (const [type, listener] of added.mock.calls) {
          expect(removed).toHaveBeenCalledWith(type, listener);
        }
      }

      root.appendChild(vScrollbar);
      pointer(document, "pointermove", { clientY: 110 });
      expect(viewport.scrollTop).toBe(0);

      pointer(vThumb, "pointerdown", { clientY: 10 });
      pointer(document, "pointermove", { clientY: 20 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);
      expect(viewport.scrollTop).toBe(40);
    });

    it("starts a drag without a pointer id, for any pointer", () => {
      const { viewport, vScrollbar } = parts;
      vScrollbar.startThumbDrag(10, 0);
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(true);
      pointer(document, "pointermove", { clientY: 20, pointerId: 5 });
      expect(viewport.scrollTop).toBe(40);
      pointer(document, "pointerup", { pointerId: 5 });
      expect(vScrollbar.hasAttribute("data-dragging")).toBe(false);
    });
  });

  describe("right to left", () => {
    let parts: ReturnType<typeof createScrollArea>;

    // `scrollLeft` goes from 0, at the right, to -800. happy-dom has no layout and does not limit
    // it, so the real limits are checked in a browser.
    beforeEach(async () => {
      parts = createScrollArea("horizontal");
      parts.root.style.direction = "rtl";
      await raf();
      const sizes: [Element, Record<string, number>][] = [
        [parts.viewport, { clientWidth: 400, scrollWidth: 1200 }],
        [parts.hScrollbar, { clientWidth: 300 }],
      ];
      for (const [element, values] of sizes) {
        for (const [name, value] of Object.entries(values)) {
          Object.defineProperty(element, name, { configurable: true, value });
        }
      }
      vi.spyOn(parts.hScrollbar, "getBoundingClientRect").mockReturnValue(
        new DOMRect(100, 0, 300, 8),
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    function scrollTo(left: number) {
      parts.viewport.scrollLeft = left;
      parts.viewport.dispatchEvent(new Event("scroll"));
    }

    function press(key: string) {
      parts.hScrollbar.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      return parts.viewport.scrollLeft;
    }

    it.each([
      ["right end", 400, 0],
      ["middle", 250, -400],
      ["left end", 100, -800],
    ])("scrolls to the place of the track that is pressed: %s", (_, clientX, expected) => {
      parts.hScrollbar.dispatchEvent(new MouseEvent("mousedown", { clientX, bubbles: true }));
      expect(parts.viewport.scrollLeft).toBeCloseTo(expected);
    });

    it.each([
      ["PageDown", -800],
      ["PageUp", 0],
      ["Home", 0],
      ["End", -1200], // the browser stops at -800
      ["ArrowLeft", -440],
      ["ArrowRight", -360],
    ])("%s goes from the middle to %d", (key, expected) => {
      scrollTo(-400);
      expect(press(key)).toBe(expected);
    });

    it.each([
      [0, { now: "0", hasStart: false, hasEnd: true, start: "0px", end: "800px" }],
      [-200, { now: "200", hasStart: true, hasEnd: true, start: "200px", end: "600px" }],
      [-800, { now: "800", hasStart: true, hasEnd: false, start: "800px", end: "0px" }],
    ])("counts from the right at %d", (left, expected) => {
      scrollTo(left);
      const { root, viewport, hScrollbar } = parts;
      expect({
        now: hScrollbar.getAttribute("aria-valuenow"),
        hasStart: root.hasAttribute("data-overflow-x-start"),
        hasEnd: root.hasAttribute("data-overflow-x-end"),
        start: viewport.style.getPropertyValue("--scroll-area-overflow-x-start"),
        end: viewport.style.getPropertyValue("--scroll-area-overflow-x-end"),
      }).toEqual(expected);
    });

    // With fractional sizes, a browser goes a little over both ends.
    it.each([
      [1, { now: "0", hasStart: false, start: "0px", end: "800px", thumb: 0 }],
      [-801, { now: "800", hasStart: true, start: "800px", end: "0px", thumb: -200 }],
    ])("stays inside the range at %d", (left, expected) => {
      scrollTo(left);
      const { root, viewport, hScrollbar, hThumb } = parts;
      expect({
        now: hScrollbar.getAttribute("aria-valuenow"),
        hasStart: root.hasAttribute("data-overflow-x-start"),
        start: viewport.style.getPropertyValue("--scroll-area-overflow-x-start"),
        end: viewport.style.getPropertyValue("--scroll-area-overflow-x-end"),
        thumb: parseFloat(hThumb.style.transform.slice("translateX(".length)),
      }).toEqual(expected);
    });

    it("follows a change of direction", () => {
      scrollTo(-400);
      parts.root.style.direction = "ltr";
      scrollTo(0);
      expect(press("PageDown")).toBe(400);
      scrollTo(400);
      expect(parts.hScrollbar.getAttribute("aria-valuenow")).toBe("400");
    });

    // The thumb is 100px long in a track of 300px. Without a transform it is at the side where the
    // direction of the scrollbar starts.
    it.each([
      ["the whole area", "rtl", "rtl", -200, -50],
      ["the viewport alone", "rtl", "ltr", -200, 150],
      ["all but the viewport", "ltr", "rtl", 200, -150],
      ["nothing", "ltr", "ltr", 200, 50],
    ])("places the thumb when %s is right to left", (_, viewport, scrollbar, left, expected) => {
      parts.viewport.style.direction = viewport;
      parts.hScrollbar.style.direction = scrollbar;
      scrollTo(left);
      expect(parts.hThumb.style.transform).toBe(`translateX(${expected}px)`);
    });
  });

  describe("nested areas", () => {
    type Orientation = "vertical" | "horizontal";

    const area = (id: string, orientation: Orientation, isScrollbarFirst: boolean, inside = "") => {
      const viewport = `
        <hp-scroll-area-viewport id="${id}-viewport">
          <hp-scroll-area-content>${inside}</hp-scroll-area-content>
        </hp-scroll-area-viewport>`;
      const scrollbar = `
        <hp-scroll-area-corner id="${id}-corner"></hp-scroll-area-corner>
        <hp-scroll-area-scrollbar id="${id}-scrollbar" orientation="${orientation}">
          <hp-scroll-area-thumb id="${id}-thumb"></hp-scroll-area-thumb>
        </hp-scroll-area-scrollbar>`;
      const parts = isScrollbarFirst ? scrollbar + viewport : viewport + scrollbar;
      return `<hp-scroll-area id="${id}">${parts}</hp-scroll-area>`;
    };

    const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

    /** happy-dom has no layout. An area scrolls 300px, and its thumb is half of a 100px track. */
    function setSizes() {
      for (const element of document.querySelectorAll("[id$=-viewport], [id$=-scrollbar]")) {
        const isViewport = element.id.endsWith("-viewport");
        const client = isViewport ? 300 : 100;
        for (const [name, value] of Object.entries({
          clientHeight: client,
          clientWidth: client,
          scrollHeight: 600,
          scrollWidth: 600,
        })) {
          Object.defineProperty(element, name, { configurable: true, value });
        }
      }
    }

    function scroll(id: string, orientation: Orientation, distance: number) {
      const viewport = get(`${id}-viewport`);
      viewport[orientation === "vertical" ? "scrollTop" : "scrollLeft"] = distance;
      viewport.dispatchEvent(new Event("scroll"));
    }

    function stateOf(id: string) {
      const { height, width, transform } = get(`${id}-thumb`).style;
      return {
        length: height || width,
        place: transform.replace(/translate[XY]/, ""),
        now: get(`${id}-scrollbar`).getAttribute("aria-valuenow"),
        controls: get(`${id}-scrollbar`).getAttribute("aria-controls"),
        corner: get(`${id}-corner`).getAttribute("data-state"),
      };
    }

    const at = (id: string, distance: number) => ({
      length: "50px",
      place: `(${distance / 6}px)`,
      now: String(distance),
      controls: `${id}-viewport`,
      corner: "visible",
    });

    const CASES = (["vertical", "horizontal"] as const).flatMap((orientation) =>
      [false, true].flatMap((outerFirst) =>
        [false, true].map((innerFirst) => ({ orientation, outerFirst, innerFirst })),
      ),
    );

    describe.each(CASES)(
      "$orientation, scrollbar first: outer $outerFirst, inner $innerFirst",
      ({ orientation, outerFirst, innerFirst }) => {
        const inner = area("inner", orientation, innerFirst);

        it("updates only the parts of the area that scrolls", async () => {
          document.body.innerHTML = area("outer", orientation, outerFirst, inner);
          setSizes();
          await raf();
          expect(stateOf("outer")).toEqual(at("outer", 0));
          expect(stateOf("inner")).toEqual(at("inner", 0));

          scroll("outer", orientation, 150);
          expect(stateOf("outer")).toEqual(at("outer", 150));
          expect(stateOf("inner")).toEqual(at("inner", 0));

          scroll("inner", orientation, 60);
          expect(stateOf("outer")).toEqual(at("outer", 150));
          expect(stateOf("inner")).toEqual(at("inner", 60));
        });

        it("does so with an area that arrives later, and with the one that replaces it", async () => {
          document.body.innerHTML = area("outer", orientation, outerFirst);
          const content = get("outer").querySelector("hp-scroll-area-content")!;
          setSizes();
          await raf();
          for (const distance of [150, 90]) {
            content.innerHTML = inner;
            setSizes();
            await raf();
            scroll("outer", orientation, distance);
            expect(stateOf("outer")).toEqual(at("outer", distance));
            expect(stateOf("inner")).toEqual(at("inner", 0));
          }
        });
      },
    );

    it("keeps an area apart when it moves into another one, and out of it", async () => {
      document.body.innerHTML = area("a", "vertical", false) + area("b", "vertical", false);
      setSizes();
      for (const place of [get("a").querySelector("hp-scroll-area-content")!, document.body]) {
        place.append(get("b"));
        await raf();
        for (const [a, b] of [
          [150, 0],
          [150, 60],
          [0, 60],
        ]) {
          scroll("a", "vertical", a);
          scroll("b", "vertical", b);
          expect(stateOf("a")).toEqual(at("a", a));
          expect(stateOf("b")).toEqual(at("b", b));
        }
      }
    });

    // An area beside the viewport of another one, as in a header, comes before that viewport.
    it("moves the viewport of its own area", async () => {
      document.body.innerHTML = area("outer", "vertical", false);
      get("outer").insertAdjacentHTML("afterbegin", area("header", "vertical", false));
      setSizes();
      await raf();
      expect(stateOf("outer").controls).toBe("outer-viewport");

      const scrollbar = get<HeadlessScrollAreaScrollbar>("outer-scrollbar");
      scrollbar.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
      expect(get("outer-viewport").scrollTop).toBe(40);

      const pointer = (target: EventTarget, type: string, clientY: number) =>
        target.dispatchEvent(
          new PointerEvent(type, { clientY, pointerId: 1, bubbles: true, cancelable: true }),
        );
      pointer(get("outer-thumb"), "pointerdown", 0);
      pointer(document, "pointermove", 10);
      pointer(document, "pointerup", 10);
      expect(get("outer-viewport").scrollTop).toBe(100);
      expect(get("header-viewport").scrollTop).toBe(0);
    });
  });

  describe("the state before the first scroll", () => {
    // happy-dom has no layout: each area is 200px of 800px.
    const SIZES = { clientHeight: 200, scrollHeight: 800, clientWidth: 200, scrollWidth: 200 };

    function mount() {
      const parts = createScrollArea();
      for (const [name, value] of Object.entries(SIZES)) {
        for (const element of [parts.viewport, parts.vScrollbar]) {
          Object.defineProperty(element, name, { configurable: true, value });
        }
      }
      return parts;
    }

    it("has the overflow attributes and properties", async () => {
      const { root, viewport, vScrollbar, corner } = mount();
      await raf();
      expect(root.hasAttribute("data-has-overflow-y")).toBe(true);
      expect(root.hasAttribute("data-overflow-y-start")).toBe(false);
      expect(root.hasAttribute("data-overflow-y-end")).toBe(true);
      expect(root.hasAttribute("data-has-overflow-x")).toBe(false);
      expect(viewport.style.getPropertyValue("--scroll-area-overflow-y-start")).toBe("0px");
      expect(viewport.style.getPropertyValue("--scroll-area-overflow-y-end")).toBe("600px");
      expect(vScrollbar.getAttribute("aria-valuemax")).toBe("600");
      expect(corner.getAttribute("data-state")).toBe("hidden");
    });

    it("counts a scroll from before", async () => {
      const { viewport, vScrollbar } = mount();
      viewport.scrollTop = 150;
      await raf();
      expect(vScrollbar.getAttribute("aria-valuenow")).toBe("150");
    });

    it("is written again when the area moves", async () => {
      const { root, viewport, vScrollbar } = mount();
      viewport.scrollTop = 150;
      await raf();
      expect(root.hasAttribute("data-overflow-y-start")).toBe(true);
      viewport.scrollTop = 0; // a browser does it
      document.body.append(document.createElement("main"));
      document.querySelector("main")!.append(root);
      await raf();
      expect(root.hasAttribute("data-overflow-y-start")).toBe(false);
      expect(vScrollbar.getAttribute("aria-valuenow")).toBe("0");
    });

    it("reaches a thumb, a scrollbar and a corner that arrive later", async () => {
      const { root, viewport, vScrollbar, vThumb, corner } = mount();
      for (const part of [vScrollbar, vThumb, corner]) part.remove();
      await raf();
      root.append(vScrollbar, corner);
      await raf();
      expect(vScrollbar.getAttribute("data-state")).toBe("visible");
      expect(vScrollbar.getAttribute("aria-controls")).toBe(viewport.id);
      expect(corner.getAttribute("data-state")).toBe("hidden");
      vScrollbar.append(vThumb);
      await raf();
      expect(vThumb.style.height).toBe("50px");
    });

    it("points at the viewport that replaces another one, also if it is a copy", async () => {
      const { viewport, vScrollbar, hScrollbar } = mount();
      await raf();
      const other = viewport.cloneNode(true) as HTMLElement;
      viewport.replaceWith(other);
      await raf();
      expect(other.id).not.toBe(viewport.id);
      expect(vScrollbar.getAttribute("aria-controls")).toBe(other.id);
      expect(hScrollbar.getAttribute("aria-controls")).toBe(other.id);
    });

    it("is written again when the content arrives after the other parts", async () => {
      const { root, viewport, content, vScrollbar } = mount();
      content.remove();
      Object.defineProperty(viewport, "scrollHeight", { configurable: true, value: 200 });
      await raf();
      expect(vScrollbar.getAttribute("data-state")).toBe("hidden");

      Object.defineProperty(viewport, "scrollHeight", { configurable: true, value: 800 });
      viewport.append(content);
      await raf();
      expect(vScrollbar.getAttribute("data-state")).toBe("visible");
      expect(root.hasAttribute("data-overflow-y-end")).toBe(true);
    });

    describe("without a box", () => {
      /** As with `display: none`. happy-dom gives a box to every element. */
      function hide(viewport: HTMLElement) {
        Object.assign(viewport, { getClientRects: () => [], checkVisibility: () => false });
        for (const name of Object.keys(SIZES)) {
          Object.defineProperty(viewport, name, { configurable: true, value: 0 });
        }
      }

      it("is the one of an area with nothing to scroll, without sizes", async () => {
        const { root, viewport, vScrollbar, vThumb, corner } = mount();
        hide(viewport);
        await raf();
        expect(vScrollbar.getAttribute("data-state")).toBe("hidden");
        expect(vScrollbar.getAttribute("aria-controls")).toBe(viewport.id);
        expect(vScrollbar.getAttribute("aria-valuenow")).toBe("0");
        expect(vScrollbar.getAttribute("aria-valuemax")).toBe("0");
        expect(corner.getAttribute("data-state")).toBe("hidden");
        expect(vThumb.style.height).toBe("");
        expect(root.getAttributeNames().filter((name) => name.includes("overflow"))).toEqual([]);
        expect(viewport.style.getPropertyValue("--scroll-area-overflow-y-end")).toBe("");
      });

      it("stays as it was in an area that is hidden later", async () => {
        const { root, viewport, vScrollbar, vThumb } = mount();
        viewport.scrollTop = 150;
        await raf();
        hide(viewport);
        root.append(vScrollbar);
        await raf();
        expect(vScrollbar.getAttribute("data-state")).toBe("visible");
        expect(vScrollbar.getAttribute("aria-valuenow")).toBe("150");
        expect(vScrollbar.getAttribute("aria-valuemax")).toBe("600");
        expect(vThumb.style.height).toBe("50px");
        expect(root.hasAttribute("data-overflow-y-start")).toBe(true);
      });
    });

    // As with fake timers that are taken away before they run.
    it("does not wait for the frame of another area, which can be lost", async () => {
      const lost = vi.spyOn(globalThis, "requestAnimationFrame").mockReturnValue(0);
      mount();
      expect(lost).toHaveBeenCalled();
      lost.mockRestore();
      const { root, vScrollbar } = mount();
      await raf();
      expect(vScrollbar.getAttribute("data-state")).toBe("visible");
      expect(root.hasAttribute("data-overflow-y-end")).toBe(true);
    });

    it("reads all the areas before it writes one", async () => {
      const areas = [mount(), mount()];
      const steps: string[] = [];
      for (const { root, viewport } of areas) {
        Object.defineProperty(viewport, "scrollHeight", {
          configurable: true,
          get: () => (steps.push("read"), 800),
        });
        const toggle = root.toggleAttribute.bind(root);
        vi.spyOn(root, "toggleAttribute").mockImplementation((...args) => {
          steps.push("write");
          return toggle(...args);
        });
      }
      await raf();
      expect(steps).toContain("write");
      expect(steps.lastIndexOf("read")).toBeLessThan(steps.indexOf("write"));
      vi.restoreAllMocks();
    });
  });
});
