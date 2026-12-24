/// <reference types="vite/client" />
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import baseCss from "@headless-primitives/utils/base.css?raw";
import "./index.js";
import type { HeadlessVisuallyHidden } from "./visually-hidden.js";

describe("hp-visually-hidden", () => {
  let el: HeadlessVisuallyHidden;

  beforeEach(() => {
    document.body.innerHTML =
      "<button><hp-visually-hidden><span>Close</span></hp-visually-hidden></button>";
    el = document.querySelector("hp-visually-hidden") as HeadlessVisuallyHidden;
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("registers the custom element", () => {
    expect(customElements.get("hp-visually-hidden")).toBeDefined();
    expect(el).toBeInstanceOf(customElements.get("hp-visually-hidden")!);
  });

  it("sets data-hp-component", () => {
    expect(el.getAttribute("data-hp-component")).toBe("visually-hidden");
  });

  it("keeps its content in the light DOM after the Lit update cycle", async () => {
    await el.updateComplete;

    expect(el.shadowRoot).toBeNull();
    expect(el.querySelector("span")?.textContent).toBe("Close");
    expect(el.closest("button")?.textContent).toBe("Close");
  });

  it("does not remove the content from the accessibility tree", async () => {
    await el.updateComplete;

    expect(el.hasAttribute("aria-hidden")).toBe(false);
    expect(el.hasAttribute("hidden")).toBe(false);
    expect(el.hasAttribute("inert")).toBe(false);
    expect(el.hasAttribute("role")).toBe(false);
  });

  it("does not apply inline styles", () => {
    expect(el.hasAttribute("style")).toBe(false);
  });

  it("preserves attributes set by the consumer", () => {
    document.body.innerHTML =
      '<hp-visually-hidden role="status" aria-live="polite">Saved</hp-visually-hidden>';
    const status = document.querySelector("hp-visually-hidden")!;

    expect(status.getAttribute("role")).toBe("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
  });

  describe("with base.css", () => {
    let style: HTMLStyleElement;

    beforeEach(() => {
      style = document.createElement("style");
      style.textContent = baseCss;
      document.head.appendChild(style);
    });

    afterEach(() => {
      style.remove();
    });

    it("is clipped to a single pixel", () => {
      const styles = getComputedStyle(el);

      expect(styles.position).toBe("absolute");
      expect(styles.width).toBe("1px");
      expect(styles.height).toBe("1px");
      expect(styles.overflow).toBe("hidden");
      expect(styles.clip).toBe("rect(0, 0, 0, 0)");
    });

    it("is not hidden from the accessibility tree", () => {
      const styles = getComputedStyle(el);

      expect(styles.display).not.toBe("none");
      expect(styles.visibility).not.toBe("hidden");
    });
  });
});
