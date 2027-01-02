import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ignorePressesForTrigger } from "./index.js";

/** Where the trigger is. The panel covers it. */
const AREA = new DOMRect(100, 100, 50, 20);
const OVER_TRIGGER = { clientX: 120, clientY: 110 };

describe("ignorePressesForTrigger()", () => {
  let root: HTMLElement;
  let trigger: HTMLElement;
  let panel: HTMLElement;
  let button: HTMLButtonElement;
  /** The events that the button gets. */
  let got: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    root = document.createElement("div");
    root.innerHTML = `<div id="trigger"><img alt=""></div><div id="panel"><button>A</button></div>`;
    document.body.replaceChildren(root);
    trigger = root.querySelector("#trigger")!;
    panel = root.querySelector("#panel")!;
    button = root.querySelector("button")!;
    trigger.getBoundingClientRect = () => AREA;
    got = [];
    for (const type of ["pointerdown", "touchstart", "mousedown", "pointerup", "click"]) {
      button.addEventListener(type, () => got.push(type));
    }
    ignorePressesForTrigger(root, { panel: () => panel, trigger: () => trigger });
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  /** Returns whether the browser goes on with what the event does. */
  function send(type: string, init: MouseEventInit = {}, target: HTMLElement = button) {
    const detail = type.startsWith("pointer") ? 0 : 1;
    const options = { bubbles: true, cancelable: true, composed: true, detail, ...OVER_TRIGGER };
    const Type = type.startsWith("pointer") ? PointerEvent : MouseEvent;
    return target.dispatchEvent(new Type(type, { ...options, ...init }));
  }

  it("keeps the press and its click from the content, and lets a release through", () => {
    for (const type of ["pointerdown", "touchstart", "mousedown", "click", "auxclick"]) {
      expect(send(type), type).toBe(false);
    }
    expect(send("pointerup")).toBe(true);
    expect(got).toEqual(["pointerup"]);
  });

  it("ends half a second after the panel opened", () => {
    vi.advanceTimersByTime(500);
    expect(send("click")).toBe(false);
    vi.advanceTimersByTime(1);
    expect(send("pointerdown")).toBe(true);
    expect(send("click")).toBe(true);
    expect(got).toEqual(["pointerdown", "click"]);
  });

  it("ignores the click of a press that began in time", () => {
    vi.advanceTimersByTime(450);
    send("pointerdown");
    vi.advanceTimersByTime(300);
    expect(send("click")).toBe(false);
    // Enter on the button, or `click()`.
    expect(send("click", { detail: 0 })).toBe(true);
    send("pointerdown");
    expect(send("click")).toBe(true);
    expect(got).toEqual(["click", "pointerdown", "click"]);
  });

  it("leaves a press next to the trigger alone", () => {
    expect(send("pointerdown", { clientY: 130 })).toBe(true);
    expect(send("click", { clientY: 130 })).toBe(true);
    expect(got).toEqual(["pointerdown", "click"]);
  });

  it("counts what is larger than the trigger around it", () => {
    root.querySelector("img")!.getBoundingClientRect = () => new DOMRect(100, 60, 50, 60);
    expect(send("click", { clientY: 70 })).toBe(false);
  });

  it("leaves a click without a pointer alone", () => {
    button.click();
    expect(got).toEqual(["click"]);
  });

  it("leaves the trigger alone, and everything without one", () => {
    expect(send("click", {}, trigger)).toBe(true);
    trigger = null as never;
    expect(send("click")).toBe(true);
  });

  it("leaves a touch next to the trigger alone", () => {
    send("pointerdown", { clientY: 130 });
    expect(send("touchstart")).toBe(true);
  });

  it("leaves no listener that the browser waits for before it scrolls", () => {
    send("pointerdown");
    vi.advanceTimersByTime(501);
    // The `touchstart` of a press that was ignored would be too.
    expect(send("touchstart")).toBe(true);
  });

  it("begins again each time that the panel opens", () => {
    vi.advanceTimersByTime(1000);
    ignorePressesForTrigger(root, { panel: () => panel, trigger: () => trigger });
    expect(send("click")).toBe(false);
  });
});
