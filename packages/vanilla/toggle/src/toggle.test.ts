import { describe, it, expect, beforeEach, vi } from "vitest";
import "@headless-primitives/toolbar";
import "./index";
import type { HeadlessToggle } from "./toggle";

describe("hp-toggle", () => {
  let toggle: HeadlessToggle;

  beforeEach(() => {
    document.body.innerHTML = '<hp-toggle id="test-toggle"></hp-toggle>';
    toggle = document.getElementById("test-toggle") as HeadlessToggle;
  });

  it("should have correct initial ARIA roles and attributes", () => {
    expect(toggle.getAttribute("role")).toBe("button");
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.getAttribute("data-state")).toBe("off");
    expect(toggle.getAttribute("tabindex")).toBe("0");
  });

  it("should toggle pressed state on click", () => {
    toggle.click();
    expect(toggle.pressed).toBe(true);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.getAttribute("data-state")).toBe("on");
    expect(toggle.hasAttribute("pressed")).toBe(true);

    toggle.click();
    expect(toggle.pressed).toBe(false);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.getAttribute("data-state")).toBe("off");
    expect(toggle.hasAttribute("pressed")).toBe(false);
  });

  it("should toggle pressed state on Space and Enter keys", () => {
    toggle.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(toggle.pressed).toBe(true);

    toggle.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(toggle.pressed).toBe(false);
  });

  it("should emit hp-change event when toggled", () => {
    const handler = vi.fn();
    toggle.addEventListener("hp-change", (e: any) => handler(e.detail));

    toggle.click();
    expect(handler).toHaveBeenCalledWith({ pressed: true });

    toggle.click();
    expect(handler).toHaveBeenCalledWith({ pressed: false });
  });

  it("should respect disabled attribute", () => {
    toggle.setAttribute("disabled", "");
    expect(toggle.disabled).toBe(true);
    expect(toggle.getAttribute("aria-disabled")).toBe("true");
    expect(toggle.hasAttribute("tabindex")).toBe(false);

    toggle.click();
    expect(toggle.pressed).toBe(false);

    toggle.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(toggle.pressed).toBe(false);
  });

  it("should reflect pressed state when attribute is set externally", () => {
    toggle.setAttribute("pressed", "");
    expect(toggle.pressed).toBe(true);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    expect(toggle.getAttribute("data-state")).toBe("on");

    toggle.removeAttribute("pressed");
    expect(toggle.pressed).toBe(false);
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    expect(toggle.getAttribute("data-state")).toBe("off");
  });

  it("should not expose aria-disabled when not disabled", () => {
    expect(toggle.hasAttribute("aria-disabled")).toBe(false);
  });

  it("should restore tabindex when disabled is removed", () => {
    toggle.setAttribute("disabled", "");
    expect(toggle.hasAttribute("tabindex")).toBe(false);

    toggle.removeAttribute("disabled");
    expect(toggle.hasAttribute("aria-disabled")).toBe(false);
    expect(toggle.getAttribute("tabindex")).toBe("0");
  });

  it("should respect initial pressed attribute", () => {
    document.body.innerHTML = '<hp-toggle id="t" pressed></hp-toggle>';
    const t = document.getElementById("t") as HeadlessToggle;
    expect(t.pressed).toBe(true);
    expect(t.getAttribute("aria-pressed")).toBe("true");
    expect(t.getAttribute("data-state")).toBe("on");
  });

  it("should expose toggle() method that flips state and emits", () => {
    const handler = vi.fn();
    toggle.addEventListener("hp-change", (e: any) => handler(e.detail));

    toggle.toggle();
    expect(toggle.pressed).toBe(true);
    expect(handler).toHaveBeenCalledWith({ pressed: true });
  });

  it("should not toggle or emit when disabled", () => {
    toggle.setAttribute("disabled", "");
    const handler = vi.fn();
    toggle.addEventListener("hp-change", handler);

    toggle.toggle();
    expect(toggle.pressed).toBe(false);
    expect(handler).not.toHaveBeenCalled();
  });

  describe("property assignment", () => {
    it("should update the DOM when pressed is assigned", () => {
      toggle.pressed = true;
      expect(toggle.hasAttribute("pressed")).toBe(true);
      expect(toggle.getAttribute("aria-pressed")).toBe("true");
      expect(toggle.getAttribute("data-state")).toBe("on");

      toggle.pressed = false;
      expect(toggle.hasAttribute("pressed")).toBe(false);
      expect(toggle.getAttribute("aria-pressed")).toBe("false");
      expect(toggle.getAttribute("data-state")).toBe("off");
    });

    it("should flip from the assigned value on toggle()", () => {
      const handler = vi.fn();
      toggle.addEventListener("hp-change", (e: any) => handler(e.detail));

      toggle.pressed = true;
      toggle.toggle();

      expect(handler).toHaveBeenCalledWith({ pressed: false });
      expect(toggle.pressed).toBe(false);
      expect(toggle.getAttribute("aria-pressed")).toBe("false");
    });

    it("should keep properties set before connection", () => {
      const t = document.createElement("hp-toggle") as HeadlessToggle;
      t.pressed = true;
      t.disabled = true;
      document.body.appendChild(t);

      expect(t.pressed).toBe(true);
      expect(t.disabled).toBe(true);
      expect(t.getAttribute("aria-pressed")).toBe("true");
      expect(t.getAttribute("data-state")).toBe("on");
      expect(t.getAttribute("aria-disabled")).toBe("true");
      expect(t.hasAttribute("tabindex")).toBe(false);
    });

    it("should ignore click and keyboard when the disabled property is set", () => {
      const handler = vi.fn();
      toggle.addEventListener("hp-change", handler);
      toggle.disabled = true;

      expect(toggle.hasAttribute("disabled")).toBe(true);
      expect(toggle.getAttribute("aria-disabled")).toBe("true");
      expect(toggle.hasAttribute("tabindex")).toBe(false);

      toggle.click();
      toggle.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
      toggle.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

      expect(toggle.pressed).toBe(false);
      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe("managed tabindex", () => {
    it("should preserve a consumer tabindex on connect and on every sync", () => {
      document.body.innerHTML = '<hp-toggle id="t" tabindex="-1"></hp-toggle>';
      const t = document.getElementById("t") as HeadlessToggle;
      expect(t.getAttribute("tabindex")).toBe("-1");

      t.pressed = true;
      t.click();
      expect(t.getAttribute("tabindex")).toBe("-1");
    });

    it("should restore the previous tabindex after disable and re-enable", () => {
      toggle.setAttribute("tabindex", "-1");
      toggle.disabled = true;
      toggle.pressed = true;
      expect(toggle.getAttribute("tabindex")).toBe("-1");

      toggle.disabled = false;
      expect(toggle.getAttribute("tabindex")).toBe("-1");
    });

    it("should keep a single tab stop inside hp-toolbar", async () => {
      document.body.innerHTML = `
        <hp-toolbar>
          <hp-toggle>A</hp-toggle>
          <hp-toggle>B</hp-toggle>
          <hp-toggle>C</hp-toggle>
        </hp-toolbar>`;
      const items = Array.from(document.querySelectorAll("hp-toggle")) as HeadlessToggle[];
      const tabindexes = () => items.map((el) => el.getAttribute("tabindex"));
      await new Promise((resolve) => requestAnimationFrame(resolve));
      expect(tabindexes()).toEqual(["0", "-1", "-1"]);

      items[1].pressed = true;
      items[2].click();
      expect(tabindexes()).toEqual(["0", "-1", "-1"]);

      items[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      expect(tabindexes()).toEqual(["-1", "0", "-1"]);
    });
  });

  describe("tab stop inside hp-toolbar", () => {
    const tick = () => new Promise((resolve) => setTimeout(resolve, 20));

    async function createToolbar(count: number) {
      document.body.innerHTML = `<hp-toolbar>${"<hp-toggle></hp-toggle>".repeat(count)}</hp-toolbar>`;
      await tick();
      return Array.from(document.querySelectorAll("hp-toggle")) as HeadlessToggle[];
    }

    const tabindexes = (els: Element[]) => els.map((el) => el.getAttribute("tabindex"));
    const tabStops = (els: Element[]) => els.filter((el) => el.getAttribute("tabindex") === "0");

    it("should move the tab stop when the toggle holding it is disabled", async () => {
      const [a, b] = await createToolbar(2);
      a.disabled = true;
      await tick();
      expect(tabStops([a, b])).toEqual([b]);
    });

    it("should keep a tab stop after disabling B, then A, then re-enabling B", async () => {
      const [a, b] = await createToolbar(2);
      b.disabled = true;
      await tick();
      a.disabled = true;
      await tick();
      b.disabled = false;
      await tick();
      expect(tabStops([a, b])).toEqual([b]);
    });

    it("should be tabbable again after moving out of the toolbar", async () => {
      const [a, b] = await createToolbar(2);
      document.body.appendChild(b);
      await tick();
      expect(tabindexes([a, b])).toEqual(["0", "0"]);
    });

    it("should be tabbable after moving out while disabled and re-enabling", async () => {
      const [, b] = await createToolbar(2);
      b.disabled = true;
      await tick();
      document.body.appendChild(b);
      await tick();
      expect(b.hasAttribute("tabindex")).toBe(false);
      b.disabled = false;
      expect(b.getAttribute("tabindex")).toBe("0");
    });
  });

  describe("held keys", () => {
    it.each([" ", "Enter"])("should ignore repeated %j keydown events", (key) => {
      const handler = vi.fn();
      toggle.addEventListener("hp-change", handler);

      toggle.dispatchEvent(new KeyboardEvent("keydown", { key }));
      const repeated = new KeyboardEvent("keydown", { key, repeat: true, cancelable: true });
      toggle.dispatchEvent(repeated);

      expect(toggle.pressed).toBe(true);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(repeated.defaultPrevented).toBe(true);
    });
  });
});
