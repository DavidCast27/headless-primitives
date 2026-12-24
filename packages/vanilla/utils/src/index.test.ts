import { describe, it, expect, vi } from "vitest";
import {
  uid,
  FocusTrap,
  RovingTabindex,
  HeadlessElement,
  getScrollParents,
  startPositionLoop,
} from "./index.js";
import { customElement } from "./custom-element.js";

@customElement("test-aborter")
class TestAborter extends HeadlessElement {}

describe("Utils", () => {
  describe("uid", () => {
    it("should generate a unique ID with default prefix", () => {
      const id = uid();
      expect(id).toMatch(/^hp-[a-f0-9-]{36}$/);
    });

    it("should generate a unique ID with custom prefix", () => {
      const id = uid("custom");
      expect(id).toMatch(/^custom-[a-f0-9-]{36}$/);
    });

    it("should generate different IDs on multiple calls", () => {
      const id1 = uid();
      const id2 = uid();
      expect(id1).not.toBe(id2);
    });
  });

  describe("RovingTabindex", () => {
    it("should handle arrow navigation", () => {
      const elements = [
        document.createElement("button"),
        document.createElement("button"),
        document.createElement("button"),
      ];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements, onSelect);

      // Test right arrow
      const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
      roving.handleKeyDown(event, elements[0]);

      expect(onSelect).toHaveBeenCalledWith(elements[1]);
    });

    it("should handle home/end navigation", () => {
      const elements = [
        document.createElement("button"),
        document.createElement("button"),
        document.createElement("button"),
      ];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements, onSelect);

      // Test end key
      const endEvent = new KeyboardEvent("keydown", { key: "End" });
      roving.handleKeyDown(endEvent, elements[0]);

      expect(onSelect).toHaveBeenCalledWith(elements[2]);

      // Test home key
      const homeEvent = new KeyboardEvent("keydown", { key: "Home" });
      roving.handleKeyDown(homeEvent, elements[2]);

      expect(onSelect).toHaveBeenCalledWith(elements[0]);
    });

    it("should update elements list", () => {
      const elements1 = [document.createElement("button")];
      const elements2 = [document.createElement("button"), document.createElement("button")];

      const onSelect = vi.fn();
      const roving = new RovingTabindex(elements1, onSelect);

      roving.updateElements(elements2);

      const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
      roving.handleKeyDown(event, elements2[0]);

      expect(onSelect).toHaveBeenCalledWith(elements2[1]);
    });
  });

  describe("FocusTrap", () => {
    it("skips hidden inputs when moving focus with Tab", () => {
      const container = document.createElement("div");
      container.innerHTML =
        '<input type="hidden"><button id="a"></button><input type="hidden"><input id="b"><input type="hidden">';
      document.body.append(container);
      // Browsers do not focus hidden inputs, but happy-dom does.
      for (const input of container.querySelectorAll<HTMLElement>("input[type=hidden]")) {
        input.focus = () => {};
      }
      const trap = new FocusTrap(container);
      const tab = (shiftKey = false) => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey }));
        return document.activeElement?.id;
      };

      trap.activate();
      expect(document.activeElement?.id).toBe("a");
      expect([tab(), tab(), tab(true), tab(true)]).toEqual(["b", "a", "b", "a"]);
      trap.deactivate();
      container.remove();
    });

    it("keeps Tab inside a container with nothing to focus", () => {
      const container = document.createElement("div");
      container.innerHTML = '<input type="hidden">';
      document.body.append(container);
      const trap = new FocusTrap(container);
      const event = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });

      trap.activate();
      expect(() => trap["_handleKeyDown"](event)).not.toThrow();
      expect(event.defaultPrevented).toBe(true);
      trap.deactivate();
      container.remove();
    });
  });

  describe("HeadlessElement.signal", () => {
    it("provides an AbortSignal that aborts on disconnect", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);
      const signal = el.signal;
      expect(signal.aborted).toBe(false);
      el.remove();
      expect(signal.aborted).toBe(true);
    });

    it("renews the signal after reconnect", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);
      const first = el.signal;
      el.remove();
      document.body.appendChild(el);
      const second = el.signal;
      expect(second).not.toBe(first);
      expect(second.aborted).toBe(false);
      expect(first.aborted).toBe(true);
    });

    it("auto-removes listeners attached with the signal", () => {
      const el = document.createElement("test-aborter") as TestAborter;
      document.body.appendChild(el);

      const handler = vi.fn();
      document.addEventListener("custom-event", handler, { signal: el.signal });

      document.dispatchEvent(new CustomEvent("custom-event"));
      expect(handler).toHaveBeenCalledTimes(1);

      el.remove();

      document.dispatchEvent(new CustomEvent("custom-event"));
      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe("getScrollParents", () => {
    it("always includes window for elements without scroll ancestors", () => {
      const el = document.createElement("div");
      document.body.appendChild(el);
      const parents = getScrollParents(el);
      expect(parents).toContain(window);
      el.remove();
    });

    it("includes scrollable ancestors", () => {
      const outer = document.createElement("div");
      outer.style.overflow = "auto";
      const inner = document.createElement("div");
      outer.appendChild(inner);
      document.body.appendChild(outer);
      const parents = getScrollParents(inner);
      expect(parents).toContain(outer);
      expect(parents).toContain(window);
      outer.remove();
    });
  });

  describe("startPositionLoop", () => {
    it("invokes compute repeatedly until signal aborts", async () => {
      const compute = vi.fn();
      const ac = new AbortController();
      startPositionLoop(compute, ac.signal);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const callsBeforeAbort = compute.mock.calls.length;
      expect(callsBeforeAbort).toBeGreaterThanOrEqual(1);
      ac.abort();
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      expect(compute.mock.calls.length).toBe(callsBeforeAbort);
    });

    it("is a no-op if the signal is already aborted", () => {
      const compute = vi.fn();
      const ac = new AbortController();
      ac.abort();
      startPositionLoop(compute, ac.signal);
      expect(compute).not.toHaveBeenCalled();
    });
  });
});
