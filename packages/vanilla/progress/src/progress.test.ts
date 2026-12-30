import { describe, it, expect, beforeEach } from "vitest";
import "./index.js";
import type { HeadlessProgress } from "./progress.js";

describe("hp-progress", () => {
  let progress: HeadlessProgress;

  beforeEach(() => {
    document.body.innerHTML = '<hp-progress id="test-progress"></hp-progress>';
    progress = document.getElementById("test-progress") as HeadlessProgress;
  });

  it('should have role="progressbar" and default ARIA attributes', () => {
    expect(progress.getAttribute("role")).toBe("progressbar");
    expect(progress.getAttribute("aria-valuemin")).toBe("0");
    expect(progress.getAttribute("aria-valuemax")).toBe("100");
    expect(progress.hasAttribute("aria-valuenow")).toBe(false);
  });

  it("should update aria-valuenow when value is set", () => {
    progress.value = 50;
    expect(progress.getAttribute("aria-valuenow")).toBe("50");
    expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("50%");
  });

  it("should handle custom min and max", () => {
    progress.min = 50;
    progress.max = 150;
    progress.value = 100;

    expect(progress.getAttribute("aria-valuemin")).toBe("50");
    expect(progress.getAttribute("aria-valuemax")).toBe("150");
    expect(progress.getAttribute("aria-valuenow")).toBe("100");
    // (100 - 50) / (150 - 50) = 50/100 = 50%
    expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("50%");
  });

  it("should clamp value within min and max for percentage calculation", () => {
    progress.value = 200;
    expect(progress.percentage).toBe(100);

    progress.value = -10;
    expect(progress.percentage).toBe(0);
  });

  it("should handle indeterminate state (null value)", () => {
    progress.value = 50;
    expect(progress.hasAttribute("aria-valuenow")).toBe(true);

    progress.value = null;
    expect(progress.hasAttribute("aria-valuenow")).toBe(false);
    expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("");
  });

  // React assigns null or undefined to clear a property. Vue assigns 0 to a number property and
  // then removes the attribute.
  describe("without a value", () => {
    beforeEach(() => {
      progress.min = 10;
      progress.max = 90;
      progress.value = 50;
    });

    function expectIndeterminate() {
      expect(progress.value).toBeNull();
      expect(progress.hasAttribute("aria-valuenow")).toBe(false);
      expect(progress.getAttribute("data-state")).toBe("indeterminate");
      expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("");
      expect(progress.hasAttribute("value")).toBe(false);
    }

    it.each([null, undefined, "", NaN, "abc"])("is indeterminate when value is %j", (empty) => {
      expect(progress.getAttribute("data-state")).toBe("determinate");
      Object.assign(progress, { value: empty });
      expectIndeterminate();
    });

    it("is indeterminate the way Vue clears a number property", () => {
      progress.value = 0;
      progress.removeAttribute("value");
      expectIndeterminate();
    });

    it("is indeterminate the way Vue clears a number property that was 0", () => {
      progress.value = 0;
      expect(progress.getAttribute("data-state")).toBe("determinate");
      progress.value = 0;
      progress.removeAttribute("value");
      expectIndeterminate();
    });

    it("is indeterminate when the value attribute is removed or emptied", () => {
      progress.removeAttribute("value");
      expectIndeterminate();
      progress.value = 50;
      progress.setAttribute("value", "");
      expect(progress.value).toBeNull();
      expect(progress.hasAttribute("aria-valuenow")).toBe(false);
      expect(progress.getAttribute("data-state")).toBe("indeterminate");
    });

    it("keeps 0 as a value", () => {
      progress.value = 0;
      expect(progress.value).toBe(0);
      expect(progress.getAttribute("aria-valuenow")).toBe("0");
      expect(progress.getAttribute("data-state")).toBe("determinate");
    });

    it("restores the default max the way Vue clears a number property", () => {
      progress.max = 0;
      progress.removeAttribute("max");
      expect(progress.max).toBe(100);
      expect(progress.getAttribute("aria-valuemax")).toBe("100");
      expect(progress.hasAttribute("max")).toBe(false);
      expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe(
        `${(40 / 90) * 100}%`,
      );
    });

    it("restores the default max when the max attribute is emptied", () => {
      progress.setAttribute("max", "");
      expect(progress.max).toBe(100);
      expect(progress.getAttribute("aria-valuemax")).toBe("100");
    });

    it("keeps 0 as the max", () => {
      progress.min = -50;
      progress.max = 0;
      expect(progress.max).toBe(0);
      expect(progress.getAttribute("aria-valuemax")).toBe("0");
    });

    it("keeps the default min the way Vue clears a number property", () => {
      progress.min = 0;
      progress.removeAttribute("min");
      expect(progress.min).toBe(0);
      expect(progress.getAttribute("aria-valuemin")).toBe("0");
    });

    it.each([null, undefined, "", NaN, "abc"])(
      "restores the default min when min is %j",
      (empty) => {
        Object.assign(progress, { min: empty });
        expect(progress.min).toBe(0);
        expect(progress.getAttribute("aria-valuemin")).toBe("0");
        expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe(
          `${(50 / 90) * 100}%`,
        );
      },
    );

    it.each([null, undefined, "", NaN, "abc"])(
      "restores the default max when max is %j",
      (empty) => {
        Object.assign(progress, { max: empty });
        expect(progress.max).toBe(100);
        expect(progress.getAttribute("aria-valuemax")).toBe("100");
        expect(progress.hasAttribute("max")).toBe(false);
        expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe(
          `${(40 / 90) * 100}%`,
        );
      },
    );

    it("restores the defaults when the min and max attributes are removed", () => {
      progress.setAttribute("min", "20");
      progress.setAttribute("max", "80");
      progress.removeAttribute("min");
      progress.removeAttribute("max");
      expect(progress.getAttribute("aria-valuemin")).toBe("0");
      expect(progress.getAttribute("aria-valuemax")).toBe("100");
    });
  });

  // React and Vue assign the text of a static attribute as a property.
  // An infinite value is the end of the range, which is a number that can be announced. An
  // infinite limit is not one that the bar can use, so it is the default.
  describe("infinite numbers", () => {
    const percentage = () => progress.style.getPropertyValue("--hp-progress-percentage");

    beforeEach(() => {
      progress.min = 10;
      progress.max = 50;
    });

    it.each([Infinity, "Infinity"])("is complete when value is %s", (infinite) => {
      Object.assign(progress, { value: infinite });
      expect(progress.getAttribute("data-state")).toBe("determinate");
      expect(progress.getAttribute("aria-valuenow")).toBe("50");
      expect(progress.percentage).toBe(100);
      expect(percentage()).toBe("100%");
    });

    it.each([-Infinity, "-Infinity"])("is at the start when value is %s", (infinite) => {
      Object.assign(progress, { value: infinite });
      expect(progress.getAttribute("data-state")).toBe("determinate");
      expect(progress.getAttribute("aria-valuenow")).toBe("10");
      expect(progress.percentage).toBe(0);
      expect(percentage()).toBe("0%");
    });

    it("is complete when the value attribute is infinite", async () => {
      progress.setAttribute("value", "Infinity");
      await progress.updateComplete;
      expect(progress.getAttribute("data-state")).toBe("determinate");
      expect(progress.getAttribute("aria-valuenow")).toBe("50");
    });

    it("stays at the end of a range that changes", () => {
      progress.value = Infinity;
      progress.max = 80;
      expect(progress.getAttribute("aria-valuenow")).toBe("80");
      progress.value = -Infinity;
      progress.min = 5;
      expect(progress.getAttribute("aria-valuenow")).toBe("5");
    });

    it("is indeterminate again the way Vue clears a number property", () => {
      progress.value = Infinity;
      progress.value = 0;
      progress.removeAttribute("value");
      expect(progress.value).toBeNull();
      expect(progress.getAttribute("data-state")).toBe("indeterminate");
      expect(progress.hasAttribute("aria-valuenow")).toBe(false);
    });

    it.each([Infinity, -Infinity, "Infinity", "-Infinity"])(
      "restores the default min and max when they are %s",
      (infinite) => {
        Object.assign(progress, { min: infinite, max: infinite });
        expect([progress.min, progress.max]).toEqual([0, 100]);
        expect(progress.getAttribute("aria-valuemin")).toBe("0");
        expect(progress.getAttribute("aria-valuemax")).toBe("100");
        expect(progress.hasAttribute("max")).toBe(false);
      },
    );
  });

  it("takes numbers as text", () => {
    Object.assign(progress, { min: "20", max: "80", value: "50" });
    expect([progress.min, progress.max, progress.value]).toEqual([20, 80, 50]);
    expect(progress.getAttribute("aria-valuemin")).toBe("20");
    expect(progress.getAttribute("aria-valuemax")).toBe("80");
    expect(progress.getAttribute("aria-valuenow")).toBe("50");
    expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("50%");
  });

  // The removal of the attribute is what tells a binding that Vue cleared from a real 0.
  describe("value and max attributes", () => {
    it("has none until the properties are set", () => {
      expect(progress.hasAttribute("value")).toBe(false);
      expect(progress.hasAttribute("max")).toBe(false);
    });

    it("follow the properties", () => {
      progress.value = 30;
      progress.max = 60;
      expect(progress.getAttribute("value")).toBe("30");
      expect(progress.getAttribute("max")).toBe("60");
      progress.value = 0;
      expect(progress.getAttribute("value")).toBe("0");
      progress.setValue(null);
      Object.assign(progress, { max: undefined });
      expect(progress.hasAttribute("value")).toBe(false);
      expect(progress.hasAttribute("max")).toBe(false);
    });

    it("follow the properties set before the element connects", () => {
      const other = document.createElement("hp-progress") as HeadlessProgress;
      other.value = 30;
      other.max = 60;
      document.body.appendChild(other);
      other.value = 0;
      other.removeAttribute("value");
      other.max = 0;
      other.removeAttribute("max");
      expect(other.value).toBeNull();
      expect(other.max).toBe(100);
      expect(other.getAttribute("data-state")).toBe("indeterminate");
      expect(other.getAttribute("aria-valuemax")).toBe("100");
    });

    it("keep the text of the author when it is the same number", () => {
      progress.setAttribute("value", "5e1");
      expect(progress.value).toBe(50);
      expect(progress.getAttribute("value")).toBe("5e1");
    });

    // The attribute that the setter writes comes back as an attribute change, which must not
    // assign the property again.
    it("write the state once for each property that is assigned", () => {
      const observer = new MutationObserver(() => {});
      observer.observe(progress, { attributes: true });
      progress.value = 30;
      progress.max = 60;
      progress.value = null;
      const written = observer.takeRecords().map((record) => record.attributeName);
      observer.disconnect();
      expect(written.filter((name) => name === "aria-valuemax")).toHaveLength(3);
    });
  });
});
