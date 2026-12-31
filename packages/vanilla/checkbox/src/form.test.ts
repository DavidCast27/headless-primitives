import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessCheckbox } from "./checkbox.js";

beforeAll(installFakeInternals);

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(attrs = `name="terms" value="yes" checked`) {
  document.body.innerHTML = `
    <form id="form"><hp-checkbox ${attrs}></hp-checkbox></form>
    <form id="other"></form>`;
  await settle();
  const form = document.getElementById("form") as HTMLFormElement;
  const other = document.getElementById("other") as HTMLFormElement;
  const checkbox = document.querySelector("hp-checkbox") as HeadlessCheckbox;
  return { form, other, checkbox };
}

function press(target: Element, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

function changesOf(checkbox: HeadlessCheckbox) {
  const changes: unknown[] = [];
  checkbox.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail));
  return changes;
}

afterEach(() => (document.body.innerHTML = ""));

describe("name and value of hp-checkbox", () => {
  it("are empty strings by default and add no attribute", async () => {
    const { checkbox } = await mount("checked");
    await checkbox.updateComplete;
    expect([checkbox.name, checkbox.value]).toEqual(["", ""]);
    expect([checkbox.hasAttribute("name"), checkbox.hasAttribute("value")]).toEqual([false, false]);
  });

  it("read their attributes", async () => {
    const { checkbox } = await mount();
    expect([checkbox.name, checkbox.value]).toEqual(["terms", "yes"]);
    checkbox.setAttribute("name", "rules");
    checkbox.setAttribute("value", "accepted");
    expect([checkbox.name, checkbox.value]).toEqual(["rules", "accepted"]);
    checkbox.removeAttribute("name");
    checkbox.removeAttribute("value");
    expect([checkbox.name, checkbox.value]).toEqual(["", ""]);
  });

  it("reflect the properties to the attributes", async () => {
    const { checkbox } = await mount("checked");
    checkbox.name = "terms";
    checkbox.value = "yes";
    await checkbox.updateComplete;
    expect(checkbox.getAttribute("name")).toBe("terms");
    expect(checkbox.getAttribute("value")).toBe("yes");
  });
});

describe("entry of hp-checkbox in the FormData of its form", () => {
  it("is name = value while it is checked", async () => {
    const { form, checkbox } = await mount();
    expect(entries(form)).toEqual([["terms", "yes"]]);
    checkbox.checked = false;
    expect(entries(form)).toEqual([]);
    checkbox.checked = true;
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it("has the value on without a value, as a native checkbox", async () => {
    const { form } = await mount(`name="terms" checked`);
    expect(entries(form)).toEqual([["terms", "on"]]);
  });

  it("does not exist without a name", async () => {
    const { form, checkbox } = await mount(`value="yes"`);
    checkbox.click();
    expect(checkbox.checked).toBe(true);
    expect(entries(form)).toEqual([]);
  });

  it("adds no element to the checkbox", async () => {
    const { checkbox } = await mount();
    expect(checkbox.children).toHaveLength(0);
  });

  // Mixed is a value of `checked` here, so the checkbox is not checked.
  it.each([
    ["attribute", `name="terms" value="yes" checked="mixed"`],
    ["property", `name="terms" value="yes" checked`],
  ])("does not exist while it is mixed by %s", async (how, attrs) => {
    const { form, checkbox } = await mount(attrs);
    if (how === "property") checkbox.checked = "mixed";
    expect(checkbox.getAttribute("aria-checked")).toBe("mixed");
    expect(entries(form)).toEqual([]);
    checkbox.click();
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it.each([
    ["attribute", `name="terms" value="yes" checked disabled`],
    ["property", `name="terms" value="yes" checked`],
  ])("does not exist while it is disabled by %s", async (how, attrs) => {
    const { form, checkbox } = await mount(attrs);
    if (how === "property") checkbox.disabled = true;
    expect(entries(form)).toEqual([]);
    checkbox.disabled = false;
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it("follows the checked attribute", async () => {
    const { form, checkbox } = await mount();
    checkbox.removeAttribute("checked");
    expect(entries(form)).toEqual([]);
    checkbox.setAttribute("checked", "");
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it.each([
    ["a click", (checkbox: HeadlessCheckbox) => checkbox.click()],
    ["Space", (checkbox: HeadlessCheckbox) => press(checkbox, " ")],
    ["toggle()", (checkbox: HeadlessCheckbox) => checkbox.toggle()],
  ])("follows %s, with one hp-change", async (_, act) => {
    const { form, checkbox } = await mount(`name="terms" value="yes"`);
    const changes = changesOf(checkbox);
    act(checkbox);
    expect(entries(form)).toEqual([["terms", "yes"]]);
    act(checkbox);
    expect(entries(form)).toEqual([]);
    expect(changes).toEqual([{ checked: true }, { checked: false }]);
  });

  it("does not change with Enter, which does not toggle a checkbox", async () => {
    const { form, checkbox } = await mount(`name="terms" value="yes"`);
    press(checkbox, "Enter");
    expect(entries(form)).toEqual([]);
  });

  it("follows name and value, set as properties and as attributes", async () => {
    const { form, checkbox } = await mount();
    checkbox.name = "rules";
    checkbox.value = "accepted";
    expect(entries(form)).toEqual([["rules", "accepted"]]);
    checkbox.setAttribute("name", "policy");
    checkbox.setAttribute("value", "1");
    expect(entries(form)).toEqual([["policy", "1"]]);
  });

  it.each([null, undefined, ""])("has its defaults again when they are set to %j", async (v) => {
    const empty = v as unknown as string;
    const { form, checkbox } = await mount();
    checkbox.value = empty;
    expect([checkbox.value, entries(form)]).toEqual(["", [["terms", "on"]]]);
    checkbox.name = empty;
    expect([checkbox.name, entries(form)]).toEqual(["", []]);
    checkbox.name = "terms";
    expect(entries(form)).toEqual([["terms", "on"]]);
  });

  it("uses the properties set before the checkbox is connected", async () => {
    const { other } = await mount();
    const checkbox = document.createElement("hp-checkbox") as HeadlessCheckbox;
    Object.assign(checkbox, { name: "late", value: "y", checked: true });
    other.append(checkbox);
    expect(entries(other)).toEqual([["late", "y"]]);
  });

  it("is one for each checkbox with the same name", async () => {
    const { form, checkbox } = await mount();
    checkbox.insertAdjacentHTML(
      "afterend",
      `<hp-checkbox name="terms" value="b" checked></hp-checkbox><hp-checkbox name="terms" value="c"></hp-checkbox>`,
    );
    expect(entries(form)).toEqual([
      ["terms", "yes"],
      ["terms", "b"],
    ]);
  });
});

describe("hp-checkbox and the form around it", () => {
  it("moves to another form, with the changes made out of the document", async () => {
    const { form, other, checkbox } = await mount();
    expect(checkbox.form).toBe(form);
    checkbox.remove();
    Object.assign(checkbox, { name: "rules", value: "accepted" });
    other.append(checkbox);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["rules", "accepted"]]);
  });

  it("does not share the entry with its clone", async () => {
    const { form, other, checkbox } = await mount();
    const clone = checkbox.cloneNode(true) as HeadlessCheckbox;
    other.append(clone);
    clone.value = "copy";
    expect(entries(other)).toEqual([["terms", "copy"]]);
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it("works without ElementInternals and sends nothing", async () => {
    removeFakeInternals();
    try {
      const { form, checkbox } = await mount(`name="terms"`);
      checkbox.click();
      expect(checkbox.checked).toBe(true);
      expect(entries(form)).toEqual([]);
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-checkbox", () => {
  it.each([
    ["checked", `name="terms" checked`, true, "true"],
    ["not checked", `name="terms"`, false, "false"],
    ["mixed", `name="terms" checked="mixed"`, "mixed", "mixed"],
  ])("brings back %s, without hp-change", async (_, attrs, checked, ariaChecked) => {
    const { checkbox } = await mount(attrs);
    checkbox.click();
    if (checked === true) expect(checkbox.checked).toBe(false);
    const changes = changesOf(checkbox);
    checkbox.formResetCallback();
    expect(checkbox.checked).toBe(checked);
    expect(checkbox.getAttribute("aria-checked")).toBe(ariaChecked);
    expect(changes).toEqual([]);
  });

  it("brings back the state it had when it was first connected", async () => {
    const { form, other } = await mount();
    const checkbox = document.createElement("hp-checkbox") as HeadlessCheckbox;
    checkbox.checked = true;
    other.append(checkbox);
    checkbox.click();
    form.append(checkbox);
    checkbox.formResetCallback();
    expect(checkbox.checked).toBe(true);
  });
});

describe("hp-checkbox restored by the browser", () => {
  it.each([true, false, "mixed"] as const)("gets %s back, without hp-change", async (checked) => {
    const { checkbox } = await mount(`name="terms" disabled`);
    // Saved also while nothing is sent.
    checkbox.checked = checked;
    const state = savedState(checkbox)!;
    checkbox.checked = checked === false;
    const changes = changesOf(checkbox);
    checkbox.formStateRestoreCallback(state);
    expect(checkbox.checked).toBe(checked);
    expect(changes).toEqual([]);
    checkbox.formResetCallback();
    expect(checkbox.checked).toBe(false);
  });
});

describe.each(["fieldset", "hp-fieldset"] as const)("hp-checkbox in a disabled %s", (tag) => {
  async function mountIn(attrs = `name="terms" value="yes" checked`, fieldsetAttrs = "") {
    document.body.innerHTML = `
      <form><${tag} ${fieldsetAttrs}><hp-checkbox ${attrs}></hp-checkbox></${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const checkbox = document.querySelector("hp-checkbox") as HeadlessCheckbox;
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") checkbox.formDisabledCallback();
    };
    return { form: document.querySelector("form")!, checkbox, disable };
  }
  const look = (checkbox: Element) => [
    checkbox.getAttribute("aria-disabled"),
    checkbox.getAttribute("tabindex"),
  ];

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, checkbox, disable } = await mountIn();
    const changes = changesOf(checkbox);
    disable(true);
    // One by one: two that work would cancel out.
    checkbox.click();
    expect(checkbox.checked).toBe(true);
    checkbox.toggle();
    expect(checkbox.checked).toBe(true);
    // The key keeps what it does in the page, such as scrolling.
    expect(press(checkbox, " ").defaultPrevented).toBe(false);
    expect(checkbox.checked).toBe(true);
    expect(changes).toEqual([]);
    expect(look(checkbox)).toEqual(["true", null]);
    expect(entries(form)).toEqual([]);
    expect([checkbox.disabled, checkbox.hasAttribute("disabled")]).toEqual([false, false]);

    disable(false);
    expect(look(checkbox)).toEqual([null, "0"]);
    expect(entries(form)).toEqual([["terms", "yes"]]);
    checkbox.click();
    expect(checkbox.checked).toBe(false);
    expect(changes).toEqual([{ checked: false }]);
  });

  it("follows it when the markup has it disabled", async () => {
    const { form, checkbox, disable } = await mountIn(undefined, "disabled");
    expect(look(checkbox)).toEqual(["true", null]);
    expect(entries(form)).toEqual([]);
    disable(false);
    expect(look(checkbox)).toEqual([null, "0"]);
    expect(entries(form)).toEqual([["terms", "yes"]]);
  });

  it("stays disabled on its own when the fieldset is enabled", async () => {
    const { checkbox, disable } = await mountIn(`name="terms" checked disabled`);
    disable(true);
    disable(false);
    expect([checkbox.disabled, ...look(checkbox)]).toEqual([true, "true", null]);
    disable(true);
    checkbox.disabled = false;
    expect(look(checkbox)).toEqual(["true", null]);
    disable(false);
    expect(look(checkbox)).toEqual([null, "0"]);
  });

  it("gives back the tabindex of the author, also when it is moved out", async () => {
    const { form, checkbox, disable } = await mountIn(`tabindex="-1"`);
    disable(true);
    expect(look(checkbox)).toEqual(["true", null]);
    disable(false);
    expect(look(checkbox)).toEqual([null, "-1"]);
    disable(true);
    form.append(checkbox);
    expect(look(checkbox)).toEqual([null, "-1"]);
  });
});

describe("hp-checkbox in the legend of a disabled hp-fieldset", () => {
  // As in HTML.
  it.each(["legend", "hp-fieldset-legend"])("is sent from the first <%s>", async (legend) => {
    document.body.innerHTML = `
      <form><hp-fieldset>
        <${legend}><hp-checkbox name="plan" value="a" checked></hp-checkbox></${legend}>
      </hp-fieldset></form>`;
    await settle();
    document.querySelector<HTMLElement & { disabled: boolean }>("hp-fieldset")!.disabled = true;
    await settle();
    const element = document.querySelector("hp-checkbox")!;
    expect(element.getAttribute("aria-disabled")).toBeNull();
    expect(element.getAttribute("tabindex")).toBe("0");
    expect(entries(document.querySelector("form"))).toEqual([["plan", "a"]]);
  });
});

describe("formDisabledCallback of hp-checkbox", () => {
  it("does not give back a tabindex that the page removed", async () => {
    const { checkbox } = await mount();
    checkbox.removeAttribute("tabindex");
    checkbox.formDisabledCallback();
    checkbox.disabled = false;
    expect(checkbox.hasAttribute("tabindex")).toBe(false);
  });

  // The browser also calls it on an element that is not in the document.
  it("waits for the checkbox to connect, and then takes it out of the tab sequence", async () => {
    const { other } = await mount();
    const checkbox = document.createElement("hp-checkbox") as HeadlessCheckbox;
    checkbox.disabled = true;
    checkbox.formDisabledCallback();
    expect(checkbox.hasAttribute("aria-checked")).toBe(false);
    checkbox.setAttribute("tabindex", "2");
    other.append(checkbox);
    expect(checkbox.hasAttribute("tabindex")).toBe(false);
    checkbox.disabled = false;
    expect(checkbox.getAttribute("tabindex")).toBe("2");
  });
});

// Without this, a link around it is followed.
describe("click on hp-checkbox", () => {
  it("has its default action prevented", async () => {
    const { checkbox } = await mount();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    checkbox.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
});

describe("required of hp-checkbox", () => {
  it("only writes aria-required and takes no part in form validation", async () => {
    const { form, checkbox } = await mount(`name="terms" required`);
    expect(checkbox.getAttribute("aria-required")).toBe("true");
    expect(form.checkValidity()).toBe(true);
  });
});

// React clears a property with null or undefined.
describe("checked of hp-checkbox set to an empty value", () => {
  it.each([null, undefined])("is false after %s", async (empty) => {
    // Not from true: there, the removed attribute already sets it to false.
    const { form, checkbox } = await mount(`name="terms"`);
    checkbox.checked = empty as unknown as boolean;
    expect(checkbox.checked).toBe(false);
    expect(checkbox.getAttribute("aria-checked")).toBe("false");
    expect(entries(form)).toEqual([]);
  });
});

// Vue writes this for `:checked="false"` when the element is not defined yet.
describe('checked="false" on hp-checkbox', () => {
  const state = (checkbox: HeadlessCheckbox) => [
    checkbox.checked,
    checkbox.getAttribute("aria-checked"),
    checkbox.getAttribute("data-state"),
  ];
  const off = [false, "false", "unchecked"];
  const on = [true, "true", "checked"];

  it("is not checked, sends nothing, and is the state after a reset", async () => {
    const { form, checkbox } = await mount(`name="terms" checked="false"`);
    expect(state(checkbox)).toEqual(off);
    expect(entries(form)).toEqual([]);
    checkbox.checked = true;
    expect(entries(form)).toEqual([["terms", "on"]]);
    form.reset();
    expect(state(checkbox)).toEqual(off);
    expect(entries(form)).toEqual([]);
  });

  it("changes with each click, and hp-change finds the attribute up to date", async () => {
    const { checkbox } = await mount(`checked="false"`);
    const seen: unknown[] = [];
    checkbox.addEventListener("hp-change", (e) =>
      seen.push([(e as CustomEvent).detail.checked, checkbox.getAttribute("checked")]),
    );
    checkbox.click();
    await settle();
    checkbox.click();
    checkbox.click();
    expect(seen).toEqual([
      [true, ""],
      [false, null],
      [true, ""],
    ]);
    await settle();
    expect(checkbox.getAttribute("checked")).toBe("");
  });

  it("clears a checked one, and the other values of the attribute still work", async () => {
    const { form, checkbox } = await mount();
    checkbox.setAttribute("checked", "false");
    expect(state(checkbox)).toEqual(off);
    expect(entries(form)).toEqual([]);
    checkbox.setAttribute("checked", "");
    expect(state(checkbox)).toEqual(on);
    checkbox.setAttribute("checked", "false");
    checkbox.removeAttribute("checked");
    expect(state(checkbox)).toEqual(off);
    checkbox.setAttribute("checked", "true");
    expect(state(checkbox)).toEqual(on);
    checkbox.setAttribute("checked", "mixed");
    expect(state(checkbox)).toEqual(["mixed", "mixed", "mixed"]);
    checkbox.setAttribute("checked", "false");
    expect(state(checkbox)).toEqual(off);
  });

  it("is removed at once, and the attribute stays as it is after that", async () => {
    const { checkbox } = await mount(`checked="false"`);
    expect(checkbox.hasAttribute("checked")).toBe(false);
    const writes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => writes.push(...records));
    observer.observe(checkbox, { attributeFilter: ["checked"] });
    checkbox.setAttribute("checked", "false");
    expect(checkbox.hasAttribute("checked")).toBe(false);
    await settle();
    observer.disconnect();
    // The one above and its removal.
    expect(writes).toHaveLength(2);
    expect(checkbox.hasAttribute("checked")).toBe(false);
  });

  it("is not checked either in a clone, or when it is set out of the document", async () => {
    const { other, checkbox } = await mount(`name="terms" checked="false"`);
    const clone = checkbox.cloneNode(true) as HeadlessCheckbox;
    other.append(clone);
    expect(state(clone)).toEqual(off);
    clone.checked = true;
    clone.remove();
    clone.setAttribute("checked", "false");
    other.append(clone);
    expect(state(clone)).toEqual(off);
    expect(entries(other)).toEqual([]);
  });
});
