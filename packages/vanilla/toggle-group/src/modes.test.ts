import { expect, test, beforeEach, describe, vi } from "vitest";
import "./index.js";
import type { HeadlessToggleGroup, HeadlessToggle } from "./toggle-group.js";

const $ = <T extends Element = HeadlessToggle>(s: string) => document.querySelector(s) as T;
const frames = () =>
  new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
const press = (el: Element, key: string, init: KeyboardEventInit = {}) =>
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, ...init }));

function events(target: EventTarget) {
  const change = vi.fn();
  const toggle = vi.fn();
  target.addEventListener("hp-change", (e) => change((e as CustomEvent).detail));
  target.addEventListener("hp-toggle-press", (e) => toggle((e as CustomEvent).detail));
  return { change, press: toggle };
}

describe("grouped hp-toggle", () => {
  let group: HeadlessToggleGroup;
  let a: HeadlessToggle;

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-toggle-group type="multiple">
        <hp-toggle value="a"></hp-toggle>
        <hp-toggle value="b"></hp-toggle>
      </hp-toggle-group>`;
    group = $<HeadlessToggleGroup>("hp-toggle-group");
    a = $("hp-toggle[value=a]");
    await frames();
  });

  test("a click reports a press and emits one hp-change, from the group", () => {
    const seen = events(document.body);
    a.click();
    expect(seen.press.mock.calls).toEqual([[{ value: "a" }]]);
    expect(seen.change.mock.calls).toEqual([[{ value: ["a"] }]]);
  });

  test.each([" ", "Enter"])("%j acts exactly once", (key) => {
    const seen = events(document.body);
    press(a, key);
    expect(seen.change.mock.calls).toEqual([[{ value: ["a"] }]]);
    expect(a.pressed).toBe(true);
  });

  test("toggle() asks the group", () => {
    const seen = events(document.body);
    a.toggle();
    expect(group.value).toEqual(["a"]);
    expect(a.pressed).toBe(true);
    expect(seen.change.mock.calls).toEqual([[{ value: ["a"] }]]);
  });

  test("toggle() does nothing while disabled", () => {
    group.setAttribute("disabled", "");
    a.toggle();
    expect(group.value).toEqual([]);
  });

  test("assigning pressed is ignored", () => {
    a.pressed = true;
    expect(a.pressed).toBe(false);
    expect(a.getAttribute("aria-pressed")).toBe("false");
  });

  test("setPressed() and the group value do not reflect a pressed attribute", () => {
    group.value = ["a"];
    expect(a.getAttribute("data-state")).toBe("on");
    expect(a.getAttribute("tabindex")).toBe("0");
    expect(a.hasAttribute("pressed")).toBe(false);
  });

  test("assigning disabled is the same as writing the attribute", () => {
    const seen = events(document.body);
    a.disabled = true;
    a.click();
    press(a, " ");
    expect(a.hasAttribute("disabled")).toBe(true);
    expect(a.getAttribute("aria-disabled")).toBe("true");
    expect(seen.press).not.toHaveBeenCalled();
    expect(group.value).toEqual([]);
  });

  test("ignores a pressed attribute written while detached", () => {
    const t = document.createElement("hp-toggle") as HeadlessToggle;
    t.setAttribute("pressed", "");
    group.appendChild(t);
    expect(t.pressed).toBe(false);
  });

  test("disabled assigned before insertion applies, and can be lifted", () => {
    const seen = events(document.body);
    const t = document.createElement("hp-toggle") as HeadlessToggle;
    t.value = "c";
    t.disabled = true;
    group.appendChild(t);
    expect(t.hasAttribute("disabled")).toBe(true);
    expect(t.getAttribute("aria-disabled")).toBe("true");
    t.disabled = false;
    t.click();
    expect(seen.press.mock.calls).toEqual([[{ value: "c" }]]);
    expect(t.hasAttribute("aria-disabled")).toBe(false);
  });

  test("the group value wins over pressed assigned before insertion", () => {
    group.setAttribute("type", "single");
    group.value = ["a"];
    const t = document.createElement("hp-toggle") as HeadlessToggle;
    t.value = "c";
    t.pressed = true;
    group.appendChild(t);
    expect(t.pressed).toBe(false);
    expect(t.getAttribute("aria-checked")).toBe("false");
    expect(t.getAttribute("tabindex")).toBe("-1");
    expect(group.querySelectorAll('[tabindex="0"]').length).toBe(1);
  });

  test.each(["disabled pressed", "pressed disabled"])("keeps the attributes of <%s>", (attrs) => {
    group.innerHTML = `<hp-toggle value="c" ${attrs}></hp-toggle>`;
    const t = $("hp-toggle[value=c]");
    expect(t.hasAttribute("pressed")).toBe(true);
    expect(t.hasAttribute("disabled")).toBe(true);
  });

  test.each([
    ["writing the attribute again", () => a.setAttribute("disabled", "")],
    [
      "disabling the group again",
      () => {
        group.removeAttribute("disabled");
        group.setAttribute("disabled", "");
      },
    ],
  ])("%s restores a cleared disabled property", (_, disableAgain) => {
    group.setAttribute("disabled", "");
    a.disabled = false;
    disableAgain();
    expect(a.disabled).toBe(true);
    a.click();
    expect(group.value).toEqual([]);
    press(a, " ");
    expect(group.value).toEqual([]);
  });

  // React does this after it hydrates: the attribute comes from the server.
  test("disabled = false removes the attribute that the markup has, as outside of a group", () => {
    group.innerHTML = `<hp-toggle value="c" disabled></hp-toggle>`;
    const t = $("hp-toggle[value=c]");
    t.disabled = false;
    expect(t.hasAttribute("disabled")).toBe(false);
    expect(t.hasAttribute("aria-disabled")).toBe(false);
    t.click();
    expect(group.value).toEqual(["c"]);
  });

  test("disabled = false in a disabled group counts when the group is enabled", () => {
    a.setAttribute("disabled", "");
    group.setAttribute("disabled", "");
    a.disabled = false;
    expect(a.getAttribute("aria-disabled")).toBe("true");
    group.removeAttribute("disabled");
    expect(a.hasAttribute("disabled")).toBe(false);
    expect(a.hasAttribute("aria-disabled")).toBe(false);
  });

  test("the group value wins over setPressed() and toggle() before the first insertion", () => {
    for (const set of [
      (t: HeadlessToggle) => t.setPressed(true),
      (t: HeadlessToggle) => t.toggle(),
    ]) {
      const t = document.createElement("hp-toggle") as HeadlessToggle;
      set(t);
      group.appendChild(t);
      expect(t.pressed).toBe(false);
      expect(t.getAttribute("aria-pressed")).toBe("false");
    }
  });

  test("changing the group type switches the role", () => {
    a.click();
    group.setAttribute("type", "single");
    expect(a.getAttribute("role")).toBe("radio");
    expect(a.getAttribute("aria-checked")).toBe("true");
    expect(a.hasAttribute("aria-pressed")).toBe(false);
  });

  test("keeps the group contract inside hp-toolbar", async () => {
    document.body.innerHTML = `
      <hp-toolbar><hp-toggle-group value="a">
        <hp-toggle value="a"></hp-toggle><hp-toggle value="b"></hp-toggle>
      </hp-toggle-group></hp-toolbar>`;
    await frames();
    expect($("hp-toggle[value=a]").getAttribute("tabindex")).toBe("0");
    expect($("hp-toggle[value=b]").getAttribute("tabindex")).toBe("-1");
  });
});

describe("standalone hp-toggle", () => {
  test("a click flips it, then reports the press", () => {
    document.body.innerHTML = `<hp-toggle></hp-toggle>`;
    const t = $("hp-toggle");
    const order: string[] = [];
    t.addEventListener("hp-change", () => order.push("change"));
    t.addEventListener("hp-toggle-press", () => order.push("press"));
    t.click();
    expect(t.pressed).toBe(true);
    expect(order).toEqual(["change", "press"]);
  });

  test("toggle() and setPressed() report no press", () => {
    document.body.innerHTML = `<hp-toggle></hp-toggle>`;
    const t = $("hp-toggle");
    const seen = events(t);
    t.toggle();
    t.setPressed(false);
    expect(seen.press).not.toHaveBeenCalled();
    expect(seen.change.mock.calls).toEqual([[{ pressed: true }]]);
    expect(t.getAttribute("aria-pressed")).toBe("false");
  });

  test("a listener can keep control of the state", () => {
    document.body.innerHTML = `<hp-toggle></hp-toggle>`;
    const t = $("hp-toggle");
    t.addEventListener("hp-toggle-press", () => t.setPressed(false));
    t.click();
    expect(t.pressed).toBe(false);
  });
});

describe("moving a toggle", () => {
  beforeEach(async () => {
    document.body.innerHTML = `
      <div id="out"><hp-toggle value="x"></hp-toggle></div>
      <hp-toggle-group value="a"><hp-toggle value="a"></hp-toggle></hp-toggle-group>`;
    await frames();
  });

  test("into a group, it drops its own state and follows the group", () => {
    const t = $("hp-toggle[value=x]");
    t.pressed = true;
    $("hp-toggle-group").appendChild(t);
    expect(t.pressed).toBe(false);
    expect(t.hasAttribute("pressed")).toBe(false);
    expect(t.getAttribute("role")).toBe("radio");
    expect(t.getAttribute("aria-checked")).toBe("false");
    expect(t.hasAttribute("aria-pressed")).toBe(false);
    expect(t.getAttribute("tabindex")).toBe("-1");
    press(t, " ");
    expect($<HeadlessToggleGroup>("hp-toggle-group").value).toEqual(["x"]);
  });

  test("into a group that already selects its value, it shows as selected", () => {
    const t = $("hp-toggle[value=x]");
    t.value = "a";
    $("hp-toggle-group").appendChild(t);
    expect(t.pressed).toBe(true);
  });

  test("disabled set while standalone can be lifted inside a group", () => {
    const t = $("hp-toggle[value=x]");
    t.disabled = true;
    $("hp-toggle-group").appendChild(t);
    expect(t.getAttribute("aria-disabled")).toBe("true");
    t.disabled = false;
    expect(t.hasAttribute("disabled")).toBe(false);
    expect(t.hasAttribute("aria-disabled")).toBe(false);
  });

  test("a pressed toggle moved between groups takes the state of the new one", () => {
    const t = $("hp-toggle[value=a]");
    const other = document.createElement("hp-toggle-group");
    document.body.appendChild(other);
    other.appendChild(t);
    expect(t.pressed).toBe(false);
  });

  test("out of a group, it owns the state and is reachable with Tab", () => {
    const t = $("hp-toggle[value=a]");
    $("#out").appendChild(t);
    expect(t.getAttribute("role")).toBe("button");
    expect(t.getAttribute("tabindex")).toBe("0");
    expect(t.getAttribute("aria-pressed")).toBe("true");
    expect(t.hasAttribute("aria-checked")).toBe(false);
    expect(t.hasAttribute("pressed")).toBe(true);
    press(t, "Enter");
    expect(t.pressed).toBe(false);
  });
});
