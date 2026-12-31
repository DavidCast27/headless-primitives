import { describe, expect, expectTypeOf, it } from "vitest";
import { oneOf, toBoolean, toNumber } from "./index.js";

describe("toBoolean", () => {
  it.each([null, undefined, "", 0, NaN, false])("reads %j as false", (value) => {
    expect(toBoolean(value)).toBe(false);
  });

  // As in HTML, where disabled="false" disables.
  it.each([true, 1, 3, "true", "open", "false"])("reads %j as true", (value) => {
    expect(toBoolean(value)).toBe(true);
  });
});

describe("toNumber", () => {
  it.each([
    [6, 6],
    ["6", 6],
    [" 1.5 ", 1.5],
    [-2, -2],
    [0, 0],
    ["0", 0],
  ])("reads %j as %d", (value, expected) => {
    expect(toNumber(value, 4)).toBe(expected);
  });

  it.each([null, undefined, "", " ", NaN, Infinity, "abc", "6px", true, [], [6], {}])(
    "gives the fallback for %j",
    (value) => {
      expect(toNumber(value, 4)).toBe(4);
    },
  );

  it("accepts a fallback that is not a number", () => {
    expect(toNumber("", null)).toBeNull();
    expectTypeOf(toNumber("", null)).toEqualTypeOf<number | null>();
  });
});

describe("oneOf", () => {
  const sides: ("left" | "right")[] = ["left", "right"];

  it("gives a value that is in the list", () => {
    expect(oneOf("right", sides, "left")).toBe("right");
  });

  it.each([null, undefined, "", "Right", "top", 0, ["right"]])(
    "gives the fallback for %j",
    (value) => {
      expect(oneOf(value, sides, "left")).toBe("left");
    },
  );

  it("keeps the type of the values", () => {
    expectTypeOf(oneOf("", sides, "left")).toEqualTypeOf<"left" | "right">();
    expectTypeOf(oneOf("", ["rgb", "hex"], null)).toEqualTypeOf<"rgb" | "hex" | null>();
    expect(oneOf("", ["rgb", "hex"], null)).toBeNull();
  });
});
