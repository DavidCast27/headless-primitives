import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

const one = <T extends HTMLElement>(selector: string) => document.querySelector(selector) as T;

async function mount(field = `<input id="input" />`, attributes = "") {
  document.body.innerHTML = `
    <hp-combobox ${attributes}>
      <hp-combobox-input>${field}</hp-combobox-input>
      <hp-combobox-content>
        <hp-combobox-option value="apple">Apple</hp-combobox-option>
      </hp-combobox-content>
    </hp-combobox>
    <button id="outside">Outside</button>`;
  await new Promise((resolve) => setTimeout(resolve, 40));
  const events: string[] = [];
  for (const name of ["hp-open", "hp-close"]) {
    document.addEventListener(name, () => events.push(name), { once: true });
  }
  return {
    combobox: one<HeadlessCombobox>("hp-combobox"),
    control: one("hp-combobox-input"),
    input: one<HTMLInputElement>("#input"),
    events,
  };
}

/** Returns whether the browser goes on, and moves the focus to where the press is. */
const press = (target: Element, button = 0) =>
  target.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true, composed: true, button }),
  );

afterEach(() => {
  for (const combobox of document.querySelectorAll("hp-combobox")) combobox.remove();
  document.body.innerHTML = "";
});

describe("a press on the field of hp-combobox, around its input", () => {
  it("focuses the input and opens the list", async () => {
    const { combobox, control, input, events } = await mount();
    expect(press(control)).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it("leaves the focus in the input, and the list open", async () => {
    const { combobox, control, input, events } = await mount();
    input.focus();
    expect(press(control)).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it("opens the list again when the input has the focus", async () => {
    const { combobox, control, input } = await mount();
    input.focus();
    combobox.close();
    press(control, 2);
    expect(combobox.open).toBe(false);
    press(control);
    expect(combobox.open).toBe(true);
  });

  it("does the same on what is not a control, and on a label of the input", async () => {
    const field = `<span>Fruit</span><label for="input">Name</label><input id="input" />`;
    for (const selector of ["span", "label"]) {
      const { combobox, input } = await mount(field);
      expect(press(one(`hp-combobox-input ${selector}`)), selector).toBe(false);
      expect(document.activeElement).toBe(input);
      expect(combobox.open).toBe(true);
    }
  });

  it.each([
    `<button type="button">Clear</button>`,
    `<button type="button"><svg></svg></button>`,
    `<a href="#help">Help</a>`,
    `<label for="outside">Outside</label>`,
    `<input type="checkbox" />`,
    `<select></select>`,
    `<span tabindex="0">Clear</span>`,
    `<span contenteditable>Note</span>`,
    `<span role="button">Clear</span>`,
    // A disabled hp-button, which has no tabindex.
    `<hp-button role="button" aria-disabled="true"><svg></svg></hp-button>`,
  ])("leaves the press to %s", async (other) => {
    const { combobox, control } = await mount(`${other}<input id="input" />`);
    const target = control.firstElementChild!;
    expect(press(target.firstElementChild ?? target)).toBe(true);
    expect(document.activeElement).toBe(document.body);
    expect(combobox.open).toBe(false);
  });

  it("leaves the press on the input to the browser", async () => {
    const { input } = await mount();
    expect(press(input)).toBe(true);
  });

  it("does nothing when the page has cancelled the press", async () => {
    const { combobox, control } = await mount(`<span>Fruit</span><input id="input" />`);
    control.firstElementChild!.addEventListener("mousedown", (event) => event.preventDefault());
    press(control.firstElementChild!);
    expect(document.activeElement).toBe(document.body);
    expect(combobox.open).toBe(false);
  });

  it.each(["hp-combobox", "hp-combobox-input"])("does nothing with a disabled %s", async (tag) => {
    const { combobox, control } = await mount();
    one<HeadlessCombobox>(tag).disabled = true;
    expect(press(control)).toBe(true);
    expect(document.activeElement).toBe(document.body);
    expect(combobox.open).toBe(false);
  });

  it("does not open the list when the input cannot take the focus", async () => {
    const { combobox, control, input } = await mount();
    input.focus = () => {};
    press(control);
    expect(combobox.open).toBe(false);
  });

  it("does nothing on the list", async () => {
    const { combobox } = await mount();
    combobox.open = true;
    expect(press(one("hp-combobox-option"))).toBe(true);
    expect(document.activeElement).toBe(document.body);
  });

  it("works in a shadow root", async () => {
    const { combobox, control, input } = await mount();
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    root.append(combobox);
    document.body.append(host);
    press(control);
    expect(root.activeElement).toBe(input);
    expect(combobox.open).toBe(true);
    combobox.close();
    press(control);
    expect(combobox.open).toBe(true);
    combobox.remove();
  });
});
