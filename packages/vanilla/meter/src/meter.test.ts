import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessMeter } from "./meter.js";

const render = (attributes = ""): HeadlessMeter => {
  document.body.innerHTML = `
    <hp-meter ${attributes}>
      <hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track>
    </hp-meter>`;
  return document.querySelector("hp-meter") as HeadlessMeter;
};

const range = (el: Element) => el.getAttribute("data-range");
const percentage = (el: HTMLElement) => el.style.getPropertyValue("--hp-meter-percentage");
const aria = (el: Element) => [
  el.getAttribute("aria-valuemin"),
  el.getAttribute("aria-valuemax"),
  el.getAttribute("aria-valuenow"),
];

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-meter", () => {
  let meter: HeadlessMeter;

  beforeEach(() => {
    meter = render();
  });

  it("sets role, data-hp-component and default ARIA values", () => {
    expect(meter.getAttribute("role")).toBe("meter");
    expect(meter.getAttribute("data-hp-component")).toBe("meter");
    expect(aria(meter)).toEqual(["0", "100", "0"]);
    expect(range(meter)).toBe("optimum");
    expect(percentage(meter)).toBe("0%");
  });

  it("syncs ARIA values and fill percentage from properties", () => {
    meter.min = 50;
    meter.max = 150;
    meter.value = 125;
    expect(aria(meter)).toEqual(["50", "150", "125"]);
    expect(percentage(meter)).toBe("75%");
  });

  it("syncs from attribute changes", () => {
    meter.setAttribute("value", "40");
    expect(meter.value).toBe(40);
    expect(percentage(meter)).toBe("40%");

    meter.removeAttribute("value");
    expect(meter.value).toBe(0);
    expect(percentage(meter)).toBe("0%");
  });

  it("accepts numeric strings assigned as properties", () => {
    (meter as unknown as { value: string }).value = "30";
    expect(meter.value).toBe(30);
    expect(meter.getAttribute("aria-valuenow")).toBe("30");
  });

  it("clamps the value into the range", () => {
    meter.value = 200;
    expect(meter.getAttribute("aria-valuenow")).toBe("100");
    expect(meter.percentage).toBe(100);

    meter.value = -10;
    expect(meter.getAttribute("aria-valuenow")).toBe("0");
    expect(meter.percentage).toBe(0);
  });

  it("re-syncs when only min changes", () => {
    const meter = render('value="60"');
    meter.min = 20;
    expect(meter.getAttribute("aria-valuemin")).toBe("20");
    expect(percentage(meter)).toBe("50%");
  });

  it("gives the same result regardless of assignment order", () => {
    meter.value = 150;
    meter.max = 200;
    expect(meter.getAttribute("aria-valuenow")).toBe("150");
    expect(percentage(meter)).toBe("75%");
  });
});

describe("hp-meter invalid input", () => {
  it.each(["abc", "", "Infinity", "NaN"])("falls back to defaults for %j", (input) => {
    const meter = render(
      `value="${input}" min="${input}" max="${input}" low="${input}" high="${input}" optimum="${input}"`,
    );
    expect(aria(meter)).toEqual(["0", "100", "0"]);
    expect(percentage(meter)).toBe("0%");
    expect(range(meter)).toBe("optimum");
    expect(meter.low).toBeUndefined();
  });

  it.each([
    ['min="10" max="10" value="10"', ["10", "10", "10"]],
    ['min="50" max="20" value="30"', ["50", "50", "50"]],
    ['min="150" value="30"', ["150", "150", "150"]],
  ])("handles max <= min (%s)", (attributes, expected) => {
    const meter = render(attributes);
    expect(aria(meter)).toEqual(expected);
    expect(meter.percentage).toBe(0);
    expect(percentage(meter)).toBe("0%");
  });
});

describe("hp-meter data-range", () => {
  it.each([
    // optimum in the low region: lower is better
    ["optimum=10", 0, "optimum"],
    ["optimum=10", 25, "optimum"],
    ["optimum=10", 26, "sub-optimum"],
    ["optimum=10", 75, "sub-optimum"],
    ["optimum=10", 76, "even-less-good"],
    // optimum in the middle region
    ["optimum=50", 0, "sub-optimum"],
    ["optimum=50", 24, "sub-optimum"],
    ["optimum=50", 25, "optimum"],
    ["optimum=50", 75, "optimum"],
    ["optimum=50", 76, "sub-optimum"],
    ["optimum=50", 100, "sub-optimum"],
    // optimum in the high region: higher is better
    ["optimum=90", 24, "even-less-good"],
    ["optimum=90", 25, "sub-optimum"],
    ["optimum=90", 74, "sub-optimum"],
    ["optimum=90", 75, "optimum"],
    ["optimum=90", 100, "optimum"],
    // optimum exactly on a boundary counts as the middle region
    ["optimum=25", 50, "optimum"],
    ["optimum=25", 76, "sub-optimum"],
    ["optimum=75", 50, "optimum"],
    ["optimum=75", 24, "sub-optimum"],
    // optimum defaults to the midpoint
    ["", 50, "optimum"],
    ["", 10, "sub-optimum"],
  ])("low=25 high=75 %s value=%i is %s", (optimum, value, expected) => {
    expect(range(render(`low="25" high="75" ${optimum} value="${value}"`))).toBe(expected);
  });

  it.each([
    // omitted low and high default to min and max
    ['value="0"', "optimum"],
    ['value="100"', "optimum"],
    // high below low is raised to low
    ['low="60" high="40" optimum="100" value="60"', "optimum"],
    ['low="60" high="40" optimum="100" value="59"', "even-less-good"],
    // thresholds and optimum are clamped into the range
    ['low="-20" high="500" value="100"', "optimum"],
    ['low="25" high="75" optimum="999" value="80"', "optimum"],
    ['low="25" high="75" optimum="-999" value="20"', "optimum"],
    ['low="200" optimum="0" value="100"', "optimum"],
    ['low="-20" optimum="-50" value="10"', "optimum"],
    ['low="25" high="500" optimum="600" value="80"', "optimum"],
    ['low="200" optimum="100" value="50"', "sub-optimum"],
  ])("resolves %s as %s", (attributes, expected) => {
    expect(range(render(attributes))).toBe(expected);
  });

  it("updates when thresholds change", () => {
    const meter = render('value="90"');
    meter.high = 80;
    expect(range(meter)).toBe("sub-optimum");
    meter.optimum = 100;
    expect(range(meter)).toBe("optimum");
    meter.high = undefined;
    meter.low = 95;
    expect(range(meter)).toBe("sub-optimum");
  });
});

describe("hp-meter consumer attributes", () => {
  // happy-dom connects parsed elements before their attributes, so set the role first.
  it("keeps a role set before connecting", () => {
    const meter = document.createElement("hp-meter") as HeadlessMeter;
    meter.setAttribute("role", "meter progressbar");
    document.body.append(meter);
    meter.value = 80;
    expect(meter.getAttribute("role")).toBe("meter progressbar");
  });

  it("never overwrites aria-valuetext, aria-label or aria-labelledby", () => {
    const meter = render('aria-valuetext="Half" aria-label="Disk" aria-labelledby="title"');
    meter.value = 80;
    expect(meter.getAttribute("aria-valuetext")).toBe("Half");
    expect(meter.getAttribute("aria-label")).toBe("Disk");
    expect(meter.getAttribute("aria-labelledby")).toBe("title");
  });

  it("does not add naming or value text of its own", () => {
    const meter = render('value="10"');
    expect(meter.hasAttribute("aria-valuetext")).toBe(false);
    expect(meter.hasAttribute("aria-label")).toBe(false);
  });
});

describe("hp-meter parts", () => {
  it("identifies the track and fill", () => {
    render();
    expect(document.querySelector("hp-meter-track")?.getAttribute("data-hp-component")).toBe(
      "meter-track",
    );
    expect(document.querySelector("hp-meter-fill")?.getAttribute("data-hp-component")).toBe(
      "meter-fill",
    );
  });
});
