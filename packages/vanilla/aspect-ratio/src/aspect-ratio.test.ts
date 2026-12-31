/// <reference types="vite/client" />
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import baseCss from "@headless-primitives/utils/base.css?raw";
import "./index.js";
import type { HeadlessAspectRatio } from "./aspect-ratio.js";

// CSS engines serialize "16/9" as "16 / 9"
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
    vi.restoreAllMocks();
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

  it.each([
    ["4/3", "4/3"],
    ["2.35/1", "2.35/1"],
    [".5/1", "0.5/1"],
    [" 16 / 9 ", "16/9"],
  ])("accepts %j", (ratio, expected) => {
    el.setAttribute("ratio", ratio);
    expect(el.ratio).toBe(ratio);
    expect(styleRatio(el)).toBe(expected);
  });

  // Checks what the style receives, not what it returns: happy-dom accepts any whitespace that `\s`
  // matches, and browsers reject the value
  it.each(["16\u00a0/\u00a09", "16\u2009/\u20099", "16\v/\v9", "\ufeff16/9", " 16 / 9 "])(
    "writes a CSS-safe value to the style for %j",
    (ratio) => {
      const write = vi.spyOn(CSSStyleDeclaration.prototype, "aspectRatio", "set");
      el.setAttribute("ratio", ratio);
      expect(write).toHaveBeenLastCalledWith("16/9");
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

  // Reads the declarations of base.css: happy-dom reports `display: block` without any rule
  describe("base.css", () => {
    let style: HTMLStyleElement;
    let rules: CSSStyleRule[];

    beforeEach(() => {
      style = document.createElement("style");
      // happy-dom matches every element against a selector list that spans several lines
      style.textContent = baseCss.replace(/,\s+/g, ", ");
      document.head.appendChild(style);
      rules = Array.from(style.sheet!.cssRules as Iterable<CSSRule>).filter(
        (rule): rule is CSSStyleRule => "selectorText" in rule,
      );
    });

    afterEach(() => {
      style.remove();
    });

    // Not target.matches(): happy-dom treats `>` as a descendant combinator there
    const declared = (target: Element, property: string) =>
      rules
        .filter(({ selectorText }) =>
          Array.from(document.querySelectorAll(selectorText)).includes(target),
        )
        .map((rule) => rule.style.getPropertyValue(property))
        .findLast(Boolean);

    it("displays the element as a block", () => {
      expect(declared(el, "display")).toBe("block");
    });

    it.each(["img", "video", "iframe"])("makes a direct %s child fill the box", (tag) => {
      const media = document.createElement(tag);
      el.appendChild(media);

      expect(declared(media, "display")).toBe("block");
      expect(declared(media, "box-sizing")).toBe("border-box");
      expect(declared(media, "width")).toBe("100%");
      expect(declared(media, "height")).toBe("100%");
    });

    it.each(["img", "video", "iframe"])("leaves a hidden %s child alone", (tag) => {
      const media = document.createElement(tag);
      media.hidden = true;
      el.appendChild(media);

      expect(declared(media, "display")).toBeUndefined();
    });

    it("leaves media that is not a direct child alone", () => {
      el.innerHTML = "<div><img /></div>";
      const img = el.querySelector("img")!;

      expect(declared(img, "display")).toBeUndefined();
      expect(declared(img, "width")).toBeUndefined();
    });

    // Outside :where(), `[hidden]` would add specificity and a single class could not override the
    // rule. happy-dom does not compute that specificity, so this checks the selector.
    it("keeps the media rule overridable with a single class", () => {
      const rule = rules.find(({ selectorText }) => selectorText.startsWith("hp-aspect-ratio >"));

      expect(rule?.selectorText).toBe(
        "hp-aspect-ratio > :is(img, video, iframe):not(:where([hidden]))",
      );
    });

    // happy-dom does not support :has(), so this looks the rule up by its selector
    it("drops the automatic minimum height of boxes that hold media", () => {
      const rule = rules.find(({ selectorText }) => selectorText.includes("hp-aspect-ratio:has("));

      expect(rule?.selectorText).toBe(":where(hp-aspect-ratio:has(> :is(img, video, iframe)))");
      expect(rule?.style.minHeight).toBe("0");
    });
  });
});
