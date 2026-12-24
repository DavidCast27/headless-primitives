import { describe, expect, it } from "vitest";
import {
  DEFAULT_CHANNELS,
  channelsEqual,
  clampChannels,
  formatColor,
  parseColor,
  preserveAchromatic,
} from "./color.js";

describe("parseColor", () => {
  it.each(["#3b82f6", "#3B82F6", "rgb(59, 130, 246)", "rgb(59 130 246)", " #3b82f6 "])(
    "parses %s",
    (input) => expect(formatColor(parseColor(input)!, "hex")).toBe("#3b82f6"),
  );

  it.each([
    ["#f00", "#ff0000"],
    ["#f008", "#ff000088"],
    ["#ff000080", "#ff000080"],
    ["rgba(255, 0, 0, 0.5)", "#ff000080"],
    ["rgb(255 0 0 / 50%)", "#ff000080"],
    ["hsl(120, 100%, 50%)", "#00ff00"],
    ["hsl(120deg 100% 50% / 0.5)", "#00ff0080"],
    ["hsl(-240 100% 50%)", "#00ff00"],
    ["rgb(300 0 0)", "#ff0000"],
    ["rgb(100% 0% 0%)", "#ff0000"],
    ["rgb(100%, 0%, 0%)", "#ff0000"],
    ["hsla(120, 100%, 50%, 0.5)", "#00ff0080"],
    ["RGB(59, 130, 246)", "#3b82f6"],
  ])("normalizes %s", (input, hex) => expect(formatColor(parseColor(input)!, "hex")).toBe(hex));

  it.each([
    "",
    "red",
    "#12",
    "#12345",
    "#ggg",
    "rgb(1, 2)",
    "hsl(1 2 3 4 5)",
    "rgb(a b c)",
    "rgb(100% 0 0)",
    "rgb(255, 0%, 0%)",
    "hsl(1e999 100% 50%)",
  ])("rejects %j", (input) => expect(parseColor(input)).toBeNull());

  it("uses HSB saturation", () => expect(parseColor("#ff8080")!.s).toBeCloseTo(49.8, 1));

  it("round-trips 8-bit RGB values through hex", () => {
    const steps = [0, 1, 59, 127, 128, 254, 255];
    const inputs = steps.flatMap((r) =>
      steps.flatMap((g) =>
        steps.map((b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`),
      ),
    );

    expect(inputs.map((input) => formatColor(parseColor(input)!, "hex"))).toEqual(inputs);
  });
});

describe("formatColor", () => {
  it("formats every notation", () => {
    const c = parseColor("#3b82f6")!;
    expect(formatColor(c, "rgb")).toBe("rgb(59 130 246)");
    expect(formatColor(c, "hsl")).toBe("hsl(217 91% 60%)");
    expect(formatColor({ ...c, a: 0.5 }, "rgb")).toBe("rgb(59 130 246 / 0.5)");
    expect(formatColor({ ...c, a: 0.5 }, "hsl")).toBe("hsl(217 91% 60% / 0.5)");
  });

  it("treats hue 360 as 0", () =>
    expect(formatColor({ h: 360, s: 100, b: 100, a: 1 }, "hex")).toBe("#ff0000"));

  it("formats the default color as black", () =>
    expect(formatColor(DEFAULT_CHANNELS, "hex")).toBe("#000000"));
});

describe("channel helpers", () => {
  it("clamps every channel to its range", () =>
    expect(clampChannels({ h: 400, s: -1, b: 101, a: 2 })).toEqual({
      h: 360,
      s: 0,
      b: 100,
      a: 1,
    }));

  it("compares all four channels", () => {
    const c = { h: 217, s: 76, b: 96, a: 1 };
    expect(channelsEqual(c, { ...c })).toBe(true);
    for (const key of ["h", "s", "b", "a"] as const) {
      expect(channelsEqual(c, { ...c, [key]: c[key] - 0.5 })).toBe(false);
    }
  });

  it("preserves hue at gray, and hue and saturation at black", () => {
    const previous = { h: 217, s: 76, b: 96, a: 1 };
    expect(preserveAchromatic(parseColor("#808080")!, previous)).toMatchObject({ h: 217, s: 0 });
    expect(preserveAchromatic(parseColor("#000000")!, previous)).toMatchObject({
      h: 217,
      s: 76,
      b: 0,
    });
  });

  it("leaves chromatic colors unchanged", () => {
    const next = parseColor("#ff0000")!;
    expect(preserveAchromatic(next, { h: 217, s: 76, b: 96, a: 1 })).toEqual(next);
  });
});
