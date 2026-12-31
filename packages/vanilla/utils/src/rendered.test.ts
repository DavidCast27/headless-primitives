import { afterEach, describe, expect, it } from "vitest";
import { isRendered } from "./rendered.js";

// happy-dom has no layout, so the tests answer for the browser: with `display: contents` an element
// has no box, and checkVisibility() is false for it.
function mount(html: string) {
  document.body.innerHTML = html;
  for (const element of document.body.querySelectorAll<HTMLElement>("[style]")) {
    element.checkVisibility = () => false;
  }
  return document.getElementById("a")!;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("isRendered with display: contents", () => {
  it.each([
    ["text", "Hello"],
    ["nothing", ""],
    ["a slot", "<slot></slot>"],
    ["an element", "<p>Hello</p>"],
  ])("is true with %s inside", (_, inside) => {
    expect(isRendered(mount(`<div id="a" style="display: contents">${inside}</div>`))).toBe(true);
  });

  it("asks what is around it, through more elements without a box", () => {
    const inside = `<div style="display: contents"><p id="a" style="display: contents"></p></div>`;
    expect(isRendered(mount(inside))).toBe(true);
    expect(isRendered(mount(`<div style="display: none">${inside}</div>`))).toBe(false);
  });

  it("goes out of a shadow root and through a slot", () => {
    mount(`<div id="host"><p id="a" style="display: contents"></p></div>`);
    const host = document.getElementById("host")!;
    const slotted = document.getElementById("a")!;
    const shadow = host.attachShadow({ mode: "open" });
    // No slot shows it.
    expect(isRendered(slotted)).toBe(false);
    shadow.innerHTML = `<div><slot></slot></div><i style="display: contents"></i>`;
    // happy-dom does not have it.
    Object.defineProperty(slotted, "assignedSlot", { value: shadow.querySelector("slot") });
    expect(isRendered(slotted)).toBe(true);
    const inShadow = shadow.querySelector("i")!;
    inShadow.checkVisibility = () => false;
    expect(isRendered(inShadow)).toBe(true);
    shadow.querySelector("div")!.checkVisibility = () => false;
    shadow.querySelector("slot")!.style.display = "contents";
    shadow.querySelector("slot")!.checkVisibility = () => false;
    expect(isRendered(slotted)).toBe(false);
    host.checkVisibility = () => false;
    expect(isRendered(inShadow)).toBe(false);
  });
});

it("is false for an element that is not rendered, whatever it has inside", () => {
  expect(isRendered(mount(`<div id="a" style="display: none"><p>Hello</p></div>`))).toBe(false);
});
