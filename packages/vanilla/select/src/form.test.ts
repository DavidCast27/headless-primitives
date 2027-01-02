import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessSelect, HeadlessSelectTrigger } from "./select.js";

beforeAll(installFakeInternals);
afterEach(() => (document.body.innerHTML = ""));

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const markup = (attrs: string, triggerAttrs = "") => `
  <hp-select ${attrs}>
    <hp-select-trigger ${triggerAttrs}><hp-select-value></hp-select-value></hp-select-trigger>
    <hp-select-content>
      <hp-select-item value="a">A</hp-select-item>
      <hp-select-item value="b">B</hp-select-item>
    </hp-select-content>
  </hp-select>`;

const parts = () => ({
  form: document.querySelector("form") as HTMLFormElement,
  select: document.querySelector("hp-select") as HeadlessSelect,
  trigger: document.querySelector("hp-select-trigger") as HeadlessSelectTrigger,
});

async function mount(attrs = `name="x" value="a"`, triggerAttrs = "") {
  document.body.innerHTML = `
    <form>${markup(attrs, triggerAttrs)}</form>
    <form id="other"></form>`;
  await settle();
  return { ...parts(), other: document.getElementById("other") as HTMLFormElement };
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

function eventsOf(select: HeadlessSelect) {
  const names: string[] = [];
  for (const name of ["hp-change", "hp-open", "hp-close", "hp-highlight"]) {
    select.addEventListener(name, () => names.push(name));
  }
  return names;
}

describe("entry of hp-select in the FormData of its form", () => {
  it("is name = value, with no element added to the select", async () => {
    const { form, select } = await mount();
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(select.querySelector("input")).toBeNull();
    expect(select.children).toHaveLength(2);
  });

  it.each([
    ["no value", `name="x"`],
    ["no name", `value="a"`],
  ])("does not exist with %s", async (_, attrs) => {
    expect(entries((await mount(attrs)).form)).toEqual([]);
  });

  // As a native option with value="".
  it("is empty only with an option that has an empty value", async () => {
    const { form, select } = await mount(`name="x" value=""`);
    expect(entries(form)).toEqual([]);
    select.querySelector("hp-select-item")!.setAttribute("value", "");
    expect(entries(form)).toEqual([["x", ""]]);
  });

  it("does not exist after the value is cleared with undefined, as React does", async () => {
    const { form, select } = await mount();
    select.value = undefined as unknown as null;
    expect(select.value).toBeNull();
    expect(entries(form)).toEqual([]);
  });

  it.each<[string, (select: HeadlessSelect) => void]>([
    ["the user", (select) => select.querySelectorAll<HTMLElement>("hp-select-item")[1].click()],
    ["select()", (select) => select.select("b")],
    ["value", (select) => (select.value = "b")],
    ["the attribute", (select) => select.setAttribute("value", "b")],
  ])("follows %s at once", async (_, act) => {
    const { form, select } = await mount();
    act(select);
    expect(entries(form)).toEqual([["x", "b"]]);
    select.clear();
    expect(entries(form)).toEqual([]);
  });

  it("follows name and disabled at once", async () => {
    const { form, select } = await mount();
    select.name = "y";
    expect(entries(form)).toEqual([["y", "a"]]);
    select.disabled = true;
    expect(entries(form)).toEqual([]);
    select.disabled = false;
    expect(entries(form)).toEqual([["y", "a"]]);
  });

  it("uses the properties set before the select is connected", async () => {
    const { other } = await mount();
    const select = document.createElement("hp-select") as HeadlessSelect;
    Object.assign(select, { name: "late", value: "b" });
    other.append(select);
    expect(entries(other)).toEqual([["late", "b"]]);
  });

  it("is one for a clone in place of the original", async () => {
    const { form, select } = await mount();
    select.replaceWith(select.cloneNode(true));
    await settle();
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(form.querySelector("input")).toBeNull();
  });

  it("is not sent without ElementInternals, and the select still works", async () => {
    removeFakeInternals();
    try {
      const { select, trigger } = await mount();
      trigger.click();
      expect(select.open).toBe(true);
      select.select("b");
      expect(select.value).toBe("b");
      expect(select.form).toBeNull();
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-select", () => {
  it.each([
    ["the value", `name="x" value="a"`, "a", "A"],
    ["no value", `name="x" placeholder="Pick"`, null, "Pick"],
  ])("brings back %s of the markup, with no event", async (_, attrs, value, shown) => {
    const { form, select } = await mount(attrs);
    select.select("b");
    const events = eventsOf(select);
    form.reset();
    expect(select.value).toBe(value);
    expect(select.querySelector("hp-select-value")!.textContent).toBe(shown);
    expect(entries(form)).toEqual(value === null ? [] : [["x", value]]);
    expect(events).toEqual([]);
  });

  it("brings back the value of the first connection after a move", async () => {
    const { select, other } = await mount();
    select.value = "b";
    other.append(select);
    other.reset();
    expect(select.value).toBe("a");
  });
});

describe("hp-select restored by the browser", () => {
  it.each(["b", "", null])("gets %j back, with no event", async (value) => {
    const { select } = await mount();
    select.value = value;
    // Saved also while nothing is sent.
    select.disabled = true;
    const state = savedState(select)!;
    select.value = "a";
    const events = eventsOf(select);
    select.formStateRestoreCallback(state);
    expect(select.value).toBe(value);
    expect(events).toEqual([]);
  });

  it("gets the value itself when the browser fills the form in", async () => {
    const { select } = await mount();
    select.formStateRestoreCallback("b", "autocomplete");
    expect(select.value).toBe("b");
  });
});

const look = (trigger: Element) => [
  trigger.getAttribute("aria-disabled"),
  trigger.getAttribute("tabindex"),
];

describe("disabled of hp-select", () => {
  it("takes the trigger out of the tab order and gives its tabindex back", async () => {
    const { select, trigger } = await mount(`name="x"`, `tabindex="3"`);
    select.disabled = true;
    expect(look(trigger)).toEqual(["true", null]);
    select.disabled = false;
    expect(look(trigger)).toEqual(["false", "3"]);
  });

  it("counts together with the one of the trigger", async () => {
    const { select, trigger } = await mount(`name="x" disabled`, "disabled");
    expect(look(trigger)).toEqual(["true", null]);
    select.disabled = false;
    expect(look(trigger)).toEqual(["true", null]);
    trigger.disabled = false;
    await settle();
    expect(look(trigger)).toEqual(["false", "0"]);
  });

  it("does not give back a tabindex that the page removed", async () => {
    const { select, trigger } = await mount();
    trigger.removeAttribute("tabindex");
    select.formDisabledCallback();
    select.value = "b";
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("reaches a trigger that arrives later, and leaves one that moves out", async () => {
    const { select, trigger, other } = await mount(`name="x" disabled`);
    trigger.remove();
    select.prepend(trigger);
    expect(look(trigger)).toEqual(["true", null]);
    const enabled = document.createElement("hp-select");
    other.append(enabled);
    // Empties the cache of happy-dom, which would hide the trigger from the select.
    enabled.append("");
    enabled.append(trigger);
    expect(look(trigger)).toEqual(["false", "0"]);
  });
});

describe.each(["fieldset", "hp-fieldset"])("hp-select in a disabled %s", (tag) => {
  async function mountIn(fieldsetAttrs = "", attrs = `name="x" value="a"`) {
    document.body.innerHTML = `<form><${tag} ${fieldsetAttrs}>${markup(attrs)}</${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") parts().select.formDisabledCallback();
    };
    return { ...parts(), disable };
  }

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, select, trigger, disable } = await mountIn();
    disable(true);
    await settle();
    expect(look(trigger)).toEqual(["true", null]);
    expect(entries(form)).toEqual([]);
    trigger.click();
    expect(select.open).toBe(false);
    for (const key of ["Enter", " ", "ArrowDown", "ArrowUp"]) {
      // Not cancelled: the key keeps what it does in the page.
      expect(press(trigger, key)).toBe(true);
      expect(select.open).toBe(false);
    }
    select.openSelect();
    expect(select.open).toBe(false);
    expect([select.disabled, select.hasAttribute("disabled")]).toEqual([false, false]);

    disable(false);
    await settle();
    expect(look(trigger)).toEqual(["false", "0"]);
    expect(entries(form)).toEqual([["x", "a"]]);
    press(trigger, "Enter");
    expect(select.open).toBe(true);
  });

  it("is disabled from the start, and stays so on its own", async () => {
    const { select, trigger, disable } = await mountIn("disabled", `name="x" disabled`);
    expect(look(trigger)).toEqual(["true", null]);
    disable(false);
    await settle();
    expect(look(trigger)).toEqual(["true", null]);
    disable(true);
    select.disabled = false;
    await settle();
    expect(look(trigger)).toEqual(["true", null]);
    disable(false);
    await settle();
    expect(look(trigger)).toEqual(["false", "0"]);
  });

  it("closes its open list, once", async () => {
    const { select, disable } = await mountIn();
    select.open = true;
    const events = eventsOf(select);
    disable(true);
    await settle();
    expect(select.open).toBe(false);
    expect(events).toEqual(["hp-close"]);
  });

  it("keeps a list that code opened while disabled, also when the value changes", async () => {
    const { select } = await mountIn("disabled");
    select.open = true;
    const events = eventsOf(select);
    select.value = "b";
    await settle();
    expect(select.open).toBe(true);
    expect(events).not.toContain("hp-close");
  });

  it("is enabled when it is moved out", async () => {
    const { form, select, trigger } = await mountIn("disabled");
    form.append(select);
    await settle();
    expect(look(trigger)).toEqual(["false", "0"]);
    expect(entries(form)).toEqual([["x", "a"]]);
  });
});

it("hp-select stays enabled in the first legend of a disabled hp-fieldset", async () => {
  document.body.innerHTML = `
    <form><hp-fieldset disabled>
      <hp-fieldset-legend>${markup(`name="x" value="a"`)}</hp-fieldset-legend>
    </hp-fieldset></form>`;
  await settle();
  const { form, trigger } = parts();
  expect(look(trigger)).toEqual(["false", "0"]);
  expect(entries(form)).toEqual([["x", "a"]]);
});

describe("a click that a label sends to hp-select", () => {
  // The browser, and hp-label, click the element that the label is for.
  it("focuses the trigger and does not open the list", async () => {
    const { select, trigger } = await mount();
    select.click();
    expect(document.activeElement).toBe(trigger);
    expect(select.open).toBe(false);
  });

  it("leaves the focus where it is inside the select, and does nothing when disabled", async () => {
    const { select, trigger } = await mount();
    trigger.insertAdjacentHTML("afterend", `<button id="clear"></button>`);
    const button = document.getElementById("clear")!;
    button.focus();
    select.click();
    expect(document.activeElement).toBe(button);
    button.blur();
    select.disabled = true;
    select.click();
    expect(document.activeElement).not.toBe(trigger);
  });
});

describe("required of hp-select", () => {
  it("only writes aria-required on the trigger", async () => {
    const { form, select, trigger } = await mount(`name="x" required`);
    expect(trigger.getAttribute("aria-required")).toBe("true");
    expect(form.checkValidity()).toBe(true);
    select.required = false;
    expect(trigger.hasAttribute("aria-required")).toBe(false);
  });

  it("keeps the aria-required of the page", async () => {
    const { select, trigger } = await mount(`name="x"`, `aria-required="true"`);
    select.value = "b";
    expect(trigger.getAttribute("aria-required")).toBe("true");
  });
});
