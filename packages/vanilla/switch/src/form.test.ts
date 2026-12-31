import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessSwitch } from "./switch.js";

beforeAll(installFakeInternals);

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(attrs = `name="alerts" value="yes" checked`) {
  document.body.innerHTML = `
    <form id="form"><hp-switch ${attrs}></hp-switch></form>
    <form id="other"></form>`;
  await settle();
  const form = document.getElementById("form") as HTMLFormElement;
  const other = document.getElementById("other") as HTMLFormElement;
  const sw = document.querySelector("hp-switch") as HeadlessSwitch;
  return { form, other, sw };
}

function press(target: Element, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

function changesOf(sw: HeadlessSwitch) {
  const changes: unknown[] = [];
  sw.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail));
  return changes;
}

afterEach(() => (document.body.innerHTML = ""));

describe("name and value of hp-switch", () => {
  it("are empty strings by default and add no attribute", async () => {
    const { sw } = await mount("checked");
    await sw.updateComplete;
    expect([sw.name, sw.value]).toEqual(["", ""]);
    expect([sw.hasAttribute("name"), sw.hasAttribute("value")]).toEqual([false, false]);
  });

  it("read their attributes", async () => {
    const { sw } = await mount();
    expect([sw.name, sw.value]).toEqual(["alerts", "yes"]);
    sw.setAttribute("name", "notices");
    sw.setAttribute("value", "accepted");
    expect([sw.name, sw.value]).toEqual(["notices", "accepted"]);
    sw.removeAttribute("name");
    sw.removeAttribute("value");
    expect([sw.name, sw.value]).toEqual(["", ""]);
  });

  it("reflect the properties to the attributes", async () => {
    const { sw } = await mount("checked");
    sw.name = "alerts";
    sw.value = "yes";
    await sw.updateComplete;
    expect(sw.getAttribute("name")).toBe("alerts");
    expect(sw.getAttribute("value")).toBe("yes");
  });
});

describe("entry of hp-switch in the FormData of its form", () => {
  it("is name = value while it is checked", async () => {
    const { form, sw } = await mount();
    expect(entries(form)).toEqual([["alerts", "yes"]]);
    sw.checked = false;
    expect(entries(form)).toEqual([]);
    sw.checked = true;
    expect(entries(form)).toEqual([["alerts", "yes"]]);
  });

  it("has the value on without a value, as a native checkbox", async () => {
    const { form } = await mount(`name="alerts" checked`);
    expect(entries(form)).toEqual([["alerts", "on"]]);
  });

  it("does not exist without a name", async () => {
    const { form, sw } = await mount(`value="yes"`);
    sw.click();
    expect(sw.checked).toBe(true);
    expect(entries(form)).toEqual([]);
  });

  it("adds no element to the switch", async () => {
    const { sw } = await mount();
    expect(sw.children).toHaveLength(0);
  });

  it.each([
    ["attribute", `name="alerts" value="yes" checked disabled`],
    ["property", `name="alerts" value="yes" checked`],
  ])("does not exist while it is disabled by %s", async (how, attrs) => {
    const { form, sw } = await mount(attrs);
    if (how === "property") sw.disabled = true;
    expect(entries(form)).toEqual([]);
    sw.disabled = false;
    expect(entries(form)).toEqual([["alerts", "yes"]]);
  });

  it("follows the checked attribute", async () => {
    const { form, sw } = await mount();
    sw.removeAttribute("checked");
    expect(entries(form)).toEqual([]);
    sw.setAttribute("checked", "");
    expect(entries(form)).toEqual([["alerts", "yes"]]);
  });

  it.each([
    ["a click", (sw: HeadlessSwitch) => sw.click()],
    ["Space", (sw: HeadlessSwitch) => press(sw, " ")],
    ["Enter", (sw: HeadlessSwitch) => press(sw, "Enter")],
    ["toggle()", (sw: HeadlessSwitch) => sw.toggle()],
  ])("follows %s, with one hp-change", async (_, act) => {
    const { form, sw } = await mount(`name="alerts" value="yes"`);
    const changes = changesOf(sw);
    act(sw);
    expect(entries(form)).toEqual([["alerts", "yes"]]);
    act(sw);
    expect(entries(form)).toEqual([]);
    expect(changes).toEqual([{ checked: true }, { checked: false }]);
  });

  it("follows name and value, set as properties and as attributes", async () => {
    const { form, sw } = await mount();
    sw.name = "notices";
    sw.value = "accepted";
    expect(entries(form)).toEqual([["notices", "accepted"]]);
    sw.setAttribute("name", "updates");
    sw.setAttribute("value", "1");
    expect(entries(form)).toEqual([["updates", "1"]]);
  });

  it.each([null, undefined, ""])("has its defaults again when they are set to %j", async (v) => {
    const empty = v as unknown as string;
    const { form, sw } = await mount();
    sw.value = empty;
    expect([sw.value, entries(form)]).toEqual(["", [["alerts", "on"]]]);
    sw.name = empty;
    expect([sw.name, entries(form)]).toEqual(["", []]);
    sw.name = "alerts";
    expect(entries(form)).toEqual([["alerts", "on"]]);
  });

  it("uses the properties set before the switch is connected", async () => {
    const { other } = await mount();
    const sw = document.createElement("hp-switch") as HeadlessSwitch;
    Object.assign(sw, { name: "late", value: "y", checked: true });
    other.append(sw);
    expect(entries(other)).toEqual([["late", "y"]]);
  });

  it("is one for each switch with the same name", async () => {
    const { form, sw } = await mount();
    sw.insertAdjacentHTML(
      "afterend",
      `<hp-switch name="alerts" value="b" checked></hp-switch><hp-switch name="alerts" value="c"></hp-switch>`,
    );
    expect(entries(form)).toEqual([
      ["alerts", "yes"],
      ["alerts", "b"],
    ]);
  });
});

describe("hp-switch and the form around it", () => {
  it("moves to another form, with the changes made out of the document", async () => {
    const { form, other, sw } = await mount();
    expect(sw.form).toBe(form);
    sw.remove();
    Object.assign(sw, { name: "notices", value: "accepted" });
    other.append(sw);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["notices", "accepted"]]);
  });

  it("does not share the entry with its clone", async () => {
    const { form, other, sw } = await mount();
    const clone = sw.cloneNode(true) as HeadlessSwitch;
    other.append(clone);
    clone.value = "copy";
    expect(entries(other)).toEqual([["alerts", "copy"]]);
    expect(entries(form)).toEqual([["alerts", "yes"]]);
  });

  it("works without ElementInternals and sends nothing", async () => {
    removeFakeInternals();
    try {
      const { form, sw } = await mount(`name="alerts"`);
      sw.click();
      expect(sw.checked).toBe(true);
      expect(entries(form)).toEqual([]);
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-switch", () => {
  it.each([
    ["checked", `name="alerts" checked`, true, "true"],
    ["not checked", `name="alerts"`, false, "false"],
  ])("brings back %s, without hp-change", async (_, attrs, checked, ariaChecked) => {
    const { sw } = await mount(attrs);
    sw.click();
    expect(sw.checked).toBe(!checked);
    const changes = changesOf(sw);
    sw.formResetCallback();
    expect(sw.checked).toBe(checked);
    expect(sw.getAttribute("aria-checked")).toBe(ariaChecked);
    expect(changes).toEqual([]);
  });

  it("brings back the state it had when it was first connected", async () => {
    const { form, other } = await mount();
    const sw = document.createElement("hp-switch") as HeadlessSwitch;
    sw.checked = true;
    other.append(sw);
    sw.click();
    form.append(sw);
    sw.formResetCallback();
    expect(sw.checked).toBe(true);
  });
});

describe("hp-switch restored by the browser", () => {
  it.each([true, false])("gets %s back, without hp-change", async (checked) => {
    const { sw } = await mount(`name="alerts" disabled`);
    // Saved also while nothing is sent.
    sw.checked = checked;
    const state = savedState(sw)!;
    sw.checked = !checked;
    const changes = changesOf(sw);
    sw.formStateRestoreCallback(state);
    expect(sw.checked).toBe(checked);
    expect(changes).toEqual([]);
    sw.formResetCallback();
    expect(sw.checked).toBe(false);
  });
});

describe.each(["fieldset", "hp-fieldset"] as const)("hp-switch in a disabled %s", (tag) => {
  async function mountIn(attrs = `name="alerts" value="yes" checked`, fieldsetAttrs = "") {
    document.body.innerHTML = `
      <form><${tag} ${fieldsetAttrs}><hp-switch ${attrs}></hp-switch></${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const sw = document.querySelector("hp-switch") as HeadlessSwitch;
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") sw.formDisabledCallback();
    };
    return { form: document.querySelector("form")!, sw, disable };
  }
  const look = (sw: Element) => [sw.getAttribute("aria-disabled"), sw.getAttribute("tabindex")];

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, sw, disable } = await mountIn();
    const changes = changesOf(sw);
    disable(true);
    // One by one: two that work would cancel out.
    sw.click();
    expect(sw.checked).toBe(true);
    sw.toggle();
    expect(sw.checked).toBe(true);
    // The key keeps what it does in the page, such as scrolling.
    expect(press(sw, " ").defaultPrevented).toBe(false);
    expect(sw.checked).toBe(true);
    expect(changes).toEqual([]);
    expect(look(sw)).toEqual(["true", null]);
    expect(entries(form)).toEqual([]);
    expect([sw.disabled, sw.hasAttribute("disabled")]).toEqual([false, false]);

    disable(false);
    expect(look(sw)).toEqual([null, "0"]);
    expect(entries(form)).toEqual([["alerts", "yes"]]);
    sw.click();
    expect(sw.checked).toBe(false);
    expect(changes).toEqual([{ checked: false }]);
  });

  it("follows it when the markup has it disabled", async () => {
    const { form, sw, disable } = await mountIn(undefined, "disabled");
    expect(look(sw)).toEqual(["true", null]);
    expect(entries(form)).toEqual([]);
    disable(false);
    expect(look(sw)).toEqual([null, "0"]);
    expect(entries(form)).toEqual([["alerts", "yes"]]);
  });

  it("stays disabled on its own when the fieldset is enabled", async () => {
    const { sw, disable } = await mountIn(`name="alerts" checked disabled`);
    disable(true);
    disable(false);
    expect([sw.disabled, ...look(sw)]).toEqual([true, "true", null]);
    disable(true);
    sw.disabled = false;
    expect(look(sw)).toEqual(["true", null]);
    disable(false);
    expect(look(sw)).toEqual([null, "0"]);
  });

  it("gives back the tabindex of the author, also when it is moved out", async () => {
    const { form, sw, disable } = await mountIn(`tabindex="-1"`);
    disable(true);
    expect(look(sw)).toEqual(["true", null]);
    disable(false);
    expect(look(sw)).toEqual([null, "-1"]);
    disable(true);
    form.append(sw);
    expect(look(sw)).toEqual([null, "-1"]);
  });
});

describe("hp-switch in the legend of a disabled hp-fieldset", () => {
  // As in HTML.
  it.each(["legend", "hp-fieldset-legend"])("is sent from the first <%s>", async (legend) => {
    document.body.innerHTML = `
      <form><hp-fieldset>
        <${legend}><hp-switch name="plan" value="a" checked></hp-switch></${legend}>
      </hp-fieldset></form>`;
    await settle();
    document.querySelector<HTMLElement & { disabled: boolean }>("hp-fieldset")!.disabled = true;
    await settle();
    const element = document.querySelector("hp-switch")!;
    expect(element.getAttribute("aria-disabled")).toBeNull();
    expect(element.getAttribute("tabindex")).toBe("0");
    expect(entries(document.querySelector("form"))).toEqual([["plan", "a"]]);
  });
});

describe("formDisabledCallback of hp-switch", () => {
  it("does not give back a tabindex that the page removed", async () => {
    const { sw } = await mount();
    sw.removeAttribute("tabindex");
    sw.formDisabledCallback();
    sw.disabled = false;
    expect(sw.hasAttribute("tabindex")).toBe(false);
  });

  // The browser also calls it on an element that is not in the document.
  it("waits for the switch to connect, and then takes it out of the tab sequence", async () => {
    const { other } = await mount();
    const sw = document.createElement("hp-switch") as HeadlessSwitch;
    sw.disabled = true;
    sw.formDisabledCallback();
    expect(sw.hasAttribute("aria-checked")).toBe(false);
    sw.setAttribute("tabindex", "2");
    other.append(sw);
    expect(sw.hasAttribute("tabindex")).toBe(false);
    sw.disabled = false;
    expect(sw.getAttribute("tabindex")).toBe("2");
  });
});

// Without this, a link around it is followed.
describe("click on hp-switch", () => {
  it("has its default action prevented", async () => {
    const { sw } = await mount();
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    sw.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
  });
});

describe("required of hp-switch", () => {
  it("only writes aria-required and takes no part in form validation", async () => {
    const { form, sw } = await mount(`name="alerts" required`);
    expect(sw.getAttribute("aria-required")).toBe("true");
    expect(form.checkValidity()).toBe(true);
  });
});

// Vue writes this for `:checked="false"` when the element is not defined yet.
describe('checked="false" on hp-switch', () => {
  const state = (sw: HeadlessSwitch) => [
    sw.checked,
    sw.getAttribute("aria-checked"),
    sw.getAttribute("data-state"),
  ];
  const off = [false, "false", "unchecked"];
  const on = [true, "true", "checked"];

  it("is not checked, sends nothing, and is the state after a reset", async () => {
    const { form, sw } = await mount(`name="alerts" checked="false"`);
    expect(state(sw)).toEqual(off);
    expect(entries(form)).toEqual([]);
    sw.checked = true;
    expect(entries(form)).toEqual([["alerts", "on"]]);
    form.reset();
    expect(state(sw)).toEqual(off);
    expect(entries(form)).toEqual([]);
  });

  it("changes with each click, and hp-change finds the attribute up to date", async () => {
    const { sw } = await mount(`checked="false"`);
    const seen: unknown[] = [];
    sw.addEventListener("hp-change", (e) =>
      seen.push([(e as CustomEvent).detail.checked, sw.getAttribute("checked")]),
    );
    sw.click();
    await settle();
    sw.click();
    sw.click();
    expect(seen).toEqual([
      [true, ""],
      [false, null],
      [true, ""],
    ]);
    await settle();
    expect(sw.getAttribute("checked")).toBe("");
  });

  it("clears a checked one, and the other values of the attribute still work", async () => {
    const { form, sw } = await mount();
    sw.setAttribute("checked", "false");
    expect(state(sw)).toEqual(off);
    expect(entries(form)).toEqual([]);
    sw.setAttribute("checked", "");
    expect(state(sw)).toEqual(on);
    sw.setAttribute("checked", "false");
    sw.removeAttribute("checked");
    expect(state(sw)).toEqual(off);
    sw.setAttribute("checked", "true");
    expect(state(sw)).toEqual(on);
  });

  it("is removed at once, and the attribute stays as it is after that", async () => {
    const { sw } = await mount(`checked="false"`);
    expect(sw.hasAttribute("checked")).toBe(false);
    const writes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => writes.push(...records));
    observer.observe(sw, { attributeFilter: ["checked"] });
    sw.setAttribute("checked", "false");
    expect(sw.hasAttribute("checked")).toBe(false);
    await settle();
    observer.disconnect();
    // The one above and its removal.
    expect(writes).toHaveLength(2);
    expect(sw.hasAttribute("checked")).toBe(false);
  });

  it("is not checked either in a clone, or when it is set out of the document", async () => {
    const { other, sw } = await mount(`name="alerts" checked="false"`);
    const clone = sw.cloneNode(true) as HeadlessSwitch;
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
