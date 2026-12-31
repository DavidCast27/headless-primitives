import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessSlider } from "./slider.js";

describe("HpSlider", () => {
  let el: HeadlessSlider;

  beforeEach(() => {
    el = document.createElement("hp-slider") as HeadlessSlider;
    document.body.appendChild(el);
  });

  afterEach(() => {
    el.remove();
  });

  // ── Identity ──────────────────────────────────────────────────────────────

  it('sets data-hp-component="slider"', () => {
    expect(el.getAttribute("data-hp-component")).toBe("slider");
  });

  it('sets data-orientation="horizontal" by default', () => {
    expect(el.getAttribute("data-orientation")).toBe("horizontal");
  });

  it("does not set aria-disabled by default", () => {
    expect(el.hasAttribute("aria-disabled")).toBe(false);
  });

  // ── DOM structure ─────────────────────────────────────────────────────────

  it("creates a track element", () => {
    expect(el.querySelector("[data-hp-slider-track]")).not.toBeNull();
  });

  it("creates a range element inside the track", () => {
    const track = el.querySelector("[data-hp-slider-track]")!;
    expect(track.querySelector("[data-hp-slider-range]")).not.toBeNull();
  });

  it("creates a thumb element with role=slider", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb).not.toBeNull();
    expect(thumb.getAttribute("role")).toBe("slider");
  });

  it("sets tabindex=0 on thumb by default", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("tabindex")).toBe("0");
  });

  // ── Defaults ──────────────────────────────────────────────────────────────

  it("has value=0 by default", () => {
    expect(el.value).toBe(0);
  });

  it("has min=0 by default", () => {
    expect(el.min).toBe(0);
  });

  it("has max=100 by default", () => {
    expect(el.max).toBe(100);
  });

  it("has step=1 by default", () => {
    expect(el.step).toBe(1);
  });

  it("has orientation=horizontal by default", () => {
    expect(el.orientation).toBe("horizontal");
  });

  // ── ARIA ──────────────────────────────────────────────────────────────────

  it("sets aria-valuemin on thumb", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuemin")).toBe("0");
  });

  it("sets aria-valuemax on thumb", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuemax")).toBe("100");
  });

  it("sets aria-valuenow on thumb", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuenow")).toBe("0");
  });

  it("sets aria-valuetext on thumb", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuetext")).toBe("0");
  });

  it("sets aria-orientation=horizontal on thumb", () => {
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-orientation")).toBe("horizontal");
  });

  // ── Value property ────────────────────────────────────────────────────────

  it("updates aria-valuenow when value changes", () => {
    el.value = 50;
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuenow")).toBe("50");
  });

  it("clamps value to min", () => {
    el.value = -10;
    expect(el.value).toBe(0);
  });

  it("clamps value to max", () => {
    el.value = 200;
    expect(el.value).toBe(100);
  });

  it("updates CSS custom property --hp-slider-percentage", () => {
    el.value = 50;
    expect(el.style.getPropertyValue("--hp-slider-percentage")).toBe("50%");
  });

  it("sets --hp-slider-percentage to 0% by default", () => {
    expect(el.style.getPropertyValue("--hp-slider-percentage")).toBe("0%");
  });

  // ── Min / Max ─────────────────────────────────────────────────────────────

  it("updates aria-valuemin when min attribute changes", () => {
    el.setAttribute("min", "10");
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuemin")).toBe("10");
  });

  it("updates aria-valuemax when max attribute changes", () => {
    el.setAttribute("max", "200");
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuemax")).toBe("200");
  });

  it("clamps value when min changes to be above current value", () => {
    el.value = 10;
    el.min = 20;
    expect(el.value).toBe(20);
  });

  it("clamps value when max changes to be below current value", () => {
    el.value = 80;
    el.max = 50;
    expect(el.value).toBe(50);
  });

  // Frameworks assign the properties in the order they are written, and Vue clears max by
  // passing through 0.
  it("keeps a value that was assigned before the range that holds it", () => {
    el.value = 150;
    expect(el.value).toBe(100);
    el.max = 200;
    expect(el.value).toBe(150);
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuenow")).toBe("150");
  });

  it("gives the value back when the range holds it again", () => {
    el.value = 80;
    el.max = 50;
    expect(el.value).toBe(50);
    el.max = 100;
    expect(el.value).toBe(80);
    el.min = 90;
    expect(el.value).toBe(90);
    el.min = 0;
    expect(el.value).toBe(80);
  });

  it("moves from the value in range once the user changes it", () => {
    el.value = 80;
    el.max = 50;
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(el.value).toBe(49);
    el.max = 100;
    expect(el.value).toBe(49);
  });

  // The removal of the attribute is what tells a binding that Vue cleared from a real 0.
  describe("max attribute", () => {
    it("has none until the property is set", () => {
      expect(el.hasAttribute("max")).toBe(false);
    });

    it("follows the property", () => {
      el.max = 60;
      expect(el.getAttribute("max")).toBe("60");
      Object.assign(el, { max: null });
      expect(el.hasAttribute("max")).toBe(false);
    });

    it("follows the property set before the element connects", () => {
      const other = document.createElement("hp-slider") as HeadlessSlider;
      other.max = 60;
      other.value = 40;
      document.body.appendChild(other);
      other.max = 0;
      other.removeAttribute("max");
      expect(other.max).toBe(100);
      expect(other.value).toBe(40);
      other.remove();
    });

    it("keeps the text of the author when it is the same number", () => {
      el.setAttribute("max", "2e2");
      expect(el.max).toBe(200);
      expect(el.getAttribute("max")).toBe("2e2");
    });

    // The attribute that the setter writes comes back as an attribute change, which must not
    // assign the property again.
    it("writes the state once for each max that is assigned", () => {
      const observer = new MutationObserver(() => {});
      observer.observe(el.querySelector("[data-hp-slider-thumb]")!, { attributes: true });
      el.max = 60;
      Object.assign(el, { max: null });
      const written = observer.takeRecords().map((record) => record.attributeName);
      observer.disconnect();
      expect(written.filter((name) => name === "aria-valuemax")).toHaveLength(2);
    });
  });

  // ── Percentage ────────────────────────────────────────────────────────────

  it("calculates percentage correctly at midpoint", () => {
    el.value = 50;
    expect(el.percentage).toBe(50);
  });

  it("calculates percentage=0 at min", () => {
    el.value = 0;
    expect(el.percentage).toBe(0);
  });

  it("calculates percentage=100 at max", () => {
    el.value = 100;
    expect(el.percentage).toBe(100);
  });

  it("calculates percentage with custom min/max", () => {
    el.min = 0;
    el.max = 200;
    el.value = 50;
    expect(el.percentage).toBe(25);
  });

  // ── Empty values: React assigns null or undefined to clear a property. Vue assigns 0 to a
  // number property and then removes the attribute ──────

  describe("without a value", () => {
    const thumb = () => el.querySelector("[data-hp-slider-thumb]")!;
    const values = () =>
      ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map((name) => thumb().getAttribute(name));

    beforeEach(() => {
      el.min = 10;
      el.max = 90;
      el.step = 5;
      el.value = 50;
    });

    it.each([null, undefined, "", NaN, "abc"])(
      "restores the default value, kept in range, when value is %j",
      (empty) => {
        Object.assign(el, { value: empty });
        expect(el.value).toBe(10);
        expect(values()).toEqual(["10", "10", "90"]);
        expect(el.getAttribute("data-value")).toBe("10");
        expect(el.style.getPropertyValue("--hp-slider-percentage")).toBe("0%");
      },
    );

    it.each([null, undefined, "", NaN, "abc"])(
      "restores the default min when min is %j",
      (empty) => {
        Object.assign(el, { min: empty });
        expect(el.min).toBe(0);
        expect(values()).toEqual(["0", "50", "90"]);
      },
    );

    it.each([null, undefined, "", NaN, "abc"])(
      "restores the default max when max is %j",
      (empty) => {
        Object.assign(el, { max: empty });
        expect(el.max).toBe(100);
        expect(values()).toEqual(["10", "50", "100"]);
        expect(el.hasAttribute("max")).toBe(false);
      },
    );

    it.each([null, undefined, "", NaN, "abc", 0, -2])(
      "restores the default step when step is %j",
      (empty) => {
        Object.assign(el, { step: empty });
        expect(el.step).toBe(1);
        thumb().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        expect(el.value).toBe(51);
      },
    );

    it("restores the default max the way Vue clears a number property", () => {
      el.max = 0;
      el.removeAttribute("max");
      expect(el.max).toBe(100);
      expect(el.value).toBe(50);
      expect(values()).toEqual(["10", "50", "100"]);
      expect(el.getAttribute("data-value")).toBe("50");
      expect(el.hasAttribute("max")).toBe(false);
    });

    it("restores the other defaults the way Vue clears a number property", () => {
      el.step = 0;
      el.removeAttribute("step");
      el.min = 0;
      el.removeAttribute("min");
      el.value = 0;
      el.removeAttribute("value");
      expect([el.min, el.max, el.step, el.value]).toEqual([0, 90, 1, 0]);
      expect(values()).toEqual(["0", "0", "90"]);
    });

    it("restores the default max when the max attribute is removed or emptied", () => {
      el.removeAttribute("max");
      expect(values()).toEqual(["10", "50", "100"]);
      el.max = 90;
      el.setAttribute("max", "");
      expect(el.max).toBe(100);
      expect(values()).toEqual(["10", "50", "100"]);
    });

    it("keeps 0 as the max", () => {
      el.min = -50;
      el.max = 0;
      el.value = -20;
      expect(el.max).toBe(0);
      expect(values()).toEqual(["-50", "-20", "0"]);
    });

    // React and Vue assign the text of a static attribute as a property.
    it("takes numbers as text", () => {
      Object.assign(el, { min: "20", max: "80", step: "10", value: "40" });
      expect([el.min, el.max, el.step, el.value]).toEqual([20, 80, 10, 40]);
      expect(values()).toEqual(["20", "40", "80"]);
    });

    it.each([null, undefined, ""])("clears the suffix when valueSuffix is %j", (empty) => {
      const output = () => el.querySelector("[data-hp-slider-output]")!.textContent;
      el.showValue = true;
      el.valueSuffix = "%";
      el.value = 50; // the value setter writes aria-valuetext
      expect(thumb().getAttribute("aria-valuetext")).toBe("50%");
      expect(output()).toBe("50%");
      Object.assign(el, { valueSuffix: empty });
      expect(el.valueSuffix).toBe("");
      expect(thumb().getAttribute("aria-valuetext")).toBe("50");
      expect(output()).toBe("50");
    });

    it("keeps aria-valuetext in step with the value-suffix attribute", () => {
      el.setAttribute("value-suffix", "%");
      expect(thumb().getAttribute("aria-valuetext")).toBe("50%");
      el.removeAttribute("value-suffix");
      expect(thumb().getAttribute("aria-valuetext")).toBe("50");
    });

    it.each([null, undefined])("removes the label when label is %s", (empty) => {
      el.label = "Volume";
      expect(thumb().hasAttribute("aria-labelledby")).toBe(true);
      Object.assign(el, { label: empty });
      expect(el.label).toBe("");
      expect(el.querySelector("[data-hp-slider-label]")).toBeNull();
      expect(thumb().hasAttribute("aria-labelledby")).toBe(false);
    });
  });

  // ── Orientation ───────────────────────────────────────────────────────────

  it("sets aria-orientation=vertical on thumb when orientation=vertical", () => {
    el.orientation = "vertical";
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-orientation")).toBe("vertical");
  });

  it("sets data-orientation=vertical on root", () => {
    el.orientation = "vertical";
    expect(el.getAttribute("data-orientation")).toBe("vertical");
  });

  it("falls back to horizontal for invalid orientation", () => {
    // @ts-ignore
    el.orientation = "diagonal";
    expect(el.orientation).toBe("horizontal");
  });

  // ── Disabled ──────────────────────────────────────────────────────────────

  it('sets aria-disabled="true" on root when disabled', () => {
    el.disabled = true;
    expect(el.getAttribute("aria-disabled")).toBe("true");
  });

  it("sets data-disabled=true on root when disabled", () => {
    el.disabled = true;
    expect(el.getAttribute("data-disabled")).toBe("true");
  });

  it('sets tabindex="-1" on thumb when disabled', () => {
    el.disabled = true;
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("tabindex")).toBe("-1");
  });

  it("removes aria-disabled when re-enabled", () => {
    el.disabled = true;
    el.disabled = false;
    expect(el.hasAttribute("aria-disabled")).toBe(false);
  });

  it("reflects disabled attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("disabled", "");
    document.body.appendChild(el2);
    expect(el2.getAttribute("aria-disabled")).toBe("true");
    el2.remove();
  });

  // ── Keyboard — Arrow navigation ───────────────────────────────────────────

  it("increases value by step on ArrowRight", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(el.value).toBe(51);
  });

  it("decreases value by step on ArrowLeft", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(el.value).toBe(49);
  });

  it("increases value by step on ArrowUp", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    expect(el.value).toBe(51);
  });

  it("decreases value by step on ArrowDown", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(el.value).toBe(49);
  });

  it("sets value to min on Home", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(el.value).toBe(0);
  });

  it("sets value to max on End", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(el.value).toBe(100);
  });

  it("increases by 10 steps on PageUp", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "PageUp", bubbles: true }));
    expect(el.value).toBe(60);
  });

  it("decreases by 10 steps on PageDown", () => {
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", bubbles: true }));
    expect(el.value).toBe(40);
  });

  it("does not go below min on ArrowLeft at min", () => {
    el.value = 0;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(el.value).toBe(0);
  });

  it("does not go above max on ArrowRight at max", () => {
    el.value = 100;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(el.value).toBe(100);
  });

  it("ignores keydown when disabled", () => {
    el.value = 50;
    el.disabled = true;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(el.value).toBe(50);
  });

  // ── Step ─────────────────────────────────────────────────────────────────

  it("snaps to step increments", () => {
    el.step = 5;
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(el.value).toBe(55);
  });

  it("reads step attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("step", "0.5");
    document.body.appendChild(el2);
    expect(el2.step).toBe(0.5);
    el2.remove();
  });

  it.each(["0", "-1", "", "abc"])("uses the default step when the attribute is %j", (text) => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("step", text);
    document.body.appendChild(el2);
    expect(el2.step).toBe(1);
    el2.setAttribute("step", "5");
    el2.setAttribute("step", text);
    expect(el2.step).toBe(1);
    el2.remove();
  });

  it("uses the default range when the attributes are empty or not numbers", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("min", "abc");
    el2.setAttribute("max", "");
    el2.setAttribute("value", "abc");
    document.body.appendChild(el2);
    expect([el2.min, el2.max, el2.value]).toEqual([0, 100, 0]);
    const thumb = el2.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.outerHTML).not.toContain("NaN");
    el2.remove();
  });

  // ── Events ────────────────────────────────────────────────────────────────

  it("emits hp-change on keyboard navigation", () => {
    let detail: unknown = null;
    el.addEventListener("hp-change", (e: Event) => {
      detail = (e as CustomEvent).detail;
    });
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(detail).toBeDefined();
    expect((detail as { value: number }).value).toBe(51);
  });

  it("emits hp-input on keyboard navigation", () => {
    let detail: unknown = null;
    el.addEventListener("hp-input", (e: Event) => {
      detail = (e as CustomEvent).detail;
    });
    el.value = 50;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(detail).toBeDefined();
    expect((detail as { value: number }).value).toBe(51);
  });

  it("does not emit hp-change when value does not change", () => {
    let fired = false;
    el.addEventListener("hp-change", () => {
      fired = true;
    });
    el.value = 0;
    const thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
    thumb.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(fired).toBe(false);
  });

  // ── Pointer drag ──────────────────────────────────────────────────────────

  // An infinite value is the end of the range. An infinite limit or step is not a number that
  // the slider can use, so it is the default.
  describe("infinite numbers", () => {
    const thumb = () => el.querySelector("[data-hp-slider-thumb]")!;

    beforeEach(() => {
      el.min = 10;
      el.max = 50;
      el.value = 30;
    });

    it.each([
      [Infinity, 50, "100%"],
      ["Infinity", 50, "100%"],
      [-Infinity, 10, "0%"],
      ["-Infinity", 10, "0%"],
    ])("takes the value %s as the end of the range", (infinite, end, percentage) => {
      Object.assign(el, { value: infinite });
      expect(el.value).toBe(end);
      expect(thumb().getAttribute("aria-valuenow")).toBe(String(end));
      expect(thumb().getAttribute("aria-valuetext")).toBe(String(end));
      expect(el.getAttribute("data-value")).toBe(String(end));
      expect(el.style.getPropertyValue("--hp-slider-percentage")).toBe(percentage);
      expect(el.outerHTML).not.toContain("Infinity");
    });

    it("takes an infinite value attribute as the end of the range", async () => {
      el.setAttribute("value", "Infinity");
      await el.updateComplete;
      expect(el.value).toBe(50);
      el.setAttribute("value", "-Infinity");
      await el.updateComplete;
      expect(el.value).toBe(10);
    });

    it("reads an infinite value attribute when it connects", () => {
      document.body.insertAdjacentHTML(
        "beforeend",
        '<hp-slider id="infinite" value="Infinity" max="50"></hp-slider>',
      );
      const slider = document.getElementById("infinite") as HeadlessSlider;
      expect(slider.value).toBe(50);
      slider.remove();
    });

    it("keeps an infinite value at the end of a range that changes", () => {
      el.value = Infinity;
      el.max = 80;
      expect(el.value).toBe(80);
      el.value = -Infinity;
      el.min = 0;
      expect(el.value).toBe(0);
    });

    it.each([Infinity, -Infinity, "Infinity", "-Infinity"])(
      "restores the default min, max and step when they are %s",
      (infinite) => {
        el.step = 5;
        Object.assign(el, { min: infinite, max: infinite, step: infinite });
        expect([el.min, el.max, el.step]).toEqual([0, 100, 1]);
        expect(thumb().getAttribute("aria-valuemin")).toBe("0");
        expect(thumb().getAttribute("aria-valuemax")).toBe("100");
        expect(el.hasAttribute("max")).toBe(false);
        expect(el.value).toBe(30);
      },
    );
  });

  describe("pointer drag", () => {
    let track: HTMLElement;
    let thumb: HTMLElement;
    let events: string[];

    function pointer(target: EventTarget, type: string, x = 0, init: PointerEventInit = {}) {
      target.dispatchEvent(
        new PointerEvent(type, {
          clientX: x,
          clientY: 5,
          pointerId: 1,
          bubbles: true,
          cancelable: true,
          ...init,
        }),
      );
    }

    beforeEach(() => {
      track = el.querySelector<HTMLElement>("[data-hp-slider-track]")!;
      thumb = el.querySelector<HTMLElement>("[data-hp-slider-thumb]")!;
      // happy-dom has no layout. With this track, `clientX` is the value.
      track.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 10 }) as DOMRect;
      events = [];
      for (const type of ["hp-input", "hp-change"]) {
        el.addEventListener(type, (event) =>
          events.push(`${type}:${(event as CustomEvent<{ value: number }>).detail.value}`),
        );
      }
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("follows the pointer and commits on release", () => {
      pointer(track, "pointerdown", 40);
      expect(events).toEqual(["hp-input:40"]);

      pointer(document, "pointermove", 60);
      expect(events).toEqual(["hp-input:40", "hp-input:60"]);

      pointer(document, "pointerup", 60);
      expect(events).toEqual(["hp-input:40", "hp-input:60", "hp-change:60"]);

      pointer(document, "pointermove", 10);
      expect(el.value).toBe(60);
      expect(events).toHaveLength(3);
    });

    it("keeps following the pointer outside the track", () => {
      pointer(thumb, "pointerdown", 50);
      pointer(document, "pointermove", 500, { clientY: 300 });
      expect(el.value).toBe(100);
      pointer(document, "pointermove", -50, { clientY: -300 });
      expect(el.value).toBe(0);
      pointer(document, "pointerup", -50, { clientY: -300 });
      expect(events).toEqual(["hp-input:50", "hp-input:100", "hp-input:0", "hp-change:0"]);
    });

    it.each([
      ["track", () => track],
      ["thumb", () => thumb],
    ])("captures the pointer on the thumb when the %s is pressed", (_name, pressed) => {
      const capture = vi.spyOn(thumb, "setPointerCapture");
      pointer(pressed(), "pointerdown", 40, { pointerId: 7 });
      expect(capture.mock.calls).toEqual([[7]]);
    });

    it("still drags when the capture throws", () => {
      vi.spyOn(thumb, "setPointerCapture").mockImplementation(() => {
        throw new DOMException("No active pointer", "NotFoundError");
      });
      pointer(track, "pointerdown", 40);
      pointer(document, "pointermove", 60);
      pointer(document, "pointerup", 60);
      expect(events).toEqual(["hp-input:40", "hp-input:60", "hp-change:60"]);
    });

    // The pointer was taken away, so no `pointerup` arrives.
    it("ends the drag and commits once when the capture is lost", () => {
      pointer(track, "pointerdown", 40);
      pointer(document, "pointermove", 60);
      pointer(thumb, "lostpointercapture");
      expect(events).toEqual(["hp-input:40", "hp-input:60", "hp-change:60"]);

      pointer(document, "pointermove", 10);
      pointer(document, "pointerup", 10);
      expect(el.value).toBe(60);
      expect(events).toHaveLength(3);
    });

    // A release in a browser, also over an iframe: `pointerup` on the thumb, then the capture ends.
    it("commits once when the capture is lost after the release", () => {
      pointer(track, "pointerdown", 40);
      pointer(thumb, "pointerup", 40);
      pointer(thumb, "lostpointercapture");
      expect(events).toEqual(["hp-input:40", "hp-change:40"]);
    });

    it("keeps dragging when another capture is lost", () => {
      pointer(track, "pointerdown", 40);
      pointer(thumb, "lostpointercapture", 0, { pointerId: 2 });
      // Touch captures the pressed element first, which loses the pointer to the thumb.
      pointer(el.querySelector("[data-hp-slider-range]")!, "lostpointercapture");
      pointer(track, "lostpointercapture");

      pointer(document, "pointermove", 60);
      expect(events).toEqual(["hp-input:40", "hp-input:60"]);
    });

    it("drags again after the capture was lost", () => {
      pointer(track, "pointerdown", 40);
      pointer(thumb, "lostpointercapture");
      pointer(track, "pointerdown", 20);
      pointer(document, "pointermove", 30);
      pointer(document, "pointerup", 30);
      expect(events).toEqual([
        "hp-input:40",
        "hp-change:40",
        "hp-input:20",
        "hp-input:30",
        "hp-change:30",
      ]);
    });

    it("commits once on pointercancel", () => {
      pointer(track, "pointerdown", 40);
      pointer(thumb, "pointercancel");
      pointer(thumb, "lostpointercapture");
      expect(events).toEqual(["hp-input:40", "hp-change:40"]);

      pointer(document, "pointermove", 10);
      expect(el.value).toBe(40);
      expect(events).toHaveLength(2);
    });

    // A second finger anywhere on the page, or a touch during a mouse drag.
    it("ignores the moves, releases and cancels of other pointers", () => {
      pointer(thumb, "pointerdown", 20);
      pointer(document, "pointermove", 80, { pointerId: 2 });
      expect(el.value).toBe(20);
      pointer(document, "pointerup", 80, { pointerId: 2 });
      pointer(document, "pointercancel", 80, { pointerId: 3 });
      expect(events).toEqual(["hp-input:20"]);

      pointer(document, "pointermove", 30);
      pointer(document, "pointerup", 30);
      expect(events).toEqual(["hp-input:20", "hp-input:30", "hp-change:30"]);
    });

    it("ignores another pointer that presses the slider during a drag", () => {
      const capture = vi.spyOn(thumb, "setPointerCapture");
      pointer(thumb, "pointerdown", 20);
      pointer(track, "pointerdown", 80, { pointerId: 2 });
      pointer(document, "pointermove", 70, { pointerId: 2 });
      pointer(document, "pointerup", 70, { pointerId: 2 });
      expect(capture.mock.calls).toEqual([[1]]);
      expect(events).toEqual(["hp-input:20"]);

      pointer(document, "pointermove", 30);
      pointer(document, "pointerup", 30);
      expect(events).toEqual(["hp-input:20", "hp-input:30", "hp-change:30"]);
    });

    describe.each([
      ["property", () => (el.disabled = true), () => (el.disabled = false)],
      ["attribute", () => el.setAttribute("disabled", ""), () => el.removeAttribute("disabled")],
    ])("disabled through the %s during a drag", (_name, disable, enable) => {
      it("ends the drag and commits the value it reached", () => {
        const release = vi.spyOn(thumb, "releasePointerCapture");
        const targets = [document, thumb].map((target) => ({
          added: vi.spyOn(target, "addEventListener"),
          removed: vi.spyOn(target, "removeEventListener"),
        }));
        let disabledOnCommit: boolean | null = null;
        el.addEventListener("hp-change", () => (disabledOnCommit = el.disabled));

        pointer(thumb, "pointerdown", 20, { pointerId: 7 });
        pointer(document, "pointermove", 40, { pointerId: 7 });
        disable();

        expect(events).toEqual(["hp-input:20", "hp-input:40", "hp-change:40"]);
        expect(disabledOnCommit).toBe(false);
        expect(el.disabled).toBe(true);
        expect(release.mock.calls).toEqual([[7]]);
        for (const { added, removed } of targets) {
          expect(added).toHaveBeenCalled();
          for (const [type, listener] of added.mock.calls) {
            expect(removed).toHaveBeenCalledWith(type, listener);
          }
        }

        pointer(document, "pointermove", 70, { pointerId: 7 });
        pointer(thumb, "lostpointercapture", 0, { pointerId: 7 });
        pointer(document, "pointerup", 70, { pointerId: 7 });
        expect(el.value).toBe(40);
        expect(events).toHaveLength(3);
      });

      it("does not resume the drag when it is enabled again", () => {
        pointer(thumb, "pointerdown", 20);
        pointer(document, "pointermove", 40);
        disable();
        enable();

        pointer(document, "pointermove", 70);
        pointer(document, "pointerup", 70);
        expect(el.value).toBe(40);
        expect(events).toEqual(["hp-input:20", "hp-input:40", "hp-change:40"]);

        pointer(track, "pointerdown", 60);
        pointer(document, "pointerup", 60);
        expect(events.slice(3)).toEqual(["hp-input:60", "hp-change:60"]);
      });

      /** Whether the slider was disabled each time it emitted. */
      function disabledWhenEmitting() {
        const seen: boolean[] = [];
        for (const type of ["hp-input", "hp-change"]) {
          el.addEventListener(type, () => seen.push(el.disabled));
        }
        return seen;
      }

      function expectNoDragLeft(length: number) {
        const value = el.value;
        pointer(document, "pointermove", 30);
        pointer(thumb, "lostpointercapture");
        pointer(document, "pointerup", 30);
        expect(el.value).toBe(value);
        expect(events).toHaveLength(length);
      }

      // The press emits `hp-input` itself: the drag it starts has to end with that listener.
      it("does not drag when an hp-input listener disables it on the press", () => {
        const seen = disabledWhenEmitting();
        const capture = vi.spyOn(thumb, "setPointerCapture");
        const release = vi.spyOn(thumb, "releasePointerCapture");
        const targets = [document, thumb].map((target) => ({
          added: vi.spyOn(target, "addEventListener"),
          removed: vi.spyOn(target, "removeEventListener"),
        }));
        el.addEventListener("hp-input", () => disable(), { once: true });

        pointer(track, "pointerdown", 100, { pointerId: 7 });

        expect(events).toEqual(["hp-input:100", "hp-change:100"]);
        expect(seen).toEqual([false, false]);
        expect(el.disabled).toBe(true);
        expect(document.activeElement).not.toBe(thumb);
        expect(capture.mock.calls).toEqual(release.mock.calls);
        for (const { added, removed } of targets) {
          for (const [type, listener] of added.mock.calls) {
            expect(removed).toHaveBeenCalledWith(type, listener);
          }
        }
        expectNoDragLeft(2);
      });

      it("ends the drag when an hp-input listener disables it on a move", () => {
        const seen = disabledWhenEmitting();
        el.addEventListener("hp-input", () => {
          if (el.value === 100) disable();
        });

        pointer(thumb, "pointerdown", 20);
        pointer(document, "pointermove", 100);

        expect(events).toEqual(["hp-input:20", "hp-input:100", "hp-change:100"]);
        expect(seen).toEqual([false, false, false]);
        expect(el.disabled).toBe(true);
        expectNoDragLeft(3);
      });

      it("does not drag when a focus listener disables it on the press", () => {
        const seen = disabledWhenEmitting();
        thumb.addEventListener("focus", () => disable());

        pointer(track, "pointerdown", 40);

        expect(events).toEqual(["hp-input:40", "hp-change:40"]);
        expect(seen).toEqual([false, false]);
        expect(el.disabled).toBe(true);
        expectNoDragLeft(2);
      });

      it("does not drag when a pointerdown listener disables it before the press arrives", () => {
        el.value = 20;
        const listen = vi.spyOn(document, "addEventListener");
        el.addEventListener("pointerdown", () => disable(), { capture: true });

        pointer(track, "pointerdown", 40);

        expect(listen).not.toHaveBeenCalled();
        expect(el.value).toBe(20);
        expectNoDragLeft(0);
      });
    });

    it("focuses the thumb on the press", () => {
      pointer(track, "pointerdown", 40);
      expect(document.activeElement).toBe(thumb);
    });

    it("emits nothing when it is disabled without a drag", () => {
      el.value = 20;
      const release = vi.spyOn(thumb, "releasePointerCapture");
      el.disabled = true;
      el.disabled = false;
      el.setAttribute("disabled", "");
      expect(release).not.toHaveBeenCalled();
      expect(events).toEqual([]);
    });

    it("still ends the drag when releasing the capture throws", () => {
      vi.spyOn(thumb, "releasePointerCapture").mockImplementation(() => {
        throw new DOMException("No active pointer", "NotFoundError");
      });
      pointer(track, "pointerdown", 40);
      el.disabled = true;
      expect(el.disabled).toBe(true);
      expect(events).toEqual(["hp-input:40", "hp-change:40"]);
    });

    it("does not start a drag when disabled", () => {
      el.value = 20;
      el.disabled = true;
      const capture = vi.spyOn(thumb, "setPointerCapture");
      const listen = vi.spyOn(document, "addEventListener");

      pointer(track, "pointerdown", 40);
      pointer(thumb, "pointerdown", 40);
      pointer(document, "pointermove", 60);
      pointer(thumb, "lostpointercapture");
      pointer(document, "pointerup", 60);

      expect(capture).not.toHaveBeenCalled();
      expect(listen).not.toHaveBeenCalled();
      expect(el.value).toBe(20);
      expect(events).toEqual([]);
    });

    it("leaves no listeners behind when it is removed during a drag", () => {
      const targets = [document, thumb].map((target) => ({
        added: vi.spyOn(target, "addEventListener"),
        removed: vi.spyOn(target, "removeEventListener"),
      }));

      pointer(track, "pointerdown", 40);
      el.remove();

      const listened = targets.flatMap(({ added }) => added.mock.calls.map(([type]) => type));
      expect(listened.sort()).toEqual([
        "lostpointercapture",
        "pointercancel",
        "pointermove",
        "pointerup",
      ]);
      for (const { added, removed } of targets) {
        for (const [type, listener] of added.mock.calls) {
          expect(removed).toHaveBeenCalledWith(type, listener);
        }
      }

      pointer(document, "pointermove", 60);
      pointer(thumb, "lostpointercapture");
      pointer(document, "pointerup", 60);
      expect(el.value).toBe(40);
      expect(events).toEqual(["hp-input:40"]);
    });

    // A value that was assigned comes back when the range holds it again. One that the user
    // chose does not: the value that `hp-change` reported is the value from then on.
    describe("when the range changes while the user moves the value", () => {
      const key = (name: string) =>
        thumb.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));

      it("keeps the value of a release inside a range that shrank during the drag", () => {
        el.value = 50;
        pointer(thumb, "pointerdown", 50);
        pointer(document, "pointermove", 80);
        el.max = 60;
        pointer(document, "pointerup", 80);
        expect(events.at(-1)).toBe("hp-change:60");

        el.max = 100;
        expect(el.value).toBe(60);
        expect(thumb.getAttribute("aria-valuenow")).toBe("60");
      });

      it("keeps the value of a drag that losing the pointer ended", () => {
        pointer(thumb, "pointerdown", 80);
        el.max = 60;
        pointer(thumb, "lostpointercapture");
        expect(events.at(-1)).toBe("hp-change:60");

        el.max = 100;
        expect(el.value).toBe(60);
      });

      it("keeps the value of a drag that disabling the slider ended", () => {
        pointer(thumb, "pointerdown", 90);
        el.max = 70;
        el.disabled = true;
        expect(events.at(-1)).toBe("hp-change:70");

        el.max = 100;
        expect(el.value).toBe(70);
      });

      it("keeps the value of a press on the track", () => {
        el.value = 80;
        el.max = 60;
        pointer(track, "pointerdown", 100);
        pointer(document, "pointerup", 100);
        expect(events).toEqual(["hp-input:60", "hp-change:60"]);

        el.max = 100;
        expect(el.value).toBe(60);
      });

      it("keeps the value that a key moved", () => {
        el.value = 80;
        el.max = 60;
        key("ArrowLeft");
        expect(events).toEqual(["hp-input:59", "hp-change:59"]);

        el.max = 100;
        expect(el.value).toBe(59);
      });

      it.each(["ArrowRight", "End", "PageUp"])(
        "keeps the value at the end of the range when %s cannot move it",
        (name) => {
          el.value = 80;
          el.max = 60;
          key(name);
          expect(events).toEqual([]);

          el.max = 100;
          expect(el.value).toBe(60);
        },
      );

      it("still brings back a value that was assigned and that the user did not move", () => {
        el.value = 80;
        el.max = 60;
        key("Tab");
        el.max = 100;
        expect(el.value).toBe(80);
      });
    });
  });

  // ── DOM structure — rail ──────────────────────────────────────────────────

  it("creates a rail element wrapping track and thumb", () => {
    const rail = el.querySelector("[data-hp-slider-rail]")!;
    expect(rail).not.toBeNull();
    expect(rail.querySelector("[data-hp-slider-track]")).not.toBeNull();
    expect(rail.querySelector("[data-hp-slider-thumb]")).not.toBeNull();
  });

  // ── Label ─────────────────────────────────────────────────────────────────

  it("does not create header by default", () => {
    expect(el.querySelector("[data-hp-slider-header]")).toBeNull();
  });

  it("creates header with label when label attribute is set", () => {
    el.setAttribute("label", "Volume");
    const header = el.querySelector("[data-hp-slider-header]")!;
    expect(header).not.toBeNull();
    const labelEl = header.querySelector("[data-hp-slider-label]")!;
    expect(labelEl.textContent).toBe("Volume");
  });

  it("creates header with output when show-value is set", () => {
    el.setAttribute("show-value", "");
    const header = el.querySelector("[data-hp-slider-header]")!;
    expect(header).not.toBeNull();
    const output = header.querySelector("[data-hp-slider-output]")!;
    expect(output).not.toBeNull();
  });

  it("output shows current value", () => {
    el.setAttribute("show-value", "");
    el.value = 42;
    const output = el.querySelector("[data-hp-slider-output]")!;
    expect(output.textContent).toBe("42");
  });

  it("output appends value-suffix", () => {
    el.setAttribute("show-value", "");
    el.setAttribute("value-suffix", "%");
    el.value = 60;
    const output = el.querySelector("[data-hp-slider-output]")!;
    expect(output.textContent).toBe("60%");
  });

  it("aria-valuetext includes value-suffix", () => {
    el.setAttribute("show-value", "");
    el.setAttribute("value-suffix", "%");
    el.value = 60;
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-valuetext")).toBe("60%");
  });

  it("sets aria-labelledby on thumb when label is set", () => {
    el.setAttribute("label", "Brightness");
    const thumb = el.querySelector("[data-hp-slider-thumb]")!;
    expect(thumb.getAttribute("aria-labelledby")).toBeTruthy();
  });

  it("removes header when label and show-value are both removed", () => {
    el.setAttribute("label", "Volume");
    el.setAttribute("show-value", "");
    el.removeAttribute("label");
    el.removeAttribute("show-value");
    expect(el.querySelector("[data-hp-slider-header]")).toBeNull();
  });

  it("reads label attribute from DOM on connect", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("label", "Bass");
    document.body.appendChild(el2);
    expect(el2.querySelector("[data-hp-slider-label]")?.textContent).toBe("Bass");
    el2.remove();
  });

  it("reads show-value attribute from DOM on connect", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("show-value", "");
    el2.setAttribute("value-suffix", "px");
    el2.setAttribute("value", "30");
    document.body.appendChild(el2);
    expect(el2.querySelector("[data-hp-slider-output]")?.textContent).toBe("30px");
    el2.remove();
  });

  // ── Attribute reflection ──────────────────────────────────────────────────

  it("reads value attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("value", "75");
    document.body.appendChild(el2);
    expect(el2.value).toBe(75);
    el2.remove();
  });

  it("reads min attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("min", "10");
    el2.setAttribute("value", "50");
    document.body.appendChild(el2);
    expect(el2.min).toBe(10);
    expect(el2.value).toBe(50);
    el2.remove();
  });

  it("reads max attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("max", "200");
    document.body.appendChild(el2);
    expect(el2.max).toBe(200);
    el2.remove();
  });

  it("reads orientation attribute from DOM", () => {
    const el2 = document.createElement("hp-slider") as HeadlessSlider;
    el2.setAttribute("orientation", "vertical");
    document.body.appendChild(el2);
    expect(el2.orientation).toBe("vertical");
    el2.remove();
  });
});

describe("HpSlider moved or cloned", () => {
  const PARTS = ["rail", "track", "range", "thumb", "header", "label", "output"];

  let origin: HTMLElement;
  let target: HTMLElement;
  let slider: HeadlessSlider;

  /** Connects the elements after their children exist, as a browser does and happy-dom does not. */
  const setMarkup = (parent: Element, html: string) => {
    const template = document.createElement("template");
    template.innerHTML = html;
    parent.replaceChildren(template.content.cloneNode(true));
  };

  /** happy-dom runs no callbacks for `append()` alone when the element is in the document. */
  const move = (element: Element, parent: Element) => {
    element.remove();
    parent.append(element);
  };

  beforeEach(() => {
    setMarkup(
      document.body,
      `<div><hp-slider value="40" label="Volume" show-value value-suffix="%"></hp-slider></div>
      <div></div>`,
    );
    [origin, target] = Array.from(document.body.children) as HTMLElement[];
    slider = origin.querySelector("hp-slider")!;
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`[data-hp-slider-${name}]`)!;

  const expectOneSet = (root: Element) => {
    for (const name of PARTS) {
      expect(root.querySelectorAll(`[data-hp-slider-${name}]`), name).toHaveLength(1);
    }
  };

  const expectValue = (root: HeadlessSlider, value: number) => {
    expect(root.value).toBe(value);
    expect(part(root, "thumb").getAttribute("aria-valuenow")).toBe(String(value));
    expect(part(root, "output").textContent).toBe(`${value}%`);
  };

  const press = (root: Element, key: string) =>
    part(root, "thumb").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

  const COPIES: [string, (original: HeadlessSlider) => void][] = [
    ["cloneNode", (original) => target.append(original.cloneNode(true))],
    ["innerHTML", (original) => setMarkup(target, original.outerHTML)],
  ];

  it("keeps its parts and its value when it is moved", () => {
    const rail = part(slider, "rail");
    press(slider, "ArrowRight");
    move(slider, target);
    move(slider, origin);
    expectOneSet(slider);
    expect(part(slider, "rail")).toBe(rail);
    expectValue(slider, 41);
  });

  it("moves one step for each key after it is removed and added again", () => {
    for (let i = 0; i < 3; i++) {
      slider.remove();
      target.append(slider);
    }
    const changes: number[] = [];
    slider.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
    press(slider, "ArrowRight");
    expect(changes).toEqual([41]);
    expectValue(slider, 41);
  });

  it("applies what changed while it was removed", () => {
    slider.remove();
    slider.value = 70;
    slider.label = "";
    slider.setAttribute("min", "10");
    target.append(slider);
    expectValue(slider, 70);
    expect(part(slider, "thumb").getAttribute("aria-valuemin")).toBe("10");
    expect(part(slider, "label")).toBeNull();
  });

  it("builds its parts again when they were deleted", () => {
    slider.replaceChildren();
    move(slider, target);
    expectOneSet(slider);
    expect(part(slider, "thumb").getAttribute("aria-labelledby")).toBe(part(slider, "label").id);
  });

  it.each(COPIES)("has one set of parts that work in a copy made with %s", (_, copyInto) => {
    press(slider, "End");
    copyInto(slider);
    const copy = target.querySelector<HeadlessSlider>("hp-slider")!;
    expectOneSet(copy);
    expectValue(copy, 40);
    press(copy, "ArrowRight");
    expectValue(copy, 41);
    expectValue(slider, 100);
  });

  it.each(COPIES)("gives its own id to the label of a copy made with %s", (_, copyInto) => {
    copyInto(slider);
    const label = part(target, "label");
    expect(label.id).not.toBe(part(slider, "label").id);
    expect(part(target, "thumb").getAttribute("aria-labelledby")).toBe(label.id);
  });

  it("does not keep in a copy that a fieldset disabled the original", () => {
    const thumb = part(slider, "thumb");
    thumb.setAttribute("aria-disabled", "true");
    thumb.setAttribute("data-hp-fieldset-disabled", "aria-disabled");
    target.append(slider.cloneNode(true));
    expect(part(target, "thumb").hasAttribute("aria-disabled")).toBe(false);
    expect(part(target, "thumb").hasAttribute("data-hp-fieldset-disabled")).toBe(false);
    move(slider, target);
    expect(thumb.getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps in a copy the aria-disabled that the author wrote on the thumb", () => {
    part(slider, "thumb").setAttribute("aria-disabled", "true");
    target.append(slider.cloneNode(true));
    expect(part(target, "thumb").getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps an id that the author gave to the label in a copy", () => {
    part(slider, "label").id = "volume";
    part(slider, "thumb").setAttribute("aria-labelledby", "volume");
    target.append(slider.cloneNode(true));
    expect(part(target, "label").id).toBe("volume");
    expect(part(target, "thumb").getAttribute("aria-labelledby")).toBe("volume");
  });

  it("keeps the nodes and the name that the author wrote", () => {
    slider.removeAttribute("label");
    slider.append(document.createElement("b"));
    part(slider, "thumb").setAttribute("aria-labelledby", "mine");
    move(slider, target);
    target.append(slider.cloneNode(true));
    expect(target.children).toHaveLength(2);
    for (const each of target.children) {
      expect(each.querySelectorAll("b")).toHaveLength(1);
      expect(each.querySelectorAll("[role=slider]")).toHaveLength(1);
      expect(part(each, "thumb").getAttribute("aria-labelledby")).toBe("mine");
    }
  });
});
