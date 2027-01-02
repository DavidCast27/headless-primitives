import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../../button/src/index.js";
import "../../toggle/src/index.js";
import "../../toggle-group/src/index.js";
import "./index.js";

type Button = HTMLElement & { disabled: boolean };
type Group = HTMLElement & { disabled: boolean };

// The state is read again in a microtask when a native fieldset changes.
const settle = () => new Promise((resolve) => setTimeout(resolve));
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

// Complete before it is connected: with innerHTML, happy-dom connects a parent first.
function mount(html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(document.importNode(root, true));
}
const get = <T extends HTMLElement = Button>(id: string) => document.getElementById(id) as T;

/** How many of the ways to activate the button did something. */
function activations(button: Button) {
  const heard = vi.fn();
  const events = ["click", "hp-change", "hp-toggle-press"];
  const targets = [button, document.body];
  for (const target of targets) events.forEach((name) => target.addEventListener(name, heard));
  button.click();
  button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  for (const key of ["Enter", " "]) {
    button.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  }
  for (const target of targets) events.forEach((name) => target.removeEventListener(name, heard));
  return heard.mock.calls.length;
}

function expectDisabled(button: Button) {
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(button.hasAttribute("tabindex")).toBe(false);
  expect(activations(button)).toBe(0);
}

function expectEnabled(button: Button, tabindex = "0") {
  expect(button.hasAttribute("aria-disabled")).toBe(false);
  expect(button.getAttribute("tabindex")).toBe(tabindex);
  expect(activations(button)).toBeGreaterThan(0);
}

afterEach(() => (document.body.innerHTML = ""));

describe.each(["hp-button", "hp-toggle"])("%s", (tag) => {
  describe.each([
    ["hp-fieldset", "hp-fieldset-legend"],
    ["fieldset", "legend"],
  ])("in %s", (fieldset, legend) => {
    const button = `<${tag} id="button">B</${tag}>`;

    it.each(["", "disabled"])("follows a fieldset that starts %j", async (attribute) => {
      mount(`<${fieldset} id="group" ${attribute}><div>${button}</div></${fieldset}>`);
      await frame();
      for (const disabled of [true, false, true, false]) {
        get<Group>("group").disabled = disabled;
        await settle();
        if (disabled) expectDisabled(get("button"));
        else expectEnabled(get("button"));
        expect(get("button").disabled).toBe(false);
        expect(get("button").hasAttribute("disabled")).toBe(false);
      }
    });

    it("does not react right after the fieldset is disabled", () => {
      mount(`<${fieldset} id="group">${button}</${fieldset}>`);
      get<Group>("group").disabled = true;
      expect(activations(get("button"))).toBe(0);
    });

    it("keeps its own disabled", async () => {
      mount(
        `<${fieldset} id="group" disabled><${tag} id="button" disabled>B</${tag}></${fieldset}>`,
      );
      await frame();
      get<Group>("group").disabled = false;
      await settle();
      expectDisabled(get("button"));
      expect(get("button").disabled).toBe(true);

      get<Group>("group").disabled = true;
      get("button").disabled = false;
      await settle();
      expectDisabled(get("button"));
      get<Group>("group").disabled = false;
      await settle();
      expectEnabled(get("button"));
    });

    it("gets back the tabindex that it had", async () => {
      mount(`<${fieldset} id="group">${button}</${fieldset}>`);
      await frame();
      get("button").setAttribute("tabindex", "-1");
      get<Group>("group").disabled = true;
      await settle();
      get<Group>("group").disabled = false;
      await settle();
      expectEnabled(get("button"), "-1");
    });

    it("does not write its tabindex again when nothing changes for it", async () => {
      mount(`<${fieldset} id="group" disabled>
        <${legend}>${button}</${legend}>
      </${fieldset}>`);
      await frame();
      get("button").setAttribute("tabindex", "-1");
      get<Group>("group").disabled = false;
      await settle();
      get<Group>("group").disabled = true;
      await settle();
      expectEnabled(get("button"), "-1");
    });

    it("keeps the aria-disabled of the author where the fieldset does not disable it", async () => {
      mount(`<${fieldset} id="group"><${legend}>${button}</${legend}></${fieldset}>`);
      await frame();
      get("button").setAttribute("aria-disabled", "true");
      for (const disabled of [true, false]) {
        get<Group>("group").disabled = disabled;
        await settle();
        expect(get("button").getAttribute("aria-disabled")).toBe("true");
      }
    });

    it.each(["hp-fieldset", "fieldset"])("is disabled by either of two, with %s", async (outer) => {
      mount(`<${outer} id="outer"><${fieldset} id="inner">${button}</${fieldset}></${outer}>`);
      await frame();
      for (const [outerOn, innerOn] of [
        [true, false],
        [true, true],
        [false, true],
        [false, false],
      ]) {
        get<Group>("outer").disabled = outerOn;
        get<Group>("inner").disabled = innerOn;
        await settle();
        if (outerOn || innerOn) expectDisabled(get("button"));
        else expectEnabled(get("button"));
      }
    });

    it("stays enabled only in the first legend", async () => {
      mount(`<${fieldset} id="group" disabled>
        <${legend} id="first"><${tag} id="a">A</${tag}></${legend}>
        <${legend} id="second"><span><${tag} id="b">B</${tag}></span></${legend}>
      </${fieldset}>`);
      await frame();
      expectEnabled(get("a"));
      expectDisabled(get("b"));

      const first = get("first");
      first.remove();
      await settle();
      expectEnabled(get("b"));

      get("group").prepend(first);
      await settle();
      expectEnabled(get("a"));
      expectDisabled(get("b"));
    });

    it("follows the fieldset where it is now", async () => {
      mount(`<${fieldset} id="group" disabled></${fieldset}><div id="outside"></div>`);
      await frame();
      const late = document.createElement(tag) as Button;
      get("group").append(late);
      expectDisabled(late);

      get("outside").append(late);
      expectEnabled(late);
      get("group").append(late);
      expectDisabled(late);
      late.remove();
      document.body.append(late);
      expectEnabled(late);

      get<Group>("group").disabled = false;
      await settle();
      get<Group>("group").disabled = true;
      await settle();
      expectEnabled(late);
    });
  });

  // As in a native button. A framework can add its listener before the element is connected.
  it.each([false, true])("gives no click to its own listeners, capture %s", (capture) => {
    const button = document.createElement(tag) as Button;
    const onClick = vi.fn();
    button.addEventListener("click", onClick, capture);
    button.append(document.createElement("span"));
    document.body.append(button);

    button.disabled = true;
    button.click();
    button.querySelector("span")!.click();
    button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(onClick).not.toHaveBeenCalled();

    button.disabled = false;
    button.click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe.each(["hp-fieldset", "fieldset"])("hp-toggle of a group in %s", (fieldset) => {
  const toggles = () => [...document.querySelectorAll<Button>("hp-toggle")];
  const tabindexes = () => toggles().map((toggle) => toggle.getAttribute("tabindex"));
  const isOff = (toggle: Button) => toggle.getAttribute("aria-disabled") === "true";
  const group = () => document.querySelector<Group & { value: string[] }>("hp-toggle-group")!;

  async function frames() {
    for (let i = 0; i < 4; i++) await frame();
  }

  async function setDisabled(element: Group, disabled: boolean) {
    element.disabled = disabled;
    await frames();
  }

  describe.each(["single", "multiple"])("type %s", (type) => {
    beforeEach(async () => {
      mount(`<${fieldset} id="group"><hp-toggle-group type="${type}" value="b">
        <hp-toggle value="a">A</hp-toggle>
        <hp-toggle value="b">B</hp-toggle>
        <hp-toggle value="c" disabled>C</hp-toggle>
      </hp-toggle-group></${fieldset}>`);
      await frames();
    });

    it("cannot be used, and comes back as it was", async () => {
      expect(tabindexes()).toEqual(["-1", "0", null]);

      await setDisabled(get<Group>("group"), true);
      expect(tabindexes()).toEqual([null, null, null]);
      for (const toggle of toggles()) {
        expect(toggle.getAttribute("aria-disabled")).toBe("true");
        expect(activations(toggle)).toBe(0);
      }
      // Only the author writes this one, as in a native fieldset.
      expect(toggles().map((toggle) => toggle.hasAttribute("disabled"))).toEqual([
        false,
        false,
        true,
      ]);
      expect(group().value).toEqual(["b"]);
      expect(toggles().map((toggle) => toggle.disabled)).toEqual([false, false, true]);

      await setDisabled(get<Group>("group"), false);
      expect(tabindexes()).toEqual(["-1", "0", null]);
      expect(toggles().map((toggle) => toggle.hasAttribute("disabled"))).toEqual([
        false,
        false,
        true,
      ]);
      toggles()[0].click();
      expect(group().value).toContain("a");
    });

    // hp-toggle-group handles them, and one of an older version does not look at the fieldset.
    it("keeps Space and Enter from the group", async () => {
      await setDisabled(get<Group>("group"), true);
      const onKeyDown = vi.fn();
      group().addEventListener("keydown", onKeyDown);
      activations(toggles()[0]);
      expect(onKeyDown).not.toHaveBeenCalled();
    });

    it("is disabled by the fieldset or by the group", async () => {
      await setDisabled(get<Group>("group"), true);
      await setDisabled(group(), true);
      await setDisabled(get<Group>("group"), false);
      expect(toggles().every(isOff)).toBe(true);

      await setDisabled(get<Group>("group"), true);
      await setDisabled(group(), false);
      expect(toggles().every(isOff)).toBe(true);

      await setDisabled(get<Group>("group"), false);
      expect(tabindexes()).toEqual(["-1", "0", null]);
    });

    it("applies a change of its own attribute when the fieldset is enabled", async () => {
      await setDisabled(get<Group>("group"), true);
      toggles()[0].setAttribute("disabled", "");
      toggles()[2].removeAttribute("disabled");
      await frames();
      expect(toggles().every(isOff)).toBe(true);

      await setDisabled(get<Group>("group"), false);
      expect(tabindexes()).toEqual([null, "0", "-1"]);
    });

    // What `?disabled` of Lit does, in a page that disables the fieldset and the toggle for
    // different reasons.
    it.each([
      ["in the render that enables the fieldset", false],
      ["while the fieldset is disabled", true],
    ])("keeps a disabled that the page sets %s", async (_, isSetBefore) => {
      await setDisabled(get<Group>("group"), true);
      const [first] = toggles();
      if (isSetBefore) {
        first.toggleAttribute("disabled", true);
        await setDisabled(get<Group>("group"), false);
      } else {
        get<Group>("group").disabled = false;
        first.toggleAttribute("disabled", true);
        await frames();
      }
      expect(first.disabled).toBe(true);
      expect(first.hasAttribute("disabled")).toBe(true);
      expectDisabled(first);
      expect(tabindexes()).toEqual([null, "0", null]);
    });

    it("works in a clone that is enabled", async () => {
      await setDisabled(get<Group>("group"), true);
      const clone = get("group").cloneNode(true) as Group;
      get("group").replaceWith(clone);
      await frames();
      expect(toggles().every(isOff)).toBe(true);
      await setDisabled(clone, false);
      expect(tabindexes()).toEqual(["-1", "0", null]);
    });

    it("leaves the disabled of the fieldset behind when it moves out", async () => {
      await setDisabled(get<Group>("group"), true);
      document.body.append(group());
      await frames();
      expect(tabindexes()).toEqual(["-1", "0", null]);

      await setDisabled(get<Group>("group"), false);
      await setDisabled(get<Group>("group"), true);
      const [first] = toggles();
      get("group").append(first);
      expect(first.getAttribute("aria-disabled")).toBe("true");
      expect(first.hasAttribute("disabled")).toBe(false);
      expect(activations(first)).toBe(0);
    });
  });
});
