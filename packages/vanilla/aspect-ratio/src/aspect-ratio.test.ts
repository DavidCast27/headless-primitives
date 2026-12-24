import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessAspectRatio } from "./aspect-ratio.js";

// CSS engines may serialize "16/9" as "16 / 9"
const styleRatio = (el: HTMLElement) => el.style.aspectRatio.replace(/\s/g, "");

const mount = (html: string) => {
  document.body.innerHTML = html;
  return document.querySelector("hp-aspect-ratio") as HeadlessAspectRatio;
};

describe("hp-aspect-ratio", () => {
  let el: HeadlessAspectRatio;

  beforeEach(() => {
    el = mount("<hp-aspect-ratio></hp-aspect-ratio>");
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("sets data-hp-component", () => {
    expect(el.getAttribute("data-hp-component")).toBe("aspect-ratio");
  });

  it("defaults to 1/1 when ratio is missing", () => {
    expect(el.ratio).toBe("1/1");
    expect(styleRatio(el)).toBe("1/1");
  });

  it("applies the initial ratio attribute to the inline style", () => {
    el = mount('<hp-aspect-ratio ratio="16/9"></hp-aspect-ratio>');
    expect(el.ratio).toBe("16/9");
    expect(styleRatio(el)).toBe("16/9");
  });

  it.each(["4/3", "2.35/1", ".5/1", " 16 / 9 "])("accepts %j", (ratio) => {
    el.setAttribute("ratio", ratio);
    expect(el.ratio).toBe(ratio);
    expect(styleRatio(el)).toBe(ratio.replace(/\s/g, ""));
  });

  // No styleRatio helper here: stripping whitespace would hide what CSS receives
  it.each(["16\u00a0/\u00a09", "16\u2009/\u20099", "16\v/\v9", "\ufeff16/9", " 16 / 9 "])(
    "writes a CSS-safe value to the style for %j",
    (ratio) => {
      el.setAttribute("ratio", ratio);
      expect(el.style.aspectRatio).toBe("16/9");
    },
  );

  it.each([
    "",
    "abc",
    "16",
    "16:9",
    "16/",
    "/9",
    "16/9/1",
    "-16/9",
    "0/9",
    "16/0",
    "0/0",
    "1e3/1",
    `${"9".repeat(400)}/1`,
  ])("falls back to 1/1 for invalid ratio %j", (ratio) => {
    el.ratio = "16/9";
    el.setAttribute("ratio", ratio);
    expect(el.ratio).toBe("1/1");
    expect(el.getAttribute("ratio")).toBe("1/1");
    expect(styleRatio(el)).toBe("1/1");
  });

  it("updates the style when the attribute changes at runtime", () => {
    el.setAttribute("ratio", "16/9");
    el.setAttribute("ratio", "4/3");
    expect(styleRatio(el)).toBe("4/3");
  });

  it("updates the style and attribute when the property changes", () => {
    el.ratio = "21/9";
    expect(el.getAttribute("ratio")).toBe("21/9");
    expect(styleRatio(el)).toBe("21/9");
  });

  it("falls back to 1/1 when the attribute is removed", () => {
    el.ratio = "16/9";
    el.removeAttribute("ratio");
    expect(el.ratio).toBe("1/1");
    expect(styleRatio(el)).toBe("1/1");
  });

  it("applies a ratio set before the element is connected", () => {
    const detached = document.createElement("hp-aspect-ratio") as HeadlessAspectRatio;
    detached.ratio = "3/2";
    document.body.appendChild(detached);
    expect(styleRatio(detached)).toBe("3/2");
  });

  it("preserves consumer inline styles and children", () => {
    el = mount('<hp-aspect-ratio style="width: 200px"><img alt="Cover" /></hp-aspect-ratio>');
    el.ratio = "16/9";
    expect(el.style.width).toBe("200px");
    expect(el.querySelector("img")?.getAttribute("alt")).toBe("Cover");
  });

  it("adds no role or ARIA attributes, being purely structural", () => {
    expect(el.hasAttribute("role")).toBe(false);
    expect(el.getAttributeNames().filter((name) => name.startsWith("aria-"))).toEqual([]);
  });
});
