import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { mirrorAttribute, oneOf, removeFalse, toBoolean, toNumber } from "./index.js";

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

describe("mirrorAttribute", () => {
  it("writes and removes the attribute, and does nothing when it is already so", () => {
    const element = document.createElement("div");
    const write = vi.spyOn(element, "setAttribute");
    const remove = vi.spyOn(element, "removeAttribute");

    mirrorAttribute(element, "value", null);
    expect(remove).not.toHaveBeenCalled();
    mirrorAttribute(element, "value", "");
    expect(element.getAttribute("value")).toBe("");
    mirrorAttribute(element, "value", "a");
    mirrorAttribute(element, "value", "a");
    expect(element.getAttribute("value")).toBe("a");
    expect(write).toHaveBeenCalledTimes(2);
    mirrorAttribute(element, "value", null);
    expect(element.hasAttribute("value")).toBe(false);
  });
});

describe("removeFalse", () => {
  it.each(["", "true", "False", null])("leaves the attribute with %j", (text) => {
    const element = document.createElement("div");
    mirrorAttribute(element, "multi-select", text);
    expect(removeFalse(element, "multi-select")).toBe(false);
    expect(element.getAttribute("multi-select")).toBe(text);
  });

  it('removes the attribute with "false"', () => {
    const element = document.createElement("div");
    element.setAttribute("multi-select", "false");
    expect(removeFalse(element, "multi-select")).toBe(true);
    expect(element.hasAttribute("multi-select")).toBe(false);
  });
});
