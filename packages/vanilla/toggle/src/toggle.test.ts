import { describe, it, expect, beforeEach, vi } from "vitest";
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
});
