import { beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessToggle } from "./toggle.js";

const create = () => document.createElement("hp-toggle") as HeadlessToggle;

function expectPressedAndDisabled(t: HeadlessToggle) {
  expect(t.pressed).toBe(true);
  expect(t.disabled).toBe(true);
  expect(t.hasAttribute("pressed")).toBe(true);
  expect(t.hasAttribute("disabled")).toBe(true);
  expect(t.getAttribute("aria-pressed")).toBe("true");
  expect(t.getAttribute("aria-disabled")).toBe("true");
  expect(t.hasAttribute("tabindex")).toBe(false);
}

describe.each([
  ["disabled", "pressed"],
  ["pressed", "disabled"],
])("hp-toggle with %s before %s", (first, second) => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("keeps both through innerHTML", () => {
    document.body.innerHTML = `<hp-toggle ${first} ${second}></hp-toggle>`;
    expectPressedAndDisabled(document.querySelector("hp-toggle") as HeadlessToggle);
  });

  it("keeps both through createElement", () => {
    const t = create();
    t.setAttribute(first, "");
    t.setAttribute(second, "");
    document.body.appendChild(t);
    expectPressedAndDisabled(t);
  });

  it("keeps both through a detached container", () => {
    const box = document.createElement("div");
    box.innerHTML = `<hp-toggle ${first} ${second}></hp-toggle>`;
    document.body.appendChild(box);
    expectPressedAndDisabled(box.querySelector("hp-toggle") as HeadlessToggle);
  });
});

describe("hp-toggle before connection", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  it("keeps the pressed attribute when disabled is assigned", () => {
    const t = create();
    t.setAttribute("pressed", "");
    t.disabled = false;
    document.body.appendChild(t);
    expect(t.hasAttribute("pressed")).toBe(true);
    expect(t.getAttribute("aria-pressed")).toBe("true");
  });

  it("writes attributes only once connected", () => {
    const t = create();
    t.pressed = true;
    t.disabled = true;
    expect(t.attributes.length).toBe(0);
    document.body.appendChild(t);
    expectPressedAndDisabled(t);
  });
});

describe("hp-toggle input handling", () => {
  beforeEach(() => {
    document.body.innerHTML = `<a href="#x"><hp-toggle><input type="checkbox" /></hp-toggle></a>`;
  });

  it("does not cancel the default action of a click", () => {
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    document.querySelector("hp-toggle")!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
  });

  it("leaves keys of focusable content alone", () => {
    const key = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
    document.querySelector("input")!.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
    expect((document.querySelector("hp-toggle") as HeadlessToggle).pressed).toBe(false);
  });

  it("coerces the argument of setPressed()", () => {
    const t = document.querySelector("hp-toggle") as HeadlessToggle;
    t.setPressed(undefined as unknown as boolean);
    expect(t.pressed).toBe(false);
    expect(t.hasAttribute("pressed")).toBe(false);
    expect(t.getAttribute("aria-pressed")).toBe("false");
  });
});
