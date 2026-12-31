import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canTakeFocus, hasFocusRing } from "./focusable.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

/** What has no answer in happy-dom: `selector` matches the elements that `matches` says. */
function answer(selector: string, matches: (element: Element) => boolean) {
  const native = Element.prototype.matches;
  vi.spyOn(Element.prototype, "matches").mockImplementation(function (this: Element, asked) {
    if (asked.split(", ").includes(selector) && matches(this)) return true;
    return asked === selector ? false : native.call(this, asked);
  });
}

describe("canTakeFocus()", () => {
  it.each([
    ["a button", "<button id='it'></button>"],
    ["an element with a tabindex", "<span id='it' tabindex='0'></span>"],
    ["a button beside a hidden one", "<i hidden></i><button id='it'></button>"],
  ])("is true for %s", (_, html) => {
    document.body.innerHTML = html;
    expect(canTakeFocus($("#it"))).toBe(true);
  });

  it.each([
    ["disabled", "<button id='it' disabled></button>"],
    ["hidden", "<button id='it' hidden></button>"],
    ["inert", "<button id='it' inert></button>"],
    ["in something hidden", "<p hidden><button id='it'></button></p>"],
    ["in something inert", "<p inert><button id='it'></button></p>"],
  ])("is false for a button that is %s", (_, html) => {
    document.body.innerHTML = html;
    expect(canTakeFocus($("#it"))).toBe(false);
  });

  it("is false for a button in a disabled fieldset", () => {
    document.body.innerHTML = "<fieldset disabled><button id='it'></button></fieldset>";
    answer(":disabled", (element) => element.closest("fieldset[disabled]") !== null);
    expect(canTakeFocus($("#it"))).toBe(false);
  });

  it("looks around the shadow root of the element", () => {
    document.body.innerHTML = "<div inert><div id='host'></div></div>";
    const root = $("#host").attachShadow({ mode: "open" });
    root.innerHTML = "<button></button>";
    expect(canTakeFocus(root.querySelector("button")!)).toBe(false);
  });

  describe("by its styles", () => {
    // happy-dom has no layout: `data-none` stands for something that is not rendered.
    beforeEach(() => {
      vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
        return this.closest("[data-none]") === null && !this.matches("[style]");
      });
    });

    it("is false when they do not render it", () => {
      document.body.innerHTML = "<p id='in'><button id='it' data-none></button></p>";
      expect(canTakeFocus($("#it"))).toBe(false);
      expect(canTakeFocus($("#it"), $("#in"))).toBe(false);
    });

    it("leaves out what hides all of `within`", () => {
      document.body.innerHTML = "<div data-none><p id='in'><button id='it'></button></p></div>";
      expect(canTakeFocus($("#it"))).toBe(false);
      expect(canTakeFocus($("#it"), $("#in"))).toBe(true);
    });

    it("sees that a `within` with display: contents is shown", () => {
      document.body.innerHTML =
        "<p id='in' style='display: contents'><button id='it' data-none></button></p>";
      expect(canTakeFocus($("#it"), $("#in"))).toBe(false);
    });
  });

  it.each(["hidden", "inert"])("leaves out a `within` that is %s", (name) => {
    document.body.innerHTML = `<div ${name}><p id='in' ${name}><button id='it'></button></p></div>`;
    expect(canTakeFocus($("#it"), $("#in"))).toBe(true);
  });
});

describe("hasFocusRing()", () => {
  /** Focuses `element` as the browser does for the keyboard or for a mouse. */
  function focus(element: HTMLElement, ring: boolean) {
    answer(":focus-visible", (asked) => ring && asked === element);
    element.focus();
  }

  it.each([true, false])("is what the browser says (%s)", (ring) => {
    document.body.innerHTML = "<button></button>";
    focus($("button"), ring);
    expect(hasFocusRing($("button"))).toBe(ring);
  });

  it("is true where the browser does not know the selector", () => {
    document.body.innerHTML = "<button></button>";
    vi.spyOn($("button"), "matches").mockImplementation(() => {
      throw new SyntaxError();
    });
    expect(hasFocusRing($("button"))).toBe(true);
  });

  it.each([true, false])("asks what has the focus in an open shadow root (%s)", (ring) => {
    document.body.innerHTML = "<x-host></x-host>";
    const root = $("x-host").attachShadow({ mode: "open" });
    root.innerHTML = "<x-inner></x-inner>";
    const inner = root.querySelector("x-inner")!.attachShadow({ mode: "open" });
    inner.innerHTML = "<button></button>";
    focus(inner.querySelector("button")!, ring);
    expect(hasFocusRing($("x-host"))).toBe(ring);
  });

  it("is true for a custom element that has the focus through a closed shadow root", () => {
    document.body.innerHTML = "<x-host></x-host><x-host id='other'></x-host>";
    const root = $("x-host").attachShadow({ mode: "closed" });
    root.innerHTML = "<button></button>";
    focus(root.querySelector("button")!, true);
    expect(hasFocusRing($("x-host"))).toBe(true);
    expect(hasFocusRing($("#other"))).toBe(false);
  });

  it("is what the browser says for a custom element that takes the focus itself", () => {
    document.body.innerHTML = "<x-host tabindex='0'></x-host>";
    focus($("x-host"), false);
    expect(hasFocusRing($("x-host"))).toBe(false);
  });
});
