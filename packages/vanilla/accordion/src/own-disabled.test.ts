import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type {
  HeadlessAccordion,
  HeadlessAccordionItem,
  HeadlessAccordionTrigger,
} from "./accordion.js";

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

describe("disabled of a trigger and of its item", () => {
  async function mountTrigger({ group = "", item = "", trigger = "" } = {}) {
    document.body.innerHTML = `
      <hp-accordion ${group}>
        <hp-accordion-item value="a" ${item}>
          <hp-accordion-trigger ${trigger}>A</hp-accordion-trigger>
          <hp-accordion-content>A</hp-accordion-content>
        </hp-accordion-item>
      </hp-accordion>`;
    await settle();
    return {
      group: document.querySelector("hp-accordion") as HeadlessAccordion,
      item: document.querySelector("hp-accordion-item") as HeadlessAccordionItem,
      trigger: document.querySelector("hp-accordion-trigger") as HeadlessAccordionTrigger,
    };
  }

  function expectDisabled(trigger: HeadlessAccordionTrigger) {
    expect(trigger.disabled).toBe(true);
    expect(trigger.hasAttribute("disabled")).toBe(true);
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  }

  function expectEnabled(trigger: HeadlessAccordionTrigger) {
    expect(trigger.disabled).toBe(false);
    expect(trigger.hasAttribute("disabled")).toBe(false);
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);
    expect(trigger.getAttribute("tabindex")).toBe("0");
  }

  function activate(trigger: HeadlessAccordionTrigger) {
    trigger.click();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
  }

  const disableBy: [string, (trigger: HeadlessAccordionTrigger) => void][] = [
    ["attribute", (trigger) => trigger.setAttribute("disabled", "")],
    ["property", (trigger) => void (trigger.disabled = true)],
  ];
  const enableBy: [string, (trigger: HeadlessAccordionTrigger) => void][] = [
    ["attribute", (trigger) => trigger.removeAttribute("disabled")],
    ["property", (trigger) => void (trigger.disabled = false)],
  ];

  it("a trigger mounted with disabled stays disabled in an enabled item", async () => {
    const { item, trigger } = await mountTrigger({ trigger: "disabled" });
    expectDisabled(trigger);
    activate(trigger);
    expect(item.open).toBe(false);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector("hp-accordion-content")?.getAttribute("data-state")).toBe(
      "closed",
    );
  });

  it.each(disableBy)("a trigger disabled by %s after mount does not toggle", async (_, disable) => {
    const { item, trigger } = await mountTrigger();
    disable(trigger);
    await settle();
    expectDisabled(trigger);
    activate(trigger);
    expect(item.open).toBe(false);
  });

  it.each(disableBy)(
    "a trigger disabled by %s stays disabled when the item opens",
    async (_, disable) => {
      const { item, trigger } = await mountTrigger();
      disable(trigger);
      item.open = true;
      await settle();
      expectDisabled(trigger);
      activate(trigger);
      expect(item.open).toBe(true);
    },
  );

  it("a trigger disabled by property before connection is disabled when it connects", () => {
    const item = document.createElement("hp-accordion-item") as HeadlessAccordionItem;
    const trigger = document.createElement("hp-accordion-trigger") as HeadlessAccordionTrigger;
    trigger.disabled = true;
    item.appendChild(trigger);
    document.body.appendChild(item);
    expectDisabled(trigger);
    activate(trigger);
    expect(item.open).toBe(false);
  });

  it.each(enableBy)("a trigger enabled by %s toggles again", async (_, enable) => {
    const { item, trigger } = await mountTrigger({ trigger: "disabled" });
    enable(trigger);
    await settle();
    expectEnabled(trigger);
    trigger.click();
    expect(item.open).toBe(true);
  });

  it("the trigger is disabled while its item is", async () => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    expectDisabled(trigger);
    item.disabled = false;
    await settle();
    expectEnabled(trigger);
    item.disabled = true;
    await settle();
    expectDisabled(trigger);
  });

  it("the trigger is disabled while its accordion is", async () => {
    const { group, trigger } = await mountTrigger({ group: "disabled" });
    expectDisabled(trigger);
    await setGroup(group, false);
    expectEnabled(trigger);
    await setGroup(group, true);
    expectDisabled(trigger);
  });

  it.each(disableBy)(
    "a trigger disabled by %s stays disabled when the item is enabled",
    async (_, disable) => {
      const { item, trigger } = await mountTrigger({ item: "disabled" });
      disable(trigger);
      await settle();
      item.disabled = false;
      await settle();
      expectDisabled(trigger);
      activate(trigger);
      expect(item.open).toBe(false);
    },
  );

  it.each(disableBy)(
    "a trigger disabled by %s stays disabled when the accordion is enabled",
    async (_, disable) => {
      const { group, item, trigger } = await mountTrigger({ group: "disabled" });
      disable(trigger);
      await settle();
      await setGroup(group, false);
      expect(item.disabled).toBe(false);
      expectDisabled(trigger);
      activate(trigger);
      expect(item.open).toBe(false);
    },
  );

  it.each(enableBy)(
    "enabling only the trigger by %s in a disabled item applies later",
    async (_, enable) => {
      const { item, trigger } = await mountTrigger({ item: "disabled", trigger: "disabled" });
      enable(trigger);
      await settle();
      expectDisabled(trigger);
      item.disabled = false;
      await settle();
      expectEnabled(trigger);
    },
  );

  // The attribute is written with the property, not a microtask later.
  it("the disabled attribute of the trigger follows its item at once", async () => {
    const { item, trigger } = await mountTrigger();
    item.disabled = true;
    expectDisabled(trigger);
    item.disabled = false;
    expectEnabled(trigger);
    trigger.disabled = true;
    expectDisabled(trigger);
    trigger.disabled = false;
    expectEnabled(trigger);
  });

  it.each<[string, (item: HeadlessAccordionItem, trigger: HeadlessAccordionTrigger) => void]>([
    ["the item by property", (item) => void (item.disabled = false)],
    ["the item by attribute", (item) => item.removeAttribute("disabled")],
  ])("a click in the same task as enabling %s opens the item", async (_, enable) => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    enable(item, trigger);
    trigger.click();
    expect(item.open).toBe(true);
  });

  it("Enter in the same task as enabling the item opens it", async () => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    item.disabled = false;
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(item.open).toBe(true);
  });

  it.each(enableBy)(
    "a click in the same task as enabling the trigger by %s opens the item",
    async (_, enable) => {
      const { item, trigger } = await mountTrigger({ trigger: "disabled" });
      enable(trigger);
      trigger.click();
      expect(item.open).toBe(true);
    },
  );

  it.each<[string, (item: HeadlessAccordionItem, trigger: HeadlessAccordionTrigger) => void]>([
    ["the item by property", (item) => void (item.disabled = true)],
    ["the item by attribute", (item) => item.setAttribute("disabled", "")],
    ["the trigger by property", (_, trigger) => void (trigger.disabled = true)],
    ["the trigger by attribute", (_, trigger) => trigger.setAttribute("disabled", "")],
  ])("activating in the same task as disabling %s does not open the item", async (_, disable) => {
    const { item, trigger } = await mountTrigger();
    disable(item, trigger);
    activate(trigger);
    expect(item.open).toBe(false);
  });

  it("removing the attribute of the trigger in a disabled item writes it again at once", async () => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    trigger.removeAttribute("disabled");
    expectDisabled(trigger);
    item.disabled = false;
    expectEnabled(trigger);
  });

  it("an enabled trigger keeps the tabindex its author removed when the item syncs", async () => {
    const { item, trigger } = await mountTrigger();
    trigger.removeAttribute("tabindex");
    item.open = true;
    await settle();
    expect(trigger.hasAttribute("tabindex")).toBe(false);
  });

  describe.each(disableBy)("a trigger disabled by %s", (_, disable) => {
    it.each(enableBy)(
      "and enabled by %s while detached is enabled when it reconnects",
      async (_, enable) => {
        const { item, trigger } = await mountTrigger();
        disable(trigger);
        trigger.remove();
        enable(trigger);
        item.prepend(trigger);
        expectEnabled(trigger);
        trigger.click();
        expect(item.open).toBe(true);
      },
    );

    it("while detached is disabled when it reconnects", async () => {
      const { item, trigger } = await mountTrigger();
      trigger.remove();
      disable(trigger);
      item.prepend(trigger);
      expectDisabled(trigger);
      activate(trigger);
      expect(item.open).toBe(false);
    });
  });

  it("a trigger enabled while detached gets back the tabindex of its author", async () => {
    const { item, trigger } = await mountTrigger({ trigger: 'tabindex="5"' });
    trigger.disabled = true;
    expectDisabled(trigger);
    trigger.remove();
    trigger.disabled = false;
    item.prepend(trigger);
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);
    expect(trigger.getAttribute("tabindex")).toBe("5");
  });

  it("a trigger follows what its item became while the trigger was detached", async () => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    trigger.remove();
    item.disabled = false;
    item.prepend(trigger);
    expectEnabled(trigger);
    trigger.remove();
    item.disabled = true;
    item.prepend(trigger);
    expectDisabled(trigger);
  });

  it("a trigger moved to an item with another state takes it at once", async () => {
    const { group, item, trigger } = await mountTrigger();
    const other = document.createElement("hp-accordion-item") as HeadlessAccordionItem;
    other.disabled = true;
    group.appendChild(other);
    other.prepend(trigger);
    expectDisabled(trigger);
    item.prepend(trigger);
    expectEnabled(trigger);
    trigger.click();
    expect(item.open).toBe(true);
  });

  it("moving a trigger does not make the inherited state its own", async () => {
    const { item, trigger } = await mountTrigger({ item: "disabled" });
    document.body.appendChild(trigger);
    await settle();
    expectEnabled(trigger);
    item.prepend(trigger);
    await settle();
    expectDisabled(trigger);
  });

  // The trigger of the outer item comes after its content, so the first trigger
  // inside the outer item belongs to the nested one.
  it("an item leaves the trigger of a nested item alone", async () => {
    document.body.innerHTML = `
      <hp-accordion>
        <hp-accordion-item id="outer" value="outer">
          <hp-accordion-content>
            <hp-accordion>
              <hp-accordion-item value="inner" disabled>
                <hp-accordion-trigger id="inner-trigger">Inner</hp-accordion-trigger>
              </hp-accordion-item>
            </hp-accordion>
          </hp-accordion-content>
          <hp-accordion-trigger id="outer-trigger">Outer</hp-accordion-trigger>
        </hp-accordion-item>
      </hp-accordion>`;
    await settle();
    const get = (id: string) => document.getElementById(id) as HeadlessAccordionTrigger;
    expectDisabled(get("inner-trigger"));
    expectEnabled(get("outer-trigger"));

    const outer = document.getElementById("outer") as HeadlessAccordionItem;
    outer.disabled = true;
    await settle();
    expectDisabled(get("outer-trigger"));
    outer.disabled = false;
    await settle();
    expectEnabled(get("outer-trigger"));
    expectDisabled(get("inner-trigger"));
  });
});
