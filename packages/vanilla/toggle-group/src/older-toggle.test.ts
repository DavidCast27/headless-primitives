import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
} from "../../utils/test/fake-internals.js";
import type { HeadlessToggle, HeadlessToggleGroup } from "./toggle-group.js";

// The page loaded an older @headless-primitives/toggle first, so its element has the tag. This one
// has what the group uses of it: it does not report its changes, nor look at the fieldset.
class OlderToggle extends HTMLElement {
  pressed = false;
  connectedCallback() {
    this.addEventListener("click", () => {
      if (this.disabled) return;
      const detail = { value: this.value };
      this.dispatchEvent(new CustomEvent("hp-toggle-press", { bubbles: true, detail }));
    });
  }
  get value() {
    return this.getAttribute("value") ?? "";
  }
  get disabled() {
    return this.hasAttribute("disabled");
  }
  setPressed(pressed: boolean) {
    this.pressed = pressed;
    this.setAttribute("data-state", pressed ? "on" : "off");
  }
}

beforeAll(async () => {
  installFakeInternals();
  customElements.define("hp-toggle", OlderToggle);
  await import("./index.js");
});
afterAll(removeFakeInternals);
afterEach(() => (document.body.innerHTML = ""));

const settle = async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
};

async function mount() {
  document.body.innerHTML = `
    <form><fieldset><hp-toggle-group name="x" type="multiple" value="a,d">
      <hp-toggle value="a"></hp-toggle><hp-toggle value="b"></hp-toggle>
    </hp-toggle-group></fieldset></form>`;
  await settle();
  const [a, b] = document.querySelectorAll<HeadlessToggle>("hp-toggle");
  const group = document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
  const fieldset = document.querySelector("fieldset") as HTMLFieldSetElement;
  return { form: document.querySelector("form"), fieldset, group, a, b };
}

describe("hp-toggle-group with the toggles of an older package", () => {
  it("presses and sends one that arrives late", async () => {
    const { form, group } = await mount();
    group.insertAdjacentHTML("beforeend", `<hp-toggle value="d"></hp-toggle>`);
    await settle();
    expect(entries(form)).toEqual([
      ["x", "a"],
      ["x", "d"],
    ]);
    expect((group.lastElementChild as HeadlessToggle).pressed).toBe(true);
  });

  it("follows one that is renamed, disabled or removed", async () => {
    const { form, a, b } = await mount();
    b.setAttribute("value", "d");
    await settle();
    expect(entries(form)).toHaveLength(2);
    b.setAttribute("disabled", "");
    await settle();
    expect(entries(form)).toEqual([["x", "a"]]);
    a.remove();
    await settle();
    expect(entries(form)).toEqual([]);
  });

  it("ignores a press in a disabled <fieldset>", async () => {
    const { fieldset, group, b } = await mount();
    fieldset.disabled = true;
    await settle();
    b.click();
    expect(group.value).toEqual(["a", "d"]);
    fieldset.disabled = false;
    await settle();
    b.click();
    expect(group.value).toEqual(["a", "d", "b"]);
  });
});
