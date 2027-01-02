import { afterEach, describe, expect, it, vi } from "vitest";
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import "./index.js";
import type { HeadlessRadio, HeadlessRadioGroup } from "./radio-group.js";

// Only what the group reads of the real one, which tests/browser/radio-group.spec.ts loads.
@customElement("hp-toolbar")
export class ToolbarStub extends HeadlessElement {}

const frames = () =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const radio = (id: string) => document.getElementById(id) as HeadlessRadio;
const group = () => document.querySelector("hp-radio-group") as HeadlessRadioGroup;
const tabindexes = () =>
  [...document.querySelectorAll("hp-radio")].map((each) => each.getAttribute("tabindex"));

const RADIOS = ["a", "b", "c"]
  .map((id) => `<hp-radio id="${id}" value="${id}"></hp-radio>`)
  .join("");

let changes: string[] = [];

async function mount(html: string) {
  document.body.innerHTML = html;
  await frames();
  changes = [];
  group().addEventListener("hp-change", (event) => {
    changes.push((event as CustomEvent<{ value: string }>).detail.value);
  });
}

/** Presses the key on what has the focus, and says whether the group used it. */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

const state = () => ({ focus: document.activeElement!.id, value: group().value, changes });

afterEach(() => {
  document.body.innerHTML = "";
});

describe("keys of hp-radio-group", () => {
  it("skip a radio that the user cannot use", async () => {
    await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
    radio("b").setAttribute("inert", "");
    radio("a").focus();
    press("ArrowDown");
    expect(state()).toEqual({ focus: "c", value: "c", changes: ["c"] });
  });

  it("follow the direction of the text", async () => {
    await mount(
      `<hp-radio-group dir="rtl" style="direction: rtl" value="a">${RADIOS}</hp-radio-group>`,
    );
    radio("a").focus();
    press("ArrowLeft");
    expect(state()).toEqual({ focus: "b", value: "b", changes: ["b"] });
  });

  it.each(["altKey", "ctrlKey", "metaKey"])("leave an arrow with %s alone", async (modifier) => {
    await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
    radio("a").focus();
    expect(press("ArrowDown", { [modifier]: true })).toBe(false);
    expect(state()).toEqual({ focus: "a", value: "a", changes: [] });
  });

  it("do nothing when the page cancels an arrow", async () => {
    await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
    radio("a").addEventListener("keydown", (event) => event.preventDefault());
    radio("a").focus();
    press("ArrowDown");
    expect(state()).toEqual({ focus: "a", value: "a", changes: [] });
  });

  it("emit nothing when they stay on the checked radio", async () => {
    await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
    radio("a").focus();
    expect(press("Home")).toBe(true);
    expect(state()).toEqual({ focus: "a", value: "a", changes: [] });
  });

  it("are left to what is inside a radio", async () => {
    await mount(
      `<hp-radio-group value="a"><hp-radio id="a" value="a"><button id="inside"></button></hp-radio><hp-radio id="b" value="b"></hp-radio></hp-radio-group>`,
    );
    document.getElementById("inside")!.focus();
    expect([press("ArrowDown"), press(" ")]).toEqual([false, false]);
    expect(state()).toEqual({ focus: "inside", value: "a", changes: [] });
  });

  it("leave Enter to the page", async () => {
    await mount(`<hp-radio-group>${RADIOS}</hp-radio-group>`);
    radio("a").focus();
    expect(press("Enter")).toBe(false);
    expect(state()).toEqual({ focus: "a", value: "", changes: [] });
  });
});

describe("tab stop of hp-radio-group", () => {
  it("is the focused radio, and the checked one again when the focus leaves", async () => {
    await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group><button></button>`);
    radio("c").focus();
    expect(tabindexes()).toEqual(["-1", "-1", "0"]);
    document.querySelector("button")!.focus();
    await frames();
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);
  });

  it("is the first radio, and not the last one used, while none is checked", async () => {
    await mount(`<hp-radio-group>${RADIOS}</hp-radio-group><button></button>`);
    radio("c").focus();
    document.querySelector("button")!.focus();
    await frames();
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);
  });

  it("is only one of two radios with the same value", async () => {
    await mount(
      `<hp-radio-group value="x"><hp-radio value="x"></hp-radio><hp-radio value="x"></hp-radio></hp-radio-group>`,
    );
    expect(tabindexes()).toEqual(["0", "-1"]);
  });
});

// Not with `hidden`, which happy-dom shows. tests/browser/radio-group.spec.ts has it.
describe("a focused radio that leaves", () => {
  it.each([
    ["removed", (each: HeadlessRadio) => each.remove()],
    ["inert", (each: HeadlessRadio) => each.setAttribute("inert", "")],
    ["disabled", (each: HeadlessRadio) => (each.disabled = true)],
  ])("gives the focus to its neighbour, which is not checked: %s", async (_, leave) => {
    await mount(`<hp-radio-group value="b">${RADIOS}</hp-radio-group>`);
    radio("b").focus();
    leave(radio("b"));
    await frames();
    expect(state()).toEqual({ focus: "c", value: "b", changes: [] });
    expect([radio("a").checked, radio("c").checked]).toEqual([false, false]);
  });
});

it("the focus goes to the new element of its radio when the page renders the list again", async () => {
  await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
  radio("b").focus();
  group().innerHTML = `<hp-radio id="new" value="new"></hp-radio>${RADIOS}`;
  await frames();
  expect(state()).toEqual({ focus: "b", value: "a", changes: [] });
});

it("a group that is removed leaves no listener on the document", async () => {
  const listen = vi.spyOn(document, "addEventListener");
  await mount(`<hp-radio-group value="a">${RADIOS}</hp-radio-group>`);
  const signals = listen.mock.calls.map(
    ([, , options]) => (options as AddEventListenerOptions | undefined)?.signal,
  );
  listen.mockRestore();
  expect(signals.length).toBeGreaterThan(0);
  group().remove();
  expect(signals.filter((signal) => !signal?.aborted)).toEqual([]);
});

describe("hp-radio-group in hp-toolbar", () => {
  const inToolbar = (orientation: string, value = "b") =>
    `<hp-toolbar orientation="${orientation}"><hp-radio-group value="${value}">${RADIOS}</hp-radio-group></hp-toolbar>`;

  it.each([
    ["horizontal", ["ArrowDown", "ArrowUp"], ["ArrowRight", "ArrowLeft", "Home", "End"]],
    ["vertical", ["ArrowRight", "ArrowLeft"], ["ArrowDown", "ArrowUp", "Home", "End"]],
  ])("only moves, and with the keys that a %s one leaves", async (orientation, own, others) => {
    await mount(inToolbar(orientation));
    radio("b").focus();
    expect(others.map((key) => press(key))).toEqual([false, false, false, false]);
    expect(state()).toEqual({ focus: "b", value: "b", changes: [] });

    expect(press(own[0])).toBe(true);
    expect(state()).toEqual({ focus: "c", value: "b", changes: [] });
    press(own[1]);
    press(own[1]);
    expect(state()).toEqual({ focus: "a", value: "b", changes: [] });
  });

  it.each([" ", "Enter"])("selects with the key %j", async (key) => {
    await mount(inToolbar("horizontal"));
    radio("c").focus();
    expect([press(key), press(key)]).toEqual([true, true]);
    expect(state()).toEqual({ focus: "c", value: "c", changes: ["c"] });
  });

  it("does not write the tab stop, apart from moving its own to the checked radio", async () => {
    await mount(inToolbar("horizontal"));
    expect(tabindexes()).toEqual(["-1", "-1", "-1"]);
    radio("a").setAttribute("tabindex", "0");
    group().value = "c";
    expect(tabindexes()).toEqual(["-1", "-1", "0"]);
  });

  it("does not move the tab stop to a checked radio that the user cannot use", async () => {
    await mount(inToolbar("horizontal"));
    radio("a").setAttribute("tabindex", "0");
    radio("c").setAttribute("inert", "");
    group().value = "c";
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);
  });

  it("leaves the tab stop on the focused radio when the page checks another", async () => {
    await mount(inToolbar("horizontal"));
    radio("a").setAttribute("tabindex", "0");
    radio("a").focus();
    group().value = "c";
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);
  });

  it("selects with the arrows again, with its own tab stop, after it leaves", async () => {
    await mount(inToolbar("horizontal"));
    document.body.append(group());
    expect(tabindexes()).toEqual(["-1", "0", "-1"]);
    radio("b").focus();
    press("ArrowRight");
    expect(state()).toEqual({ focus: "c", value: "c", changes: ["c"] });
  });

  it("works alone in a popup of it, which hides its arrows from the toolbar", async () => {
    await mount(
      `<hp-toolbar orientation="horizontal"><div role="dialog"><hp-radio-group value="b">${RADIOS}</hp-radio-group></div></hp-toolbar>`,
    );
    const keys: string[] = [];
    document.querySelector("hp-toolbar")!.addEventListener("keydown", (event) => {
      keys.push((event as KeyboardEvent).key);
    });
    expect(tabindexes()).toEqual(["-1", "0", "-1"]);
    radio("b").focus();
    press("ArrowRight");
    expect(state()).toEqual({ focus: "c", value: "c", changes: ["c"] });
    press("Escape");
    expect(keys).toEqual(["Escape"]);
  });
});
