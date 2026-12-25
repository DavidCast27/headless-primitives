import { describe, expect, it, vi } from "vitest";
import { formatColor } from "./color.js";
import { ColorState } from "./color-state.js";

describe("ColorState", () => {
  it("starts black and returns a copy of its channels", () => {
    const state = new ColorState();
    state.channels.h = 200;
    expect(state.channels).toEqual({ h: 0, s: 0, b: 0, a: 1 });
  });

  it("merges and clamps partial channels, then notifies once", () => {
    const state = new ColorState();
    const listener = vi.fn();
    state.subscribe(listener);

    expect(state.set({ h: 400, b: 50 })).toBe(true);
    expect(state.channels).toEqual({ h: 360, s: 0, b: 50, a: 1 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not notify for equal channels", () => {
    const state = new ColorState();
    state.set({ h: 120, s: 40 });
    const listener = vi.fn();
    state.subscribe(listener);

    expect(state.set({ h: 120 })).toBe(false);
    expect(state.set({})).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });

  it("ignores non-finite channels and keeps the previous ones", () => {
    const state = new ColorState();
    state.set({ h: 120, s: 40, b: 60, a: 0.5 });

    expect(state.set({ h: Number.NaN, s: Infinity, b: -Infinity, a: undefined })).toBe(false);
    expect(state.set({ h: Number.NaN, s: 50 })).toBe(true);
    expect(state.channels).toEqual({ h: 120, s: 50, b: 60, a: 0.5 });
  });

  it("ignores invalid strings", () => {
    const state = new ColorState();
    state.setFromString("#ff0000", "hex");

    expect(state.setFromString("nope", "hex")).toBe(false);
    expect(state.channels).toEqual({ h: 0, s: 100, b: 100, a: 1 });
  });

  it("preserves hue at gray, and hue and saturation at black", () => {
    const state = new ColorState();
    state.set({ h: 217, s: 76, b: 96 });

    expect(state.setFromString("#000000", "hex")).toBe(true);
    expect(state.channels).toEqual({ h: 217, s: 76, b: 0, a: 1 });
    expect(state.setFromString("#808080", "hex")).toBe(true);
    expect(state.channels).toMatchObject({ h: 217, s: 0 });
  });

  it.each(["hex", "rgb", "hsl"] as const)("keeps precision for its own %s string", (format) => {
    const state = new ColorState();
    state.set({ h: 217.3, s: 50.4, b: 60.7 });

    expect(state.setFromString(formatColor(state.channels, format), format)).toBe(false);
    expect(state.channels.h).toBe(217.3);
  });

  it("notifies on demand until unsubscribed", () => {
    const state = new ColorState();
    const listener = vi.fn();
    const unsubscribe = state.subscribe(listener);

    state.notify();
    unsubscribe();
    state.notify();
    state.set({ h: 10 });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
