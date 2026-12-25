import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessRadio, HeadlessRadioGroup } from "./radio-group.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(attrs = "", radioAttrs = "") {
  document.body.innerHTML = `
    <hp-radio-group ${attrs}>
      <hp-radio value="a" ${radioAttrs}></hp-radio><hp-radio value="b"></hp-radio>
    </hp-radio-group>`;
  await settle();
  const [a, b] = document.querySelectorAll<HeadlessRadio>("hp-radio");
  return { group: document.querySelector("hp-radio-group") as HeadlessRadioGroup, a, b };
}

async function setGroup(group: HeadlessRadioGroup, disabled: boolean) {
  group.disabled = disabled;
  await settle();
}

const tabStops = () =>
  [...document.querySelectorAll("hp-radio")]
    .filter((radio) => radio.getAttribute("tabindex") === "0")
    .map((radio) => radio.getAttribute("value"));

afterEach(() => (document.body.innerHTML = ""));

describe("disabled of a radio and of its group", () => {
  it("radio.disabled is true while either of them is disabled", async () => {
    const { group, a } = await mount();
    await setGroup(group, true);
    expect(a.disabled).toBe(true);
    expect(a.getAttribute("aria-disabled")).toBe("true");
    await setGroup(group, false);
    expect(a.disabled).toBe(false);
    expect(a.hasAttribute("disabled")).toBe(false);
    expect(a.hasAttribute("aria-disabled")).toBe(false);
  });

  it.each([
    ["property", (radio: HeadlessRadio) => (radio.disabled = true)],
    ["attribute", (radio: HeadlessRadio) => radio.setAttribute("disabled", "")],
  ])("a radio disabled by %s stays disabled", async (_, disable) => {
    for (const first of ["radio", "group"]) {
      const { group, a, b } = await mount();
      if (first === "radio") disable(a);
      await setGroup(group, true);
      if (first === "group") disable(a);
      await setGroup(group, false);
      expect([a.disabled, b.disabled]).toEqual([true, false]);
      expect(a.getAttribute("aria-disabled")).toBe("true");
    }
  });

  it.each([
    ["property", (radio: HeadlessRadio) => (radio.disabled = false)],
    ["attribute", (radio: HeadlessRadio) => radio.removeAttribute("disabled")],
  ])("enabling it by %s in a disabled group applies later", async (_, enable) => {
    const { group, a } = await mount("disabled", "disabled");
    enable(a);
    await settle();
    expect(a.disabled).toBe(true);
    expect(a.hasAttribute("disabled")).toBe(true);
    await setGroup(group, false);
    expect(a.disabled).toBe(false);
  });

  it("moving a radio does not make the inherited state its own", async () => {
    const { group, a } = await mount("disabled");
    group.appendChild(a);
    await settle();
    await setGroup(group, false);
    expect(a.disabled).toBe(false);
    await setGroup(group, true);
    document.body.appendChild(a);
    await settle();
    expect(a.disabled).toBe(false);
  });
});

describe("tab stop of a group with nothing checked", () => {
  it("is the first enabled radio", async () => {
    const { a } = await mount("", "disabled");
    expect(tabStops()).toEqual(["b"]);
    a.disabled = false;
    await settle();
    expect(tabStops()).toEqual(["a"]);
    a.disabled = true;
    await settle();
    expect(tabStops()).toEqual(["b"]);
  });

  it("does not exist while the group is disabled", async () => {
    const { group } = await mount("disabled");
    expect(tabStops()).toEqual([]);
    await setGroup(group, false);
    expect(tabStops()).toEqual(["a"]);
  });
});

it("a null orientation falls back to vertical", async () => {
  const { group } = await mount(`orientation="horizontal"`);
  group.orientation = null as never;
  await settle();
  expect(group.getAttribute("aria-orientation")).toBe("vertical");
});

describe("radios of a nested group", () => {
  const nested = (outer: string, inner: string) => `
    <hp-radio-group id="outer" ${outer}><hp-radio-group id="inner" ${inner}>
      <hp-radio value="n"></hp-radio>
    </hp-radio-group></hp-radio-group>`;
  const get = (id: string) => document.getElementById(id) as HeadlessRadioGroup;
  const radio = () => document.querySelector("hp-radio") as HeadlessRadio;

  it("are disabled by the outer group in markup", async () => {
    document.body.innerHTML = nested("disabled", "");
    await settle();
    expect(radio().disabled).toBe(true);
    expect(radio().getAttribute("aria-disabled")).toBe("true");
  });

  it("wait for both groups", async () => {
    document.body.innerHTML = nested("", "");
    await settle();
    await setGroup(get("outer"), true);
    await setGroup(get("inner"), true);
    await setGroup(get("inner"), false);
    expect(radio().disabled).toBe(true);
    await setGroup(get("outer"), false);
    expect(radio().disabled).toBe(false);
  });
});

it("reflects the inherited state at once, without making it its own", async () => {
  const { group, a, b } = await mount();
  b.disabled = true;
  await settle();
  group.disabled = true;
  expect([a, b].map((r) => r.hasAttribute("disabled"))).toEqual([true, true]);
  group.disabled = false;
  expect([a, b].map((r) => r.hasAttribute("disabled"))).toEqual([false, true]);
  group.disabled = true;
  a.removeAttribute("disabled");
  expect(a.hasAttribute("disabled")).toBe(true);
  const added = document.createElement("hp-radio") as HeadlessRadio;
  group.append(added);
  expect(added.hasAttribute("disabled")).toBe(true);
  await settle();
  group.disabled = false;
  await settle();
  expect([a, b, added].map((r) => r.disabled)).toEqual([false, true, false]);
});
