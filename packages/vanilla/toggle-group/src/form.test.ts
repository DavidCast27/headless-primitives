import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessToggle, HeadlessToggleGroup } from "./toggle-group.js";

beforeAll(installFakeInternals);

/** The group looks at its toggles two frames after it connects. */
const settle = async () => {
  for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
};

const toggles = `
  <hp-toggle value="a"></hp-toggle>
  <hp-toggle value="b"></hp-toggle>
  <hp-toggle value="c"></hp-toggle>`;

async function mount(attrs = `name="x" type="multiple" value="a"`, content = toggles) {
  document.body.innerHTML = `
    <form id="form"><hp-toggle-group ${attrs}>${content}</hp-toggle-group></form>
    <form id="other"></form>`;
  await settle();
  const form = document.getElementById("form") as HTMLFormElement;
  const other = document.getElementById("other") as HTMLFormElement;
  const group = document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
  const [a, b, c] = document.querySelectorAll<HeadlessToggle>("hp-toggle");
  return { form, other, group, a, b, c };
}

function create(value: string) {
  const toggle = document.createElement("hp-toggle") as HeadlessToggle;
  toggle.value = value;
  return toggle;
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

const pressed = (group: Element) =>
  Array.from(group.querySelectorAll<HeadlessToggle>('hp-toggle[data-state="on"]')).map(
    (toggle) => toggle.value,
  );

const tabStops = (group: Element) => group.querySelectorAll('[tabindex="0"]').length;

function changesOf(group: HeadlessToggleGroup) {
  const changes: string[][] = [];
  group.addEventListener("hp-change", (e) => changes.push((e as CustomEvent).detail.value));
  return changes;
}

afterEach(() => (document.body.innerHTML = ""));

describe("name of hp-toggle-group", () => {
  it("is an empty string by default and adds no attribute", async () => {
    const { group } = await mount(`value="a"`);
    expect(group.name).toBe("");
    expect(group.hasAttribute("name")).toBe(false);
  });

  it("is reflected at once, and reads the attribute", async () => {
    const { group } = await mount();
    group.name = "y";
    expect(group.getAttribute("name")).toBe("y");
    group.setAttribute("name", "z");
    expect(group.name).toBe("z");
  });
});

describe("entries of hp-toggle-group in the FormData of its form", () => {
  it("is one with type=single", async () => {
    const { form, b } = await mount(`name="x" value="a"`);
    expect(entries(form)).toEqual([["x", "a"]]);
    b.click();
    expect(entries(form)).toEqual([["x", "b"]]);
  });

  it("is one for each pressed toggle with type=multiple, in the order of the page", async () => {
    const { form, group, a, b, c } = await mount(`name="x" type="multiple"`);
    c.click();
    a.click();
    expect(group.value).toEqual(["c", "a"]);
    expect(entries(form)).toEqual([
      ["x", "a"],
      ["x", "c"],
    ]);
    press(b, " ");
    press(c, "Enter");
    expect(entries(form)).toEqual([
      ["x", "a"],
      ["x", "b"],
    ]);
  });

  it.each(["single", "multiple"])("is none while nothing is pressed (%s)", async (type) => {
    const { form, a } = await mount(`name="x" type="${type}"`);
    expect(entries(form)).toEqual([]);
    a.click();
    expect(entries(form)).toEqual([["x", "a"]]);
    a.click();
    expect(entries(form)).toEqual([]);
  });

  it("is already right in hp-change", async () => {
    const { form, group, b } = await mount();
    let seen: unknown;
    group.addEventListener("hp-change", () => (seen = entries(form)));
    b.click();
    expect(seen).toEqual([
      ["x", "a"],
      ["x", "b"],
    ]);
  });

  it("follows the name, and is none without one", async () => {
    const { form, group } = await mount();
    group.name = "y";
    expect(entries(form)).toEqual([["y", "a"]]);
    group.setAttribute("name", "z");
    expect(entries(form)).toEqual([["z", "a"]]);
    for (const empty of ["", null, undefined]) {
      group.name = empty as string;
      expect(entries(form)).toEqual([]);
      group.name = "x";
    }
    group.removeAttribute("name");
    expect(entries(form)).toEqual([]);
  });

  it("follows a value set from code, which emits nothing", async () => {
    const { form, group } = await mount();
    const changes = changesOf(group);
    group.value = "c,b";
    expect(entries(form)).toEqual([
      ["x", "b"],
      ["x", "c"],
    ]);
    group.value = null as never;
    expect(entries(form)).toEqual([]);
    expect(changes).toEqual([]);
  });

  it("has no value that no toggle has", async () => {
    const { form, group } = await mount(`name="x" type="multiple" value="zzz,b"`);
    expect(group.value).toEqual(["zzz", "b"]);
    expect(entries(form)).toEqual([["x", "b"]]);
  });

  it("has one for each of two toggles with the same value, and one with type=single", async () => {
    const same = `<hp-toggle value="a"></hp-toggle><hp-toggle value="a"></hp-toggle>`;
    const { form, group } = await mount(undefined, same);
    expect(entries(form)).toEqual([
      ["x", "a"],
      ["x", "a"],
    ]);
    group.type = "single";
    expect(entries(form)).toEqual([["x", "a"]]);
  });

  it("follows the type at once, and keeps the value", async () => {
    const { form, group } = await mount(`name="x" type="multiple" value="c,a"`);
    group.type = "single";
    expect(entries(form)).toEqual([["x", "a"]]);
    await settle();
    expect(group.value).toEqual(["c", "a"]);
    group.type = "multiple";
    expect(entries(form)).toHaveLength(2);
  });

  it("has a value with a comma, which the page sets as an array", async () => {
    const { form, other, group } = await mount(undefined, `<hp-toggle value="a,b"></hp-toggle>`);
    group.value = ["a,b"];
    expect(entries(form)).toEqual([["x", "a,b"]]);
    other.append(group);
    await settle();
    expect(entries(other)).toEqual([["x", "a,b"]]);
  });

  it("does not have the toggles of a nested group, which sends its own", async () => {
    const inner = `<hp-toggle-group name="y" value="a">${toggles}</hp-toggle-group>`;
    const { form } = await mount(undefined, toggles + inner);
    expect(entries(form)).toEqual([
      ["x", "a"],
      ["y", "a"],
    ]);
  });

  it("is there at once for a group built by code", async () => {
    const { other } = await mount();
    const group = document.createElement("hp-toggle-group") as HeadlessToggleGroup;
    Object.assign(group, { name: "y", type: "multiple", value: ["a", "b"] });
    group.append(create("a"), create("b"));
    other.append(group);
    const both = [
      ["y", "a"],
      ["y", "b"],
    ];
    expect(entries(other)).toEqual(both);
    await settle();
    expect(entries(other)).toEqual(both);
  });

  it("adds no element to the group", async () => {
    const { group } = await mount();
    expect(Array.from(group.children, (child) => child.localName)).toEqual(
      Array(3).fill("hp-toggle"),
    );
  });

  it("works without ElementInternals and sends nothing", async () => {
    removeFakeInternals();
    try {
      const { form, group, b } = await mount();
      b.click();
      expect(group.value).toEqual(["a", "b"]);
      expect(group.form).toBeNull();
      expect(entries(form)).toEqual([]);
    } finally {
      installFakeInternals();
    }
  });
});

describe("toggles of hp-toggle-group that change", () => {
  // In happy-dom the group does not find it yet when it connects: `forms.spec.ts` checks the entry.
  it("one that arrives with the value of the group is pressed at once", async () => {
    const { group } = await mount(`name="x" type="multiple" value="a,d"`);
    const changes = changesOf(group);
    const late = create("d");
    group.prepend(late);
    expect(late.pressed).toBe(true);
    await settle();
    expect(pressed(group)).toEqual(["d", "a"]);
    expect(tabStops(group)).toBe(1);
    expect(changes).toEqual([]);
  });

  it("one that arrives as markup, or wrapped, is pressed too", async () => {
    const { group } = await mount(`name="x" value="d"`);
    group.insertAdjacentHTML("beforeend", `<div><hp-toggle value="d"></hp-toggle></div>`);
    expect(pressed(group)).toEqual(["d"]);
  });

  it("one that arrives pressed takes the state of the group", async () => {
    const { form, group } = await mount();
    group.insertAdjacentHTML("beforeend", `<hp-toggle value="d" pressed></hp-toggle>`);
    const late = create("e");
    late.setPressed(true);
    group.append(late);
    expect(pressed(group)).toEqual(["a"]);
    expect(entries(form)).toEqual([["x", "a"]]);
  });

  it("one that leaves is not sent, and is again when it comes back", async () => {
    const { form, group, a } = await mount();
    a.remove();
    expect(entries(form)).toEqual([]);
    expect(group.value).toEqual(["a"]);
    group.append(a);
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(a.pressed).toBe(true);
  });

  it("one that leaves or is renamed right after the group connects is not sent", () => {
    for (const change of [
      (toggle: HeadlessToggle) => toggle.remove(),
      (toggle: HeadlessToggle) => void (toggle.value = "other"),
    ]) {
      document.body.innerHTML = `<form></form>`;
      const form = document.querySelector("form")!;
      const group = document.createElement("hp-toggle-group") as HeadlessToggleGroup;
      Object.assign(group, { name: "x", type: "multiple", value: ["a", "b"] });
      const a = create("a");
      group.append(a, create("b"));
      form.append(group);
      expect(entries(form)).toHaveLength(2);
      change(a);
      expect(entries(form)).toEqual([["x", "b"]]);
    }
  });

  it.each([
    ["at once", (group: Element, all: HeadlessToggle[]) => group.replaceChildren(...all)],
    ["one by one", (group: Element, all: HeadlessToggle[]) => all.forEach((t) => group.append(t))],
  ])("many that arrive %s do not read the whole group for each one", async (_, add) => {
    const values = Array.from({ length: 200 }, (_, i) => String(i));
    const { form, group } = await mount(`name="x" type="multiple"`, "");
    group.value = values;
    const all = values.map(create);
    const reads = vi.spyOn(group, "querySelectorAll");
    add(group, all);
    await Promise.resolve();
    expect(reads.mock.calls.length).toBeLessThan(40);
    expect(entries(form)).toEqual(values.map((value) => ["x", value]));
    expect(tabStops(group)).toBe(1);
    reads.mockClear();
    all.slice(0, 150).forEach((toggle) => toggle.remove());
    await Promise.resolve();
    expect(reads.mock.calls.length).toBeLessThan(40);
    expect(entries(form)).toHaveLength(50);
    // The limit is for one task: the next one starts again.
    all[150].remove();
    expect(entries(form)).toHaveLength(49);
  });

  it("one that goes to another group takes the state of that one", async () => {
    const { form, other, a } = await mount();
    other.innerHTML = `<hp-toggle-group name="y" value="b">${toggles}</hp-toggle-group>`;
    other.firstElementChild!.append(a);
    expect(a.pressed).toBe(false);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["y", "b"]]);
  });

  it("one that gets another value is pressed if the group has that value", async () => {
    const { form, a, b } = await mount();
    a.value = "other";
    expect(a.pressed).toBe(false);
    expect(entries(form)).toEqual([]);
    b.setAttribute("value", "a");
    expect(b.pressed).toBe(true);
    expect(entries(form)).toEqual([["x", "a"]]);
  });

  it("the content that replaces the one of before is sent", async () => {
    const { form, group } = await mount();
    group.innerHTML = toggles;
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(pressed(group)).toEqual(["a"]);
  });

  it("one outside of a group keeps its own state", () => {
    document.body.innerHTML = `<form><hp-toggle value="a" name="x" pressed></hp-toggle></form>`;
    const toggle = document.querySelector("hp-toggle") as HeadlessToggle;
    toggle.value = "b";
    expect(toggle.pressed).toBe(true);
    toggle.click();
    expect(toggle.pressed).toBe(false);
    expect(entries(document.querySelector("form"))).toEqual([]);
  });
});

describe("a disabled toggle of hp-toggle-group", () => {
  it.each([
    ["property", (toggle: HeadlessToggle, disabled: boolean) => void (toggle.disabled = disabled)],
    [
      "attribute",
      (toggle: HeadlessToggle, disabled: boolean) =>
        void toggle.toggleAttribute("disabled", disabled),
    ],
  ])("is not sent, as a native checkbox, while it is disabled by %s", async (_, disable) => {
    const { form, group, a } = await mount(`name="x" type="multiple" value="a,b"`);
    disable(a, true);
    expect(entries(form)).toEqual([["x", "b"]]);
    expect(group.value).toEqual(["a", "b"]);
    expect(a.getAttribute("aria-disabled")).toBe("true");
    press(a, " ");
    a.click();
    expect(group.value).toEqual(["a", "b"]);
    disable(a, false);
    expect(entries(form)).toHaveLength(2);
    expect(a.hasAttribute("aria-disabled")).toBe(false);
  });

  it("does not hide another one with the same value, with type=single", async () => {
    const same = `<hp-toggle value="a" disabled></hp-toggle><hp-toggle value="a"></hp-toggle>`;
    const { form } = await mount(`name="x" value="a"`, same);
    expect(entries(form)).toEqual([["x", "a"]]);
  });

  it.each(["before", "while"])(
    "stays disabled when its property is set %s the group is disabled",
    async (moment) => {
      const { form, group, a } = await mount();
      if (moment === "before") a.disabled = true;
      group.disabled = true;
      if (moment === "while") a.disabled = true;
      group.disabled = false;
      await settle();
      expect(a.getAttribute("aria-disabled")).toBe("true");
      press(a, " ");
      expect(group.value).toEqual(["a"]);
      expect(entries(form)).toEqual([]);
      a.disabled = false;
      expect(entries(form)).toEqual([["x", "a"]]);
    },
  );

  it("is disabled when its property is set before it arrives", async () => {
    const { form, group } = await mount(`name="x" value="d"`);
    const late = create("d");
    late.disabled = true;
    group.append(late);
    expect(late.getAttribute("aria-disabled")).toBe("true");
    expect(entries(form)).toEqual([]);
  });

  it("is not sent while an outer group or a fieldset inside the group disables it", async () => {
    const inner = `<hp-toggle-group name="y" value="a">${toggles}</hp-toggle-group>`;
    const { form, group } = await mount(
      undefined,
      `${inner}<hp-fieldset><hp-toggle value="a"></hp-toggle></hp-fieldset>`,
    );
    const both = [
      ["x", "a"],
      ["y", "a"],
    ];
    expect(entries(form)).toEqual(both);
    group.disabled = true;
    expect(entries(form)).toEqual([]);
    group.disabled = false;
    expect(entries(form)).toEqual(both);
    const fieldset = group.querySelector("hp-fieldset") as HTMLElement & { disabled: boolean };
    fieldset.disabled = true;
    await settle();
    expect(entries(form)).toEqual([["y", "a"]]);
  });
});

describe("hp-toggle-group that moves", () => {
  it("keeps a value set from code, and not the one of the attribute", async () => {
    const { other, group } = await mount();
    group.value = ["b", "c"];
    other.append(group);
    await settle();
    expect(group.value).toEqual(["b", "c"]);
    expect(pressed(group)).toEqual(["b", "c"]);
    expect(entries(other)).toHaveLength(2);
  });

  it("takes an attribute that is written while it is out of the page", async () => {
    const { form, group } = await mount();
    group.remove();
    group.setAttribute("value", "b");
    form.append(group);
    await settle();
    expect(group.value).toEqual(["b"]);
    expect(entries(form)).toEqual([["x", "b"]]);
  });

  it("keeps the attribute of the markup up to date, and adds none", async () => {
    const { group } = await mount();
    group.value = ["b", "c"];
    expect(group.getAttribute("value")).toBe("b,c");
    group.formResetCallback();
    expect(group.getAttribute("value")).toBe("a");
    const without = (await mount(`name="x"`)).group;
    without.value = ["b"];
    expect(without.hasAttribute("value")).toBe(false);
  });

  it("gives a clone its own entries", async () => {
    const { form, other, group } = await mount();
    group.value = ["b"];
    const clone = group.cloneNode(true) as HeadlessToggleGroup;
    other.append(clone);
    expect(entries(other)).toEqual([["x", "b"]]);
    clone.value = ["c"];
    expect(entries(other)).toEqual([["x", "c"]]);
    expect(entries(form)).toEqual([["x", "b"]]);
    const early = group.cloneNode(true) as HeadlessToggleGroup;
    early.value = ["a"];
    clone.replaceWith(early);
    expect(entries(other)).toEqual([["x", "a"]]);
  });

  it("belongs to the form that the form attribute names", async () => {
    const { form, other, group } = await mount(`name="x" value="a" form="other"`);
    expect(group.form).toBe(other);
    expect(entries(form)).toEqual([]);
    expect(entries(other)).toEqual([["x", "a"]]);
  });
});

describe("reset of the form around hp-toggle-group", () => {
  it("brings back the value of the markup, without hp-change", async () => {
    const { form, group, a, b } = await mount();
    const changes = changesOf(group);
    a.click();
    b.click();
    changes.length = 0;
    form.reset();
    expect(group.value).toEqual(["a"]);
    expect(pressed(group)).toEqual(["a"]);
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(changes).toEqual([]);
    expect(tabStops(group)).toBe(1);
  });

  it("presses nothing when the group started like that", async () => {
    const { form, group, b } = await mount(`name="x"`);
    b.click();
    form.reset();
    expect(group.value).toEqual([]);
    expect(pressed(group)).toEqual([]);
    expect(entries(form)).toEqual([]);
  });

  it("keeps the first default when the group moves", async () => {
    const { other, group } = await mount();
    group.value = ["b"];
    other.append(group);
    group.value = ["c"];
    other.reset();
    expect(group.value).toEqual(["a"]);
  });

  it("has a value set before the group connects as the default", async () => {
    const { other } = await mount();
    const group = document.createElement("hp-toggle-group") as HeadlessToggleGroup;
    group.value = ["b"];
    other.append(group);
    group.value = ["a"];
    other.reset();
    expect(group.value).toEqual(["b"]);
  });
});

describe("hp-toggle-group restored by the browser", () => {
  it("gets back what was saved, without hp-change", async () => {
    const { group } = await mount(
      `name="x" type="multiple"`,
      `<hp-toggle value="a,b"></hp-toggle>`,
    );
    group.value = ["a,b"];
    const state = savedState(group)!;
    const { form, group: again } = await mount(undefined, `<hp-toggle value="a,b"></hp-toggle>`);
    const changes = changesOf(again);
    again.formStateRestoreCallback(state);
    expect(again.value).toEqual(["a,b"]);
    expect(entries(form)).toEqual([["x", "a,b"]]);
    expect(changes).toEqual([]);
    form.reset();
    expect(again.value).toEqual(["a"]);
  });

  it("saves the value also while it sends nothing", async () => {
    const { group } = await mount(`value="a" disabled`);
    expect(savedState(group)).toBe(`["a"]`);
  });

  it("takes the text that the browser fills in", async () => {
    const { group } = await mount();
    group.formStateRestoreCallback("b", "autocomplete");
    expect(group.value).toEqual(["b"]);
  });
});

describe("disabled hp-toggle-group", () => {
  const disabledLook = (group: Element) => [
    group.getAttribute("aria-disabled"),
    ...Array.from(group.querySelectorAll("hp-toggle"), (t) => t.getAttribute("aria-disabled")),
  ];

  it("by itself: sends nothing, and comes back", async () => {
    const { form, group, b } = await mount();
    group.disabled = true;
    expect(entries(form)).toEqual([]);
    expect(disabledLook(group)).toEqual(Array(4).fill("true"));
    expect(tabStops(group)).toBe(0);
    b.click();
    press(b, " ");
    expect(group.value).toEqual(["a"]);
    group.disabled = false;
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(disabledLook(group)).toEqual(Array(4).fill(null));
    expect(tabStops(group)).toBe(1);
  });

  it.each(["fieldset", "hp-fieldset"] as const)("in a <%s>", async (tag) => {
    document.body.innerHTML = `
      <form><${tag}><hp-toggle-group name="x" value="a">${toggles}</hp-toggle-group></${tag}></form>`;
    await settle();
    const form = document.querySelector("form");
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const group = document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
    const [a, b] = document.querySelectorAll<HeadlessToggle>("hp-toggle");
    const disable = async (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") group.formDisabledCallback();
      await settle();
    };

    await disable(true);
    expect(entries(form)).toEqual([]);
    expect(disabledLook(group)).toEqual(Array(4).fill("true"));
    expect(tabStops(group)).toBe(0);
    b.click();
    press(b, " ");
    press(a, "ArrowRight");
    expect(group.value).toEqual(["a"]);
    expect([group.disabled, a.disabled]).toEqual([false, false]);

    // Its own state comes back.
    group.disabled = true;
    await disable(false);
    expect(entries(form)).toEqual([]);
    expect(group.getAttribute("aria-disabled")).toBe("true");
    group.disabled = false;
    expect(entries(form)).toEqual([["x", "a"]]);
    expect(disabledLook(group)).toEqual(Array(4).fill(null));
    expect(tabStops(group)).toBe(1);
  });

  it("is sent from the first legend of a disabled hp-fieldset", async () => {
    document.body.innerHTML = `
      <form><hp-fieldset disabled><hp-fieldset-legend>
        <hp-toggle-group name="x" value="a">${toggles}</hp-toggle-group>
      </hp-fieldset-legend></hp-fieldset></form>`;
    await settle();
    expect(entries(document.querySelector("form"))).toEqual([["x", "a"]]);
    expect(disabledLook(document.querySelector("hp-toggle-group")!)).toEqual(Array(4).fill(null));
  });
});

describe("aria-disabled of hp-toggle-group", () => {
  it("keeps the one of the author while it is enabled, and after it was disabled", async () => {
    const { group } = await mount(`name="x" aria-disabled="true"`);
    expect(group.getAttribute("aria-disabled")).toBe("true");
    group.disabled = true;
    group.disabled = false;
    expect(group.getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps one that the author adds after the group was disabled", async () => {
    const { group } = await mount();
    group.disabled = true;
    group.disabled = false;
    expect(group.hasAttribute("aria-disabled")).toBe(false);
    group.setAttribute("aria-disabled", "true");
    group.disabled = true;
    group.disabled = false;
    expect(group.getAttribute("aria-disabled")).toBe("true");
  });

  it("removes the one that came with a copy from a disabled fieldset", async () => {
    document.body.innerHTML = `
      <fieldset disabled><hp-toggle-group name="x">${toggles}</hp-toggle-group></fieldset>`;
    await settle();
    const group = document.querySelector("hp-toggle-group") as HeadlessToggleGroup;
    expect(group.getAttribute("aria-disabled")).toBe("true");
    const copy = group.cloneNode(true) as HeadlessToggleGroup;
    document.body.append(copy);
    expect(copy.hasAttribute("aria-disabled")).toBe(false);
    await settle();
    expect(copy.hasAttribute("aria-disabled")).toBe(false);
    expect(copy.querySelector("[aria-disabled]")).toBeNull();
  });

  it("removes the one that came with the copy of a disabled group", async () => {
    const { form, group } = await mount(`name="x" disabled`);
    const copy = group.cloneNode(true) as HeadlessToggleGroup;
    form.append(copy);
    expect(copy.getAttribute("aria-disabled")).toBe("true");
    copy.disabled = false;
    expect(copy.hasAttribute("aria-disabled")).toBe(false);
  });
});
