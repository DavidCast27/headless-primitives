import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { html, render } from "lit";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessRadio, HeadlessRadioGroup } from "./radio-group.js";

beforeAll(installFakeInternals);

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(groupAttrs = `name="plan" value="a"`, firstRadioAttrs = "") {
  document.body.innerHTML = `
    <form id="form">
      <hp-radio-group ${groupAttrs}>
        <hp-radio value="a" ${firstRadioAttrs}></hp-radio>
        <hp-radio value="b"></hp-radio>
        <hp-radio value="c"></hp-radio>
      </hp-radio-group>
    </form>
    <form id="other"></form>`;
  await settle();
  const form = document.getElementById("form") as HTMLFormElement;
  const other = document.getElementById("other") as HTMLFormElement;
  const group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
  const [a, b, c] = document.querySelectorAll<HeadlessRadio>("hp-radio");
  return { form, other, group, a, b, c };
}

const tabindexes = () =>
  Array.from(document.querySelectorAll("hp-radio")).map((radio) => radio.getAttribute("tabindex"));

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

afterEach(() => (document.body.innerHTML = ""));

describe("name of hp-radio-group", () => {
  it("is an empty string by default and adds no attribute", async () => {
    const { group } = await mount(`value="a"`);
    await group.updateComplete;
    expect(group.name).toBe("");
    expect(group.hasAttribute("name")).toBe(false);
  });

  it("reads the attribute", async () => {
    const { group } = await mount();
    expect(group.name).toBe("plan");
    group.setAttribute("name", "tier");
    expect(group.name).toBe("tier");
    group.removeAttribute("name");
    expect(group.name).toBe("");
  });

  it("reflects the property to the attribute", async () => {
    const { group } = await mount(`value="a"`);
    group.name = "plan";
    await group.updateComplete;
    expect(group.getAttribute("name")).toBe("plan");
  });

  it.each([null, undefined, ""])("reads back as an empty string after %s", async (empty) => {
    const { group } = await mount();
    group.name = empty as unknown as string;
    expect(group.name).toBe("");
  });
});

describe("entry of hp-radio-group in the FormData of its form", () => {
  it("is name = value of the checked radio", async () => {
    const { form } = await mount();
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("does not exist without a name", async () => {
    const { form, b } = await mount(`value="a"`);
    b.click();
    expect(entries(form)).toEqual([]);
  });

  it("adds no element to the group", async () => {
    const { group } = await mount();
    expect(Array.from(group.children).map((child) => child.localName)).toEqual([
      "hp-radio",
      "hp-radio",
      "hp-radio",
    ]);
  });

  it("does not exist while no radio is checked", async () => {
    const { form, group, b } = await mount(`name="plan"`);
    expect(entries(form)).toEqual([]);
    b.click();
    expect(entries(form)).toEqual([["plan", "b"]]);
    group.value = "";
    expect(entries(form)).toEqual([]);
  });

  it("does not exist while the value is not the value of any radio", async () => {
    const { form, group } = await mount(`name="plan" value="zzz"`);
    expect(entries(form)).toEqual([]);
    group.value = "c";
    expect(entries(form)).toEqual([["plan", "c"]]);
    group.value = "zzz";
    expect(entries(form)).toEqual([]);
  });

  it.each([
    ["attribute", `name="plan" value="a" disabled`],
    ["property", `name="plan" value="a"`],
  ])("does not exist while the group is disabled by %s", async (how, attrs) => {
    const { form, group } = await mount(attrs);
    if (how === "property") group.disabled = true;
    expect(entries(form)).toEqual([]);
    group.disabled = false;
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("does not exist while the checked radio is disabled, as with a native radio", async () => {
    const { form, a } = await mount(`name="plan" value="a"`, "disabled");
    expect(entries(form)).toEqual([]);
    a.disabled = false;
    expect(entries(form)).toEqual([["plan", "a"]]);
    a.disabled = true;
    expect(entries(form)).toEqual([]);
  });

  it("is not affected by a disabled radio that is not the checked one", async () => {
    const { form, group } = await mount(`name="plan" value="b"`, "disabled");
    expect(entries(form)).toEqual([["plan", "b"]]);
    group.value = "a";
    expect(entries(form)).toEqual([]);
  });

  it("follows value set as a property and as an attribute", async () => {
    const { form, group } = await mount();
    group.value = "b";
    expect(entries(form)).toEqual([["plan", "b"]]);
    group.setAttribute("value", "c");
    expect(entries(form)).toEqual([["plan", "c"]]);
  });

  it("follows a click on a radio", async () => {
    const { form, c } = await mount();
    c.click();
    expect(entries(form)).toEqual([["plan", "c"]]);
  });

  it.each([
    ["ArrowDown", "b"],
    ["ArrowRight", "b"],
    ["ArrowUp", "c"],
    ["ArrowLeft", "c"],
    ["End", "c"],
  ])("follows %s on the checked radio", async (key, value) => {
    const { form, a } = await mount();
    a.focus();
    press(a, key);
    expect(entries(form)).toEqual([["plan", value]]);
  });

  it("follows Space on a radio that is not checked", async () => {
    const { form, b } = await mount();
    b.focus();
    press(b, " ");
    expect(entries(form)).toEqual([["plan", "b"]]);
  });

  it("follows name set as a property and as an attribute", async () => {
    const { form, group } = await mount();
    group.name = "tier";
    expect(entries(form)).toEqual([["tier", "a"]]);
    group.setAttribute("name", "level");
    expect(entries(form)).toEqual([["level", "a"]]);
  });

  it.each([
    ["null", (group: HeadlessRadioGroup) => (group.name = null as unknown as string)],
    ["undefined", (group: HeadlessRadioGroup) => (group.name = undefined as unknown as string)],
    ["an empty string", (group: HeadlessRadioGroup) => (group.name = "")],
    ["a removed attribute", (group: HeadlessRadioGroup) => group.removeAttribute("name")],
  ])("goes away when name is cleared with %s", async (_, clear) => {
    const { form, group } = await mount();
    clear(group);
    expect(entries(form)).toEqual([]);
    group.name = "plan";
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("follows the checked radio when it leaves and comes back", async () => {
    const { form, group, a } = await mount();
    a.remove();
    expect(entries(form)).toEqual([]);
    group.prepend(a);
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("follows the value of a radio", async () => {
    const { form, a } = await mount();
    a.value = "other";
    expect(entries(form)).toEqual([]);
    a.value = "a";
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("uses name and value set as properties before the group is connected", async () => {
    const { form } = await mount(`value="a"`);
    form.innerHTML = "";
    const group = document.createElement("hp-radio-group") as HeadlessRadioGroup;
    group.name = "late";
    group.value = "y";
    group.innerHTML = `<hp-radio value="x"></hp-radio><hp-radio value="y"></hp-radio>`;
    form.append(group);
    expect(entries(form)).toEqual([["late", "y"]]);
  });

  it("is still there after the frame that follows the connection", async () => {
    const { form } = await mount();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(entries(form)).toEqual([["plan", "a"]]);
  });
});

describe("hp-radio-group and the form around it", () => {
  it("works without a form", async () => {
    document.body.innerHTML = `
      <hp-radio-group name="plan" value="a">
        <hp-radio value="a"></hp-radio><hp-radio value="b"></hp-radio>
      </hp-radio-group>`;
    await settle();
    const group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    const [, b] = document.querySelectorAll<HeadlessRadio>("hp-radio");
    b.click();
    expect(group.value).toBe("b");
    expect(group.form).toBeNull();
  });

  it("moves with the group to another form", async () => {
    const { form, other, group, b } = await mount();
    other.append(group);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["plan", "a"]]);
    b.click();
    expect(entries(other)).toEqual([["plan", "b"]]);
  });

  it("comes back when the group is removed and added again", async () => {
    const { form, group } = await mount();
    group.remove();
    expect(entries(form)).toEqual([]);
    form.append(group);
    await settle();
    group.remove();
    form.append(group);
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("follows changes made while the group is out of the document", async () => {
    const { form, group } = await mount();
    group.remove();
    group.value = "b";
    group.name = "tier";
    form.append(group);
    expect(entries(form)).toEqual([["tier", "b"]]);
  });

  it("of a clone is its own", async () => {
    const { form, other, group } = await mount();
    const clone = group.cloneNode(true) as HeadlessRadioGroup;
    other.append(clone);
    await settle();
    expect(entries(other)).toEqual([["plan", "a"]]);
    clone.value = "b";
    expect(entries(other)).toEqual([["plan", "b"]]);
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("is there when the markup of a live group is parsed again", async () => {
    const { other, group } = await mount();
    other.innerHTML = group.outerHTML;
    await settle();
    expect(entries(other)).toEqual([["plan", "a"]]);
  });

  it("is there after the content of the group is replaced", async () => {
    const { form, group } = await mount();
    group.innerHTML = `<hp-radio value="a"></hp-radio><hp-radio value="b"></hp-radio>`;
    await settle();
    expect(entries(form)).toEqual([["plan", "a"]]);
  });

  it("belongs to the form that the form attribute names", async () => {
    const { form, other, group } = await mount(`name="plan" value="a" form="other"`);
    expect(group.form).toBe(other);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["plan", "a"]]);
  });

  it("works without ElementInternals and sends nothing", async () => {
    removeFakeInternals();
    try {
      const { form, group, b, c } = await mount();
      b.click();
      press(b, "ArrowDown");
      expect([group.value, c.checked]).toEqual(["c", true]);
      expect(entries(form)).toEqual([]);
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-radio-group", () => {
  const changesOf = (group: HeadlessRadioGroup) => {
    const changes: string[] = [];
    group.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
    return changes;
  };

  it("brings back the value of the markup, without hp-change", async () => {
    const { form, group, a, b } = await mount();
    b.click();
    await group.updateComplete;
    expect(group.getAttribute("value")).toBe("b");
    const changes = changesOf(group);
    group.formResetCallback();
    expect(group.value).toBe("a");
    expect([a.checked, b.checked]).toEqual([true, false]);
    expect(entries(form)).toEqual([["plan", "a"]]);
    expect(changes).toEqual([]);
  });

  it("goes through form.reset(), after the listeners of the reset event", async () => {
    const { form, group, b } = await mount();
    b.click();
    let seen = "";
    form.addEventListener("reset", () => (seen = group.value), { once: true });
    form.reset();
    expect(seen).toBe("b");
    expect(group.value).toBe("a");
    b.click();
    form.addEventListener("reset", (event) => event.preventDefault(), { once: true });
    form.reset();
    expect(group.value).toBe("b");
  });

  it("does not take a later change of the attribute as the default", async () => {
    const { form, group } = await mount();
    group.setAttribute("value", "c");
    form.reset();
    expect(group.value).toBe("a");
  });

  it("gives a clone the selection that it was copied with as its default", async () => {
    const { form, group, b } = await mount();
    b.click();
    await group.updateComplete;
    const clone = group.cloneNode(true) as HeadlessRadioGroup;
    form.append(clone);
    clone.value = "c";
    form.reset();
    expect([group.value, clone.value]).toEqual(["a", "b"]);
  });

  it("leaves nothing checked when the group started like that", async () => {
    const { form, group, b } = await mount(`name="plan"`);
    b.click();
    group.formResetCallback();
    expect(group.value).toBe("");
    expect(b.checked).toBe(false);
    expect(entries(form)).toEqual([]);
  });

  it("brings back a value set as a property before the group was connected", async () => {
    const { other } = await mount();
    const group = document.createElement("hp-radio-group") as HeadlessRadioGroup;
    group.value = "b";
    other.append(group);
    group.value = "a";
    group.formResetCallback();
    expect(group.value).toBe("b");
  });

  it("keeps the first default when the group moves", async () => {
    const { other, group, b } = await mount();
    b.click();
    other.append(group);
    group.formResetCallback();
    expect(group.value).toBe("a");
  });
});

describe("hp-radio-group restored by the browser", () => {
  it("gets the value back, and a reset still brings the default", async () => {
    const { form, group, c } = await mount();
    group.formStateRestoreCallback("c");
    expect(c.checked).toBe(true);
    expect(entries(form)).toEqual([["plan", "c"]]);
    group.formResetCallback();
    expect(group.value).toBe("a");
  });

  it("saves the selection also while the group sends nothing", async () => {
    const { group } = await mount(`name="plan" value="a" disabled`);
    expect(savedState(group)).toBe("a");
  });
});

describe("hp-radio-group in a disabled fieldset", () => {
  it("still sends from the first legend, and not from the second", async () => {
    const group = (name: string) =>
      `<legend><hp-radio-group name="${name}" value="a"><hp-radio value="a"></hp-radio></hp-radio-group></legend>`;
    document.body.innerHTML = `<form><fieldset disabled>${group("first")}${group("second")}</fieldset></form>`;
    await settle();
    expect(entries(document.querySelector("hp-radio-group")!.closest("form"))).toEqual([
      ["first", "a"],
    ]);
  });

  async function mountIn(tag: "fieldset" | "hp-fieldset", groupAttrs = `name="plan" value="a"`) {
    document.body.innerHTML = `
      <form><${tag}>
        <hp-radio-group ${groupAttrs}>
          <hp-radio value="a"></hp-radio>
          <hp-radio value="b"></hp-radio>
          <hp-radio value="c" disabled></hp-radio>
        </hp-radio-group>
      </${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    const [a, b, c] = document.querySelectorAll<HeadlessRadio>("hp-radio");
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") group.formDisabledCallback();
    };
    return { form: document.querySelector("form")!, group, a, b, c, disable };
  }

  it.each(["fieldset", "hp-fieldset"] as const)(
    "is disabled with the %s and enabled with it",
    async (tag) => {
      const { form, group, a, b, c, disable } = await mountIn(tag);
      disable(true);
      b.click();
      press(a, "ArrowDown");
      expect(group.value).toBe("a");
      expect([a, b, c].map((radio) => radio.getAttribute("aria-disabled"))).toEqual(
        Array(3).fill("true"),
      );
      expect(tabindexes()).toEqual([null, null, null]);
      expect(entries(form)).toEqual([]);
      // The state of the group itself does not change.
      expect([group.disabled, group.hasAttribute("disabled")]).toEqual([false, false]);

      disable(false);
      expect(entries(form)).toEqual([["plan", "a"]]);
      expect(tabindexes()).toEqual(["0", "-1", null]);
      expect([a, b, c].map((radio) => radio.disabled)).toEqual([false, false, true]);
      b.click();
      expect(entries(form)).toEqual([["plan", "b"]]);
    },
  );

  it.each(["fieldset", "hp-fieldset"] as const)(
    "stays disabled on its own when the %s is enabled",
    async (tag) => {
      const { form, group, a, disable } = await mountIn(tag, `name="plan" value="a" disabled`);
      disable(true);
      disable(false);
      expect([group.disabled, a.disabled]).toEqual([true, true]);
      expect(entries(form)).toEqual([]);
      disable(true);
      group.disabled = false;
      expect(a.disabled).toBe(true);
      expect(entries(form)).toEqual([]);
    },
  );
});

describe("hp-radio-group in the legend of a disabled hp-fieldset", () => {
  // As in HTML.
  it.each(["legend", "hp-fieldset-legend"])("is sent from the first <%s>", async (legend) => {
    document.body.innerHTML = `
      <form><hp-fieldset>
        <${legend}><hp-radio-group name="plan" value="a"><hp-radio value="a"></hp-radio></hp-radio-group></${legend}>
      </hp-fieldset></form>`;
    await settle();
    document.querySelector<HTMLElement & { disabled: boolean }>("hp-fieldset")!.disabled = true;
    await settle();
    const element = document.querySelector("hp-radio")!;
    expect(element.getAttribute("aria-disabled")).toBeNull();
    expect(element.getAttribute("tabindex")).toBe("0");
    expect(entries(document.querySelector("form"))).toEqual([["plan", "a"]]);
  });
});

describe("entry of a group whose radios are rendered with lit-html", () => {
  // lit-html owns the children of the group, and removes and adds radios on its own.
  function renderGroup(values: string[], value: string) {
    // lit-html keeps its render state on the container: one per test.
    const host = document.getElementById("host") ?? document.createElement("div");
    host.id = "host";
    document.body.append(host);
    const radios = values.map((v) => html`<hp-radio value=${v}></hp-radio>`);
    const template = html`<form>
      <hp-radio-group name="plan" .value=${value}>${radios}</hp-radio-group>
    </form>`;
    render(template, host);
    // happy-dom gives a proxy of the form to querySelector() and the form itself to closest().
    return host.querySelector("hp-radio-group")!.closest("form") as HTMLFormElement;
  }

  it.each([
    ["shorter", ["a", "b"]],
    ["longer", ["a", "b", "c", "d"]],
    ["reordered", ["c", "b", "a"]],
  ])("keeps the entry when the list gets %s", async (_, next) => {
    const form = renderGroup(["a", "b", "c"], "b");
    await settle();
    expect(entries(form)).toEqual([["plan", "b"]]);
    // Right away: a later sync of the group would hide a lost entry.
    renderGroup(next, "b");
    expect(entries(form)).toEqual([["plan", "b"]]);
    await settle();
    expect(entries(form)).toEqual([["plan", "b"]]);
  });

  it("drops the entry while the list is empty and brings it back", async () => {
    const form = renderGroup(["a", "b"], "b");
    await settle();
    renderGroup([], "b");
    expect(entries(form)).toEqual([]);
    renderGroup(["a", "b"], "b");
    expect(entries(form)).toEqual([["plan", "b"]]);
  });
});

describe("hp-change of a group with a name", () => {
  it("is still sent once for each change", async () => {
    const { group, b } = await mount();
    const changes: string[] = [];
    group.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
    b.click();
    press(b, "ArrowDown");
    expect(changes).toEqual(["b", "c"]);
  });
});

describe("entries of nested groups", () => {
  async function mountNested() {
    document.body.innerHTML = `
      <form id="form">
        <hp-radio-group id="outer" name="outer" value="a">
          <hp-radio id="oa" value="a"></hp-radio>
          <hp-radio-group id="inner" name="inner" value="x">
            <hp-radio id="ix" value="x"></hp-radio>
            <hp-radio id="iy" value="y"></hp-radio>
          </hp-radio-group>
          <hp-radio id="ob" value="b"></hp-radio>
        </hp-radio-group>
      </form>`;
    await settle();
    const byId = <T extends Element>(id: string) => document.getElementById(id) as unknown as T;
    return {
      form: byId<HTMLFormElement>("form"),
      outer: byId<HeadlessRadioGroup>("outer"),
      ob: byId<HeadlessRadio>("ob"),
      iy: byId<HeadlessRadio>("iy"),
    };
  }

  const sorted = (form: HTMLFormElement) => entries(form).sort(([a], [b]) => a.localeCompare(b));

  it("each group has its own entry", async () => {
    const { form } = await mountNested();
    expect(sorted(form)).toEqual([
      ["inner", "x"],
      ["outer", "a"],
    ]);
  });

  it("a change in one group leaves the entry of the other", async () => {
    const { form, ob, iy } = await mountNested();
    iy.click();
    expect(sorted(form)).toEqual([
      ["inner", "y"],
      ["outer", "a"],
    ]);
    ob.click();
    expect(sorted(form)).toEqual([
      ["inner", "y"],
      ["outer", "b"],
    ]);
  });

  it("a disabled outer group removes both entries, and brings them back", async () => {
    const { form, outer } = await mountNested();
    outer.disabled = true;
    expect(entries(form)).toEqual([]);
    outer.disabled = false;
    expect(sorted(form)).toEqual([
      ["inner", "x"],
      ["outer", "a"],
    ]);
  });

  it("clearing the name of the outer group keeps the entry of the inner one", async () => {
    const { form, outer } = await mountNested();
    outer.name = "";
    expect(entries(form)).toEqual([["inner", "x"]]);
  });
});

describe("required of hp-radio-group", () => {
  it("only writes aria-required and takes no part in form validation", async () => {
    const { form, group } = await mount(`name="plan" required`);
    expect(group.getAttribute("aria-required")).toBe("true");
    expect(entries(form)).toEqual([]);
    expect(form.checkValidity()).toBe(true);
  });
});
