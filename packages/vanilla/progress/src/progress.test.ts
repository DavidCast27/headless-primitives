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

  // React assigns null or undefined to clear a property.
  describe("without a value", () => {
    beforeEach(() => {
      progress.min = 10;
      progress.max = 90;
      progress.value = 50;
    });

    it("is indeterminate when value is undefined", () => {
      expect(progress.getAttribute("data-state")).toBe("determinate");
      Object.assign(progress, { value: undefined });
      expect(progress.value).toBeNull();
      expect(progress.hasAttribute("aria-valuenow")).toBe(false);
      expect(progress.getAttribute("data-state")).toBe("indeterminate");
      expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe("");
    });

    it.each([null, undefined])("restores the default min when min is %s", (empty) => {
      Object.assign(progress, { min: empty });
      expect(progress.min).toBe(0);
      expect(progress.getAttribute("aria-valuemin")).toBe("0");
      expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe(
        `${(50 / 90) * 100}%`,
      );
    });

    it.each([null, undefined])("restores the default max when max is %s", (empty) => {
      Object.assign(progress, { max: empty });
      expect(progress.max).toBe(100);
      expect(progress.getAttribute("aria-valuemax")).toBe("100");
      expect(progress.style.getPropertyValue("--hp-progress-percentage")).toBe(
        `${(40 / 90) * 100}%`,
      );
    });

    it("restores the defaults when the min and max attributes are removed", () => {
      progress.setAttribute("min", "20");
      progress.setAttribute("max", "80");
      progress.removeAttribute("min");
      progress.removeAttribute("max");
      expect(progress.getAttribute("aria-valuemin")).toBe("0");
      expect(progress.getAttribute("aria-valuemax")).toBe("100");
    });
  });
});
