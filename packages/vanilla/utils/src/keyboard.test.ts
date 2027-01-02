import { afterEach, describe, expect, it } from "vitest";
import { isRtl } from "./index.js";

describe("isRtl", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  // happy-dom does not apply the `dir` attribute to the style, as browsers do.
  function mount(html: string) {
    document.body.innerHTML = html;
    return document.querySelector("#element")!;
  }

  it("reads the direction that the element inherits", () => {
    expect(isRtl(mount('<p id="element"></p>'))).toBe(false);
    expect(isRtl(mount('<div style="direction: rtl"><p id="element"></p></div>'))).toBe(true);
  });

  it("prefers the nearest direction", () => {
    const html = '<div style="direction: rtl"><p id="element" style="direction: ltr"></p></div>';
    expect(isRtl(mount(html))).toBe(false);
  });

  it("follows a change", () => {
    const element = mount('<p id="element"></p>');
    document.body.style.direction = "rtl";
    expect(isRtl(element)).toBe(true);
    document.body.removeAttribute("style");
    expect(isRtl(element)).toBe(false);
  });

  it("crosses a shadow root", () => {
    const host = mount('<div style="direction: rtl"><section id="element"></section></div>');
    const inside = document.createElement("p");
    host.attachShadow({ mode: "closed" }).append(inside);
    expect(isRtl(inside)).toBe(true);
  });

  // It has no computed style there.
  describe("out of the document", () => {
    it.each([
      ["rtl", true],
      ["RTL", true],
      ["ltr", false],
      ["auto", false],
    ])("reads the nearest dir: %s", (dir, expected) => {
      const around = document.createElement("div");
      around.setAttribute("dir", dir);
      const inside = around.appendChild(document.createElement("p"));
      expect(isRtl(around)).toBe(expected);
      expect(isRtl(inside)).toBe(expected);
    });

    it("skips a dir that is not valid", () => {
      const around = document.createElement("div");
      around.setAttribute("dir", "rtl");
      const inside = around.appendChild(document.createElement("p"));
      inside.setAttribute("dir", "foo");
      expect(isRtl(inside)).toBe(true);
    });

    it("crosses a shadow root", () => {
      const host = document.createElement("div");
      host.setAttribute("dir", "rtl");
      const inside = document.createElement("p");
      host.attachShadow({ mode: "closed" }).append(inside);
      expect(isRtl(inside)).toBe(true);
    });

    it("is left to right with no dir", () => {
      expect(isRtl(document.createElement("p"))).toBe(false);
    });
  });
});
