import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessAccordion, HeadlessAccordionItem } from "./accordion.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

async function mount(attrs = "", itemAttrs = "") {
  document.body.innerHTML = `
    <hp-accordion ${attrs}>
      <hp-accordion-item value="a" ${itemAttrs}>
        <hp-accordion-trigger>A</hp-accordion-trigger>
        <hp-accordion-content>A</hp-accordion-content>
      </hp-accordion-item>
    </hp-accordion>`;
  await settle();
  return {
    group: document.querySelector("hp-accordion") as HeadlessAccordion,
    item: document.querySelector("hp-accordion-item") as HeadlessAccordionItem,
  };
}

async function setGroup(group: HeadlessAccordion, disabled: boolean) {
  group.disabled = disabled;
  await settle();
}

afterEach(() => (document.body.innerHTML = ""));

describe("disabled of an item and of its accordion", () => {
  it("item.disabled is true while either of them is disabled", async () => {
    const { group, item } = await mount();
    await setGroup(group, true);
    expect(item.disabled).toBe(true);
    expect(item.hasAttribute("disabled")).toBe(true);
    await setGroup(group, false);
    expect(item.disabled).toBe(false);
    expect(item.hasAttribute("disabled")).toBe(false);
  });

  it.each([
    ["property", (item: HeadlessAccordionItem) => (item.disabled = true)],
    ["attribute", (item: HeadlessAccordionItem) => item.setAttribute("disabled", "")],
  ])("an item disabled by %s stays disabled", async (_, disable) => {
    for (const first of ["item", "group"]) {
      const { group, item } = await mount();
      if (first === "item") disable(item);
      await setGroup(group, true);
      if (first === "group") disable(item);
      await setGroup(group, false);
      expect(item.disabled).toBe(true);
      expect(item.hasAttribute("disabled")).toBe(true);
    }
  });

  it("an item enabled after being mounted disabled inherits again", async () => {
    const { group, item } = await mount("", "disabled");
    item.disabled = false;
    await setGroup(group, true);
    expect(item.disabled).toBe(true);
    await setGroup(group, false);
    expect(item.disabled).toBe(false);
  });

  it.each([
    ["property", (item: HeadlessAccordionItem) => (item.disabled = false)],
    ["attribute", (item: HeadlessAccordionItem) => item.removeAttribute("disabled")],
  ])("enabling it by %s in a disabled accordion applies later", async (_, enable) => {
    const { group, item } = await mount("disabled", "disabled");
    enable(item);
    await settle();
    expect(item.disabled).toBe(true);
    expect(item.hasAttribute("disabled")).toBe(true);
    await setGroup(group, false);
    expect(item.disabled).toBe(false);
  });

  it("moving an item does not make the inherited state its own", async () => {
    const { group, item } = await mount("disabled");
    group.appendChild(item);
    await settle();
    await setGroup(group, false);
    expect(item.disabled).toBe(false);
    await setGroup(group, true);
    document.body.appendChild(item);
    await settle();
    expect(item.disabled).toBe(false);
  });

  it("an item of a nested accordion waits for both", async () => {
    document.body.innerHTML = `
      <hp-accordion id="outer"><hp-accordion-item>
        <hp-accordion id="inner"><hp-accordion-item id="item"></hp-accordion-item></hp-accordion>
      </hp-accordion-item></hp-accordion>`;
    await settle();
    const get = (id: string) => document.getElementById(id) as HeadlessAccordion;
    await setGroup(get("outer"), true);
    await setGroup(get("inner"), true);
    await setGroup(get("inner"), false);
    expect(get("item").disabled).toBe(true);
    await setGroup(get("outer"), false);
    expect(get("item").disabled).toBe(false);
  });
});
