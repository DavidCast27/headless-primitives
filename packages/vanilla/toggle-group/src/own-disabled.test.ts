import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessToggle, HeadlessToggleGroup } from "./toggle-group.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(attrs = "", toggleAttrs = "") {
  document.body.innerHTML = `
    <hp-toggle-group ${attrs}><hp-toggle value="a" ${toggleAttrs}></hp-toggle></hp-toggle-group>`;
  await settle();
  return {
    group: document.querySelector("hp-toggle-group") as HeadlessToggleGroup,
    toggle: document.querySelector("hp-toggle") as HeadlessToggle,
  };
}

async function setGroup(group: HeadlessToggleGroup, disabled: boolean) {
  group.disabled = disabled;
  await settle();
}

afterEach(() => (document.body.innerHTML = ""));

describe("disabled of a toggle and of its group", () => {
  it("toggle.disabled is true while either of them is disabled", async () => {
    const { group, toggle } = await mount();
    await setGroup(group, true);
    expect(toggle.disabled).toBe(true);
    expect(toggle.hasAttribute("disabled")).toBe(true);
    await setGroup(group, false);
    expect(toggle.disabled).toBe(false);
    expect(toggle.hasAttribute("disabled")).toBe(false);
  });

  it.each([
    ["property", (toggle: HeadlessToggle) => (toggle.disabled = true)],
    ["attribute", (toggle: HeadlessToggle) => toggle.setAttribute("disabled", "")],
  ])("a toggle disabled by %s stays disabled", async (_, disable) => {
    for (const first of ["toggle", "group"]) {
      const { group, toggle } = await mount();
      if (first === "toggle") disable(toggle);
      await setGroup(group, true);
      if (first === "group") disable(toggle);
      await setGroup(group, false);
      expect(toggle.disabled).toBe(true);
      const press = vi.fn();
      toggle.addEventListener("hp-toggle-press", press);
      toggle.click();
      expect(press).not.toHaveBeenCalled();
    }
  });

  it.each([
    ["property", (toggle: HeadlessToggle) => (toggle.disabled = false)],
    ["attribute", (toggle: HeadlessToggle) => toggle.removeAttribute("disabled")],
  ])("enabling it by %s in a disabled group applies later", async (how, enable) => {
    // In a group the property does not remove an attribute written by the consumer.
    const { group, toggle } = await mount("disabled", how === "attribute" ? "disabled" : "");
    enable(toggle);
    await settle();
    expect(toggle.disabled).toBe(true);
    expect(toggle.hasAttribute("disabled")).toBe(true);
    await setGroup(group, false);
    expect(toggle.disabled).toBe(false);
    expect(toggle.hasAttribute("disabled")).toBe(false);
  });

  it("moving a toggle does not make the inherited state its own", async () => {
    const { group, toggle } = await mount("disabled");
    group.appendChild(toggle);
    await setGroup(group, false);
    expect(toggle.disabled).toBe(false);
    await setGroup(group, true);
    document.body.appendChild(toggle);
    expect(toggle.disabled).toBe(false);
    expect(toggle.hasAttribute("disabled")).toBe(false);
  });

  it("a toggle of a nested group waits for both", async () => {
    document.body.innerHTML = `
      <hp-toggle-group id="outer"><hp-toggle-group id="inner">
        <hp-toggle></hp-toggle>
      </hp-toggle-group></hp-toggle-group>`;
    await settle();
    const get = (id: string) => document.getElementById(id) as HeadlessToggleGroup;
    const toggle = document.querySelector("hp-toggle") as HeadlessToggle;
    await setGroup(get("outer"), true);
    await setGroup(get("inner"), true);
    await setGroup(get("outer"), false);
    expect(toggle.disabled).toBe(true);
    await setGroup(get("inner"), false);
    expect(toggle.disabled).toBe(false);
  });
});

describe("attributes of the group", () => {
  it("aria-required follows required", async () => {
    const { group } = await mount();
    group.required = true;
    await settle();
    expect(group.getAttribute("aria-required")).toBe("true");
    group.required = false;
    await settle();
    expect(group.hasAttribute("aria-required")).toBe(false);
  });

  it("null falls back to the default orientation and type", async () => {
    const { group } = await mount(`orientation="vertical" type="multiple"`);
    group.orientation = null as never;
    group.type = undefined as never;
    await settle();
    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
    expect(group.type).toBe("single");
  });
});
