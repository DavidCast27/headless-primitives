import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";
import { uid } from "@headless-primitives/utils";

beforeAll(installFakeInternals);
afterEach(() => {
  for (const combobox of document.querySelectorAll("hp-combobox")) combobox.remove();
  document.body.innerHTML = "";
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

const OPTIONS = `
  <hp-combobox-option value="a">Apple</hp-combobox-option>
  <hp-combobox-option value="b">Banana</hp-combobox-option>`;

const markup = (attrs = `name="x" value="a"`, options = OPTIONS) => `
  <hp-combobox ${attrs}>
    <hp-combobox-input><input /></hp-combobox-input>
    <hp-combobox-content>${options}</hp-combobox-content>
  </hp-combobox>`;

const one = <T extends Element>(selector: string) => document.querySelector(selector) as T;

const parts = () => ({
  form: one<HTMLFormElement>("form"),
  other: one<HTMLFormElement>("#other"),
  combobox: one<HeadlessCombobox>("hp-combobox"),
  input: one<HTMLInputElement>("hp-combobox-input input"),
  content: one<HTMLElement>("hp-combobox-content"),
});

async function mount(attrs?: string, options?: string) {
  document.body.innerHTML = `<form>${markup(attrs, options)}</form><form id="other"></form>`;
  await settle();
  return parts();
}

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

const click = (target: Element) =>
  target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

function eventsOf(combobox: HeadlessCombobox) {
  const names: string[] = [];
  for (const name of ["hp-change", "hp-open", "hp-close", "hp-highlight"]) {
    combobox.addEventListener(name, () => names.push(name));
  }
  return names;
}

const hiddenIn = (combobox: HeadlessCombobox) =>
  combobox.querySelectorAll('[data-state="hidden"]').length;

describe("entry of hp-combobox in the FormData of its form", () => {
  it("is name = value, with no element added for it", async () => {
    const { form, combobox } = await mount();
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(combobox.querySelectorAll("input")).toHaveLength(1);
  });

  it.each([
    ["no value", `name="x"`],
    ["no name", `value="a"`],
  ])("does not exist with %s", async (_, attrs) => {
    expect(entries((await mount(attrs)).form)).toEqual([]);
  });

  // As a native option with value="".
  it("is empty only with an option that has an empty value", async () => {
    expect(entries((await mount(`name="x" value=""`)).form)).toEqual([]);
    const none = `<hp-combobox-option value="">None</hp-combobox-option>`;
    expect(entries((await mount(`name="x" value=""`, none)).form)).toEqual([["x", ""]]);
  });

  it("does not exist after the value is cleared with undefined, as React does", async () => {
    const { form, combobox } = await mount();
    combobox.value = undefined as unknown as null;
    expect(combobox.value).toBeNull();
    expect(entries(form)).toEqual([]);
  });

  it.each<[string, (elements: ReturnType<typeof parts>) => void]>([
    ["a click", ({ content }) => click(content.querySelector('[value="b"]')!)],
    ["Enter", ({ input }) => (type(input, "ban"), press(input, "Enter"))],
    [
      "Tab",
      ({ input }) => {
        type(input, "an");
        press(input, "End");
        press(input, "Tab");
      },
    ],
    ["select()", ({ combobox }) => combobox.select("b")],
    ["value", ({ combobox }) => (combobox.value = "b")],
    ["the attribute", ({ combobox }) => combobox.setAttribute("value", "b")],
  ])("follows %s at once", async (_, act) => {
    const { form, combobox, input, ...others } = await mount();
    act({ form, combobox, input, ...others });
    expect(entries(form)).toEqual([["x", "b"]]);
    expect(input.value).toBe("Banana");
    combobox.clear();
    expect(entries(form)).toEqual([]);
  });

  it("is the last option that was chosen, whatever the user writes", async () => {
    const { form, combobox, input } = await mount();
    for (const text of ["ban", "nothing", ""]) {
      type(input, text);
      expect(entries(form)).toEqual([["x", "a"]]);
    }
    expect(combobox.value).toBe("a");
  });

  it("follows name and disabled at once", async () => {
    const { form, combobox } = await mount();
    combobox.name = "y";
    expect(entries(form)).toEqual([["y", "a"]]);
    combobox.disabled = true;
    expect(entries(form)).toEqual([]);
    combobox.disabled = false;
    expect(entries(form)).toEqual([["y", "a"]]);
  });

  it("is already there in hp-change", async () => {
    const { form, combobox } = await mount();
    let seen: unknown;
    combobox.addEventListener("hp-change", () => (seen = entries(form)));
    combobox.select("b");
    expect(seen).toEqual([["x", "b"]]);
  });

  it("uses the properties set before the combobox is connected", async () => {
    const { other } = await mount();
    const combobox = document.createElement("hp-combobox") as HeadlessCombobox;
    Object.assign(combobox, { name: "late", value: "b" });
    other.append(combobox);
    expect(entries(other)).toEqual([["late", "b"]]);
  });

  it("goes with the combobox to another form, and to the one of form=id", async () => {
    const { form, other, combobox } = await mount();
    combobox.setAttribute("form", "other");
    expect([entries(form), entries(other)]).toEqual([[], [["x", "a"]]]);
    combobox.removeAttribute("form");
    other.append(combobox);
    expect([entries(form), entries(other)]).toEqual([[], [["x", "a"]]]);
  });

  it("is one for a clone in place of the original", async () => {
    const { form, combobox } = await mount();
    combobox.replaceWith(combobox.cloneNode(true));
    await settle();
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(parts().input.value).toBe("Apple");
  });

  it("is not sent without ElementInternals, and the combobox still works", async () => {
    removeFakeInternals();
    try {
      const { combobox, input } = await mount();
      type(input, "ban");
      press(input, "Enter");
      expect(combobox.value).toBe("b");
      expect(combobox.form).toBeNull();
    } finally {
      installFakeInternals();
    }
  });
});

describe("the text of the input for a value that the page sets", () => {
  it("is the one of its option from the start, with no event", async () => {
    document.body.innerHTML = "";
    const names: string[] = [];
    const note = (event: Event) => names.push(event.type);
    for (const name of ["hp-change", "hp-open"]) document.addEventListener(name, note);
    const { input } = await mount();
    for (const name of ["hp-change", "hp-open"]) document.removeEventListener(name, note);
    expect(input.value).toBe("Apple");
    expect(names).toEqual([]);
  });

  it("comes with the option, when that arrives later", async () => {
    const { content, input, form } = await mount(undefined, "");
    expect(input.value).toBe("");
    expect(entries(form)).toEqual([["x", "a"]]);
    content.insertAdjacentHTML("beforeend", `<hp-combobox-option value="z">Z</hp-combobox-option>`);
    await settle();
    expect(input.value).toBe("");
    // As the parser does: first the element, and then its text.
    const option = document.createElement("hp-combobox-option");
    option.setAttribute("value", "a");
    content.append(option);
    await settle();
    option.append("Apple");
    await settle();
    expect(input.value).toBe("Apple");
    // Once it has come, it is the text of the user.
    option.textContent = "Another";
    await settle();
    expect(input.value).toBe("Apple");
  });

  it.each<[string, string, (elements: ReturnType<typeof parts>) => void]>([
    ["writes", "ban", ({ input }) => type(input, "ban")],
    ["writes and removes it", "", ({ input }) => (type(input, "b"), type(input, ""))],
    ["clears it", "", ({ combobox }) => combobox.clear()],
  ])("does not replace what there is when the user or the page %s", async (_, text, act) => {
    const elements = await mount(undefined, "");
    act(elements);
    elements.content.insertAdjacentHTML("beforeend", OPTIONS);
    await settle();
    expect(elements.input.value).toBe(text);
  });

  // Nobody wrote it: the user opens the list to see what else there is.
  it("does not filter the list until the user writes or chooses", async () => {
    const { combobox, input } = await mount();
    input.focus();
    expect([input.value, combobox.open, hiddenIn(combobox)]).toEqual(["Apple", true, 0]);
    combobox.close();
    combobox.open = true;
    expect(hiddenIn(combobox)).toBe(0);
    type(input, "Appl");
    expect(hiddenIn(combobox)).toBe(1);
    combobox.select("b");
    expect(hiddenIn(combobox)).toBe(1);
  });

  // The browser reads the attribute when the children are there already. happy-dom does not.
  it("does not filter it either when the options are there before the value", async () => {
    await mount();
    const combobox = document.createElement("hp-combobox") as HeadlessCombobox;
    combobox.innerHTML = `<hp-combobox-input></hp-combobox-input>
      <hp-combobox-content>${OPTIONS}</hp-combobox-content>`;
    combobox.setAttribute("value", "b");
    document.body.append(combobox);
    await settle();
    expect(combobox.querySelector("input")!.value).toBe("Banana");
    expect(hiddenIn(combobox)).toBe(0);
  });

  it("does not filter it when code changes the value", async () => {
    const { combobox, input } = await mount();
    combobox.value = "b";
    expect([input.value, hiddenIn(combobox)]).toEqual(["Banana", 0]);
  });

  // A framework writes the value again after hp-change.
  it("leaves the filter of the user when the value is the same, or goes away", async () => {
    const { combobox, input } = await mount();
    combobox.select("b");
    combobox.value = "b";
    expect([input.value, hiddenIn(combobox)]).toEqual(["Banana", 1]);
    type(input, "app");
    combobox.value = null;
    expect([input.value, hiddenIn(combobox)]).toEqual(["app", 1]);
  });

  it("is the one of an input that arrives after it", async () => {
    const { input } = await mount();
    const next = document.createElement("input");
    input.replaceWith(next);
    await settle();
    expect(next.value).toBe("Apple");
  });
});

describe("reset of the form around hp-combobox", () => {
  it.each([
    ["the value and its text", undefined, "a", "Apple"],
    ["no value and no text", `name="x"`, null, ""],
  ])("brings back %s of the markup, with no event", async (_, attrs, value, text) => {
    const { form, combobox, input } = await mount(attrs);
    combobox.select("b");
    type(input, "something");
    combobox.open = false;
    const events = eventsOf(combobox);
    form.reset();
    expect([combobox.value, input.value]).toEqual([value, text]);
    expect(entries(form)).toEqual(value ? [["x", value]] : []);
    expect(events).toEqual([]);
    expect(hiddenIn(combobox)).toBe(0);
  });

  it("shows all the options again when only the text has changed", async () => {
    const { form, combobox, input } = await mount();
    type(input, "App");
    combobox.close();
    expect(hiddenIn(combobox)).toBe(1);
    form.reset();
    expect([input.value, hiddenIn(combobox)]).toEqual(["Apple", 0]);
  });

  it("brings back the value of the first connection after a move", async () => {
    const { other, combobox, input } = await mount();
    combobox.value = "b";
    other.append(combobox);
    other.reset();
    expect([combobox.value, input.value]).toEqual(["a", "Apple"]);
  });

  it("brings back the text of an option that arrived after the value", async () => {
    const { form, content, combobox, input } = await mount(undefined, "");
    content.insertAdjacentHTML("beforeend", OPTIONS);
    combobox.value = "b";
    form.reset();
    expect([combobox.value, input.value]).toEqual(["a", "Apple"]);
  });

  it("of another form, with the input in it, leaves the value and its text", async () => {
    const { form, combobox, input } = await mount(`name="x" value="a" form="other"`);
    combobox.select("b");
    form.reset();
    input.value = "";
    await settle();
    expect([combobox.value, input.value]).toEqual(["b", "Banana"]);
  });

  it("forgets the option that the keys had reached", async () => {
    const { form, combobox, input } = await mount(`name="x"`);
    input.focus();
    press(input, "End");
    form.reset();
    press(input, "Tab");
    expect(combobox.value).toBeNull();
  });
});

describe("hp-combobox restored by the browser", () => {
  async function restoreAfter(act: (elements: ReturnType<typeof parts>) => void) {
    const elements = await mount();
    act(elements);
    const state = savedState(elements.combobox)!;
    const next = await mount();
    const events = eventsOf(next.combobox);
    next.combobox.formStateRestoreCallback(state);
    expect(events).toEqual([]);
    return [next.combobox.value, next.input.value];
  }

  it("gets back its value and its text", async () => {
    expect(await restoreAfter(({ combobox }) => combobox.select("b"))).toEqual(["b", "Banana"]);
    expect(await restoreAfter(({ combobox }) => combobox.clear())).toEqual([null, ""]);
  });

  it("gets back a text that is not the one of the value", async () => {
    expect(await restoreAfter(({ input }) => type(input, "some"))).toEqual(["a", "some"]);
  });

  it("gets it back also while nothing was sent", async () => {
    const restored = await restoreAfter(({ combobox }) => {
      combobox.select("b");
      combobox.disabled = true;
    });
    expect(restored).toEqual(["b", "Banana"]);
  });

  it("gets the text of an option that arrives later", async () => {
    const first = await mount(undefined, "");
    const state = savedState(first.combobox)!;
    const { combobox, content, input } = await mount(`name="x"`, "");
    combobox.formStateRestoreCallback(state);
    content.insertAdjacentHTML("beforeend", OPTIONS);
    await settle();
    expect([combobox.value, input.value]).toEqual(["a", "Apple"]);
  });

  it("takes a plain value from the autofill", async () => {
    const { combobox, input } = await mount();
    combobox.formStateRestoreCallback("b", "autocomplete");
    expect([combobox.value, input.value]).toEqual(["b", "Banana"]);
  });
});

describe.each(["fieldset", "hp-fieldset"])("hp-combobox in a disabled %s", (tag) => {
  async function mountIn(fieldsetAttrs = "", attrs?: string) {
    document.body.innerHTML = `<form><${tag} ${fieldsetAttrs}>${markup(attrs)}</${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") parts().combobox.formDisabledCallback();
    };
    return { ...parts(), disable };
  }

  const isBlocked = () => {
    const { input } = parts();
    const states = [input.disabled, input.getAttribute("aria-disabled") === "true"];
    expect(new Set(states).size, String(states)).toBe(1);
    return states[0];
  };

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, combobox, content, disable } = await mountIn();
    expect(isBlocked()).toBe(false);
    disable(true);
    expect(isBlocked()).toBe(true);
    expect(entries(form)).toEqual([]);
    expect([combobox.disabled, combobox.hasAttribute("disabled")]).toEqual([false, false]);

    const events = eventsOf(combobox);
    combobox.openCombobox();
    click(content.querySelector('[value="b"]')!);
    expect([combobox.open, combobox.value, events]).toEqual([false, "a", []]);

    // Code still can, and it is sent when the fieldset is enabled.
    combobox.value = "b";
    expect(isBlocked()).toBe(true);
    disable(false);
    await settle();
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "b"]]);
  });

  it("is disabled from the start, and stays so on its own", async () => {
    const { combobox, disable } = await mountIn("disabled", `name="x" disabled`);
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(true);
    disable(true);
    combobox.disabled = false;
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(false);
  });

  it("closes its list, once", async () => {
    const { combobox, input, disable } = await mountIn();
    const events = eventsOf(combobox);
    input.focus();
    disable(true);
    expect(combobox.open).toBe(false);
    await settle();
    expect(events.filter((name) => name !== "hp-highlight")).toEqual(["hp-open", "hp-close"]);
  });

  it("closes its list when it is moved into it, and is enabled when it is moved out", async () => {
    const { form, combobox } = await mountIn("disabled");
    form.append(combobox);
    await settle();
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "a"]]);
    combobox.open = true;
    one(tag).append(combobox);
    await settle();
    expect(isBlocked()).toBe(true);
    expect(combobox.open).toBe(false);
  });
});

it("hp-combobox stays enabled in the first legend of a disabled hp-fieldset", async () => {
  document.body.innerHTML = `
    <form><hp-fieldset disabled>
      <hp-fieldset-legend>${markup()}</hp-fieldset-legend>
    </hp-fieldset></form>`;
  await settle();
  expect(parts().input.disabled).toBe(false);
  expect(entries(parts().form)).toEqual([["x", "a"]]);
});

it("a disabled hp-combobox-input still sends the value, as a disabled trigger of a select", async () => {
  const { form, combobox } = await mount();
  one<HeadlessCombobox>("hp-combobox-input").disabled = true;
  expect(entries(form)).toEqual([["x", "a"]]);
  // Nothing wrote the entry again until now.
  combobox.value = "b";
  expect(entries(form)).toEqual([["x", "b"]]);
});

describe("a click that a label sends to hp-combobox", () => {
  // The browser, and hp-label, click the element that the label is for.
  it("focuses the input and opens the list, as one on the input", async () => {
    const { combobox, input } = await mount();
    const events = eventsOf(combobox);
    combobox.click();
    expect(document.activeElement).toBe(input);
    expect(events.filter((name) => name !== "hp-highlight")).toEqual(["hp-open"]);
    combobox.close();
    combobox.click();
    expect(combobox.open).toBe(true);
  });

  it("does nothing while it is disabled, and is not the one on a part", async () => {
    const { combobox, content } = await mount();
    content.click();
    expect(document.activeElement).toBe(document.body);
    combobox.disabled = true;
    combobox.click();
    expect(combobox.open).toBe(false);
  });
});

describe("the name that a label gives to the input", () => {
  const nameOf = (input: Element) =>
    (input.getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent)
      .join(" ");

  /** happy-dom has no `internals.labels`: the label is the one around the combobox. */
  async function mountLabelled(input = "<input />") {
    const html = markup().replace("<input />", input);
    document.body.innerHTML = `<div><label>Fruit</label>${html}</div>`;
    const setLabels = (combobox: HeadlessCombobox) => {
      const { internals } = combobox as unknown as { internals: object };
      const get = () => combobox.parentElement?.querySelectorAll("label") ?? [];
      Object.defineProperty(internals, "labels", { configurable: true, get });
    };
    setLabels(parts().combobox);
    await settle();
    return { ...parts(), setLabels };
  }

  it("goes with the input that is in use", async () => {
    const { input } = await mountLabelled();
    expect(nameOf(input)).toBe("Fruit");
    const next = document.createElement("input");
    input.before(next);
    input.type = "checkbox";
    await settle();
    expect(nameOf(next)).toBe("Fruit");
    expect(input.hasAttribute("aria-labelledby")).toBe(false);
  });

  it("is the one of its own label in a copy", async () => {
    const { combobox, setLabels } = await mountLabelled();
    const copy = combobox.parentElement!.cloneNode(true) as HTMLElement;
    copy.querySelector("label")!.textContent = "Color";
    document.body.append(copy);
    setLabels(copy.querySelector("hp-combobox")!);
    await settle();
    expect(nameOf(copy.querySelector("input")!)).toBe("Color");
    expect(nameOf(parts().input)).toBe("Fruit");
  });

  it("leaves the id that the page gave to its label", async () => {
    document.body.innerHTML = `<div><label>Fruit</label>${markup()}</div>`;
    const { combobox, input } = parts();
    const label = one<HTMLLabelElement>("label");
    const id = (label.id = uid());
    const { internals } = combobox as unknown as { internals: object };
    Object.defineProperty(internals, "labels", { configurable: true, value: [label] });
    await settle();
    expect([label.id, input.getAttribute("aria-labelledby")]).toEqual([id, id]);
  });

  it("follows a label that arrives later, when the user gets to the input", async () => {
    const { combobox, input } = await mount();
    const label = document.createElement("label");
    label.textContent = "Late";
    document.body.append(label);
    const { internals } = combobox as unknown as { internals: object };
    Object.defineProperty(internals, "labels", { configurable: true, value: [label] });
    input.focus();
    expect(nameOf(input)).toBe("Late");
  });

  it.each([`aria-label="Mine"`, `aria-labelledby="mine"`])("leaves %s", async (attribute) => {
    const { input } = await mountLabelled(`<input ${attribute} />`);
    expect(input.outerHTML).toContain(attribute);
    expect(input.hasAttribute("aria-label")).toBe(!input.hasAttribute("aria-labelledby"));
  });
});

it("the browser does not offer its own list, unless the page asks for it", async () => {
  expect((await mount()).input.getAttribute("autocomplete")).toBe("off");
  document.body.innerHTML = markup().replace("<input", `<input autocomplete="country"`);
  await settle();
  expect(parts().input.getAttribute("autocomplete")).toBe("country");
});
