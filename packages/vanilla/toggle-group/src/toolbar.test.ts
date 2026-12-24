import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import "../../toolbar/src/index.js";
import type { HeadlessToggleGroup } from "./toggle-group.js";

// happy-dom only keeps a WeakRef to the listener of a MutationObserver, so any
// garbage collection silently stops it. Hold it for the duration of the test.
class StrongRef<T> {
  constructor(private _value: T) {}
  deref() {
    return this._value;
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const stops = () => Array.from(document.querySelectorAll("[tabindex='0']"), (el) => el.textContent);
const toggle = (value: string) =>
  document.querySelector(`hp-toggle[value='${value}']`) as HTMLElement;

const TOGGLES = ["a", "b", "c"].map((v) => `<hp-toggle value="${v}">${v}</hp-toggle>`).join("");

async function mount(html: string): Promise<HeadlessToggleGroup> {
  document.body.innerHTML = `<hp-toolbar>${html}</hp-toolbar>`;
  await settle();
  return document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
}

/** Runs `action` and returns how many tabindex records it produced until it settled. */
async function countWrites(action: () => void): Promise<number> {
  let writes = 0;
  const observer = new MutationObserver((records) => (writes += records.length));
  observer.observe(document.body, { subtree: true, attributeFilter: ["tabindex"] });
  action();
  await settle();
  observer.disconnect();
  return writes;
}

beforeEach(() => {
  vi.stubGlobal("WeakRef", StrongRef);
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("hp-toggle-group in hp-toolbar", () => {
  it("has a tab stop when nothing is pressed", async () => {
    await mount(`<hp-toggle-group>${TOGGLES}</hp-toggle-group><button>x</button>`);
    expect(stops()).toEqual(["a"]);
  });

  it("enters a leading group through its pressed toggle", async () => {
    await mount(`<hp-toggle-group value="b">${TOGGLES}</hp-toggle-group><button>x</button>`);
    expect(stops()).toEqual(["b"]);
  });

  it("keeps the first item as the stop when the pressed toggle comes after it", async () => {
    await mount(`<button>x</button><hp-toggle-group value="b">${TOGGLES}</hp-toggle-group>`);
    expect(stops()).toEqual(["x"]);
  });

  it("has one stop with several pressed toggles", async () => {
    const group = await mount(`<hp-toggle-group type="multiple">${TOGGLES}</hp-toggle-group>`);
    group.value = ["b", "c"];
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("keeps the stop on the focused toggle when it is released", async () => {
    await mount(`<hp-toggle-group>${TOGGLES}</hp-toggle-group>`);
    toggle("b").focus();
    toggle("b").click();
    toggle("b").click();
    await settle();
    expect(stops()).toEqual(["b"]);
    expect(document.activeElement).toBe(toggle("b"));
  });

  it("follows the pressed toggle when the value changes while focus is elsewhere", async () => {
    const group = await mount(`<hp-toggle-group>${TOGGLES}</hp-toggle-group>`);
    toggle("c").focus();
    toggle("c").blur();
    group.value = ["b"];
    await settle();
    expect(stops()).toEqual(["b"]);
  });

  it("settles after both write tabindex", async () => {
    const group = await mount(`<hp-toggle-group type="multiple">${TOGGLES}</hp-toggle-group>`);
    // 3 writes by the group, and at most one correction per toggle
    const writes = await countWrites(() => (group.value = ["b", "c"]));
    expect(writes).toBeLessThanOrEqual(6);
  });
});
