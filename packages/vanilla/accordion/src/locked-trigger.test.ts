import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type {
  HeadlessAccordion,
  HeadlessAccordionItem,
  HeadlessAccordionTrigger,
} from "./accordion.js";

// Longer than a frame, so that requestAnimationFrame has run
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const group = (id = "group") => get<HeadlessAccordion>(id);
const item = (id: string) => get<HeadlessAccordionItem>(id);
const trigger = (id: string) => get<HeadlessAccordionTrigger>(`${id}-trigger`);
const ariaDisabled = (id: string) => trigger(id).getAttribute("aria-disabled");

const itemHtml = (id: string, attrs = "", triggerAttrs = "", content = "") => `
  <hp-accordion-item id="${id}" value="${id}" ${attrs}>
    <hp-accordion-trigger id="${id}-trigger" ${triggerAttrs}>${id}</hp-accordion-trigger>
    <hp-accordion-content>${content}</hp-accordion-content>
  </hp-accordion-item>`;

async function mount(items: string, attrs = "single-panel") {
  document.body.innerHTML = `<hp-accordion id="group" ${attrs}>${items}</hp-accordion>`;
  await settle();
}

/** The ids of the triggers that have aria-disabled="true". */
const locked = () =>
  Array.from(document.querySelectorAll("hp-accordion-trigger[aria-disabled='true']"), (el) =>
    el.id.replace("-trigger", ""),
  );

afterEach(() => (document.body.innerHTML = ""));

describe("aria-disabled of the open trigger in a single-panel accordion", () => {
  it("is set only on the trigger of the open item, in the same task as each change", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    expect(locked()).toEqual([]);
    trigger("a").click();
    expect(locked()).toEqual(["a"]);
    trigger("b").click();
    expect(locked()).toEqual(["b"]);
    expect(trigger("a").hasAttribute("aria-disabled")).toBe(false);
  });

  it.each(["Enter", " "])("follows the key %j", async (key) => {
    await mount(itemHtml("a") + itemHtml("b"));
    const press = (id: string) =>
      trigger(id).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    press("a");
    expect(locked()).toEqual(["a"]);
    press("a");
    expect(item("a").open).toBe(true);
    expect(locked()).toEqual(["a"]);
    press("b");
    expect(locked()).toEqual(["b"]);
  });

  it("is not set without single-panel", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"), "");
    trigger("b").click();
    expect(locked()).toEqual([]);
  });

  it("is set for an item that is open in the markup", async () => {
    await mount(itemHtml("a") + itemHtml("b", "open"));
    expect(locked()).toEqual(["b"]);
  });

  it("follows the open property and attribute", async () => {
    await mount(itemHtml("a"));
    item("a").open = true;
    expect(locked()).toEqual(["a"]);
    item("a").open = false;
    expect(locked()).toEqual([]);
    item("a").setAttribute("open", "");
    expect(locked()).toEqual(["a"]);
    item("a").removeAttribute("open");
    expect(locked()).toEqual([]);
  });

  it("is set on every trigger that cannot collapse its panel when code opens two", async () => {
    await mount(itemHtml("a") + itemHtml("b") + itemHtml("c"));
    trigger("a").click();
    item("b").open = true;
    expect(locked()).toEqual(["a", "b"]);
    trigger("c").click();
    expect(locked()).toEqual(["c"]);
  });

  it("follows single-panel when it changes, by property and by attribute", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"), "");
    group().singlePanel = true;
    expect(locked()).toEqual(["a"]);
    await settle();
    expect(group().hasAttribute("single-panel")).toBe(true);
    group().singlePanel = false;
    expect(locked()).toEqual([]);
    await settle();
    expect(group().hasAttribute("single-panel")).toBe(false);
    group().setAttribute("single-panel", "");
    expect(locked()).toEqual(["a"]);
    group().removeAttribute("single-panel");
    expect(locked()).toEqual([]);
  });

  it.each([null, undefined, ""])("takes singlePanel = %j as false", async (value) => {
    await mount(itemHtml("a", "open"));
    group().singlePanel = value as unknown as boolean;
    expect(group().singlePanel).toBe(false);
    expect(locked()).toEqual([]);
    await settle();
    expect(group().hasAttribute("single-panel")).toBe(false);
  });

  // Lit sets again, in its first update, what was assigned before the upgrade.
  it.each([
    [true, ""],
    [false, "single-panel"],
  ])("honours singlePanel = %j assigned before the upgrade", async (value, attrs) => {
    document.body.innerHTML = `<hp-accordion id="group" ${attrs}>${itemHtml("a", "open")}</hp-accordion>`;
    group().singlePanel = value;
    expect(locked()).toEqual(value ? ["a"] : []);
    await settle();
    expect(locked()).toEqual(value ? ["a"] : []);
    expect(group().hasAttribute("single-panel")).toBe(value);
  });

  it("is set on every trigger of the item", async () => {
    await mount(
      itemHtml("a", "", "", `<hp-accordion-trigger id="x-trigger">X</hp-accordion-trigger>`),
    );
    trigger("a").click();
    expect(locked()).toEqual(["a", "x"]);
  });

  it("keeps the trigger focusable, and clicking it still does nothing", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    trigger("a").click();
    const events: string[] = [];
    for (const name of ["hp-change", "hp-open", "hp-close"]) {
      group().addEventListener(name, () => events.push(name));
    }
    trigger("a").click();
    expect(events).toEqual([]);
    expect(item("a").open).toBe(true);
    expect(trigger("a").disabled).toBe(false);
    expect(trigger("a").hasAttribute("disabled")).toBe(false);
    expect(trigger("a").getAttribute("tabindex")).toBe("0");

    const arrow = (id: string, key: string) =>
      trigger(id).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    trigger("a").focus();
    arrow("a", "ArrowDown");
    expect(document.activeElement).toBe(trigger("b"));
    arrow("b", "ArrowUp");
    expect(document.activeElement).toBe(trigger("a"));
  });
});

describe("aria-disabled when the parts of a single-panel accordion change", () => {
  it("is set on an open item, or a trigger, that is added later", async () => {
    await mount(itemHtml("a"));
    group().insertAdjacentHTML("beforeend", itemHtml("b", "open"));
    expect(locked()).toEqual(["b"]);

    const late = document.createElement("hp-accordion-trigger");
    late.id = "late-trigger";
    item("b").append(late);
    expect(locked()).toEqual(["b", "late"]);
  });

  it("follows an item that moves to an accordion of the other kind", async () => {
    await mount(itemHtml("a", "open"));
    document.body.insertAdjacentHTML("beforeend", `<hp-accordion id="multi"></hp-accordion>`);
    group("multi").append(item("a"));
    expect(locked()).toEqual([]);
    group().append(item("a"));
    expect(locked()).toEqual(["a"]);
    document.body.append(item("a"));
    expect(locked()).toEqual([]);
  });

  it("follows a trigger that moves to a closed item", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    item("b").prepend(trigger("a"));
    expect(locked()).toEqual([]);
  });

  it("follows what changed while the accordion was detached", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const root = group();
    const [a, b] = [item("a"), item("b")];
    root.remove();
    a.open = false;
    b.open = true;
    document.body.append(root);
    expect(locked()).toEqual(["b"]);

    root.remove();
    root.singlePanel = false;
    document.body.append(root);
    expect(locked()).toEqual([]);
  });

  it("works when the parts are created and connected one by one, from the inside out", async () => {
    const [root, a, button] = ["", "-item", "-trigger"].map((part) =>
      document.createElement(`hp-accordion${part}`),
    ) as [HeadlessAccordion, HeadlessAccordionItem, HeadlessAccordionTrigger];
    button.id = "a-trigger";
    document.body.append(button);
    a.open = true;
    document.body.append(a);
    a.append(button);
    expect(locked()).toEqual([]);
    root.singlePanel = true;
    document.body.append(root);
    root.append(a);
    expect(locked()).toEqual(["a"]);
  });

  it("is removed in a copy of the accordion when the item closes there", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const html = document.body.innerHTML;
    document.body.innerHTML = html;
    await settle();
    expect(locked()).toEqual(["a"]);
    trigger("b").click();
    expect(locked()).toEqual(["b"]);
  });
});

describe("aria-disabled in nested accordions", () => {
  const nested = (attrs: string) =>
    `<hp-accordion id="inner" ${attrs}>${itemHtml("x", "open")}${itemHtml("y")}</hp-accordion>`;

  it("depends on the nearest accordion only", async () => {
    await mount(itemHtml("a", "open", "", nested("")) + itemHtml("b"));
    expect(locked()).toEqual(["a"]);
    group("inner").singlePanel = true;
    expect(locked()).toEqual(["a", "x"]);
    group().singlePanel = false;
    expect(locked()).toEqual(["x"]);
    trigger("y").click();
    expect(locked()).toEqual(["y"]);
  });

  it("is not taken from a single-panel accordion around a regular one", async () => {
    await mount(itemHtml("a", "open", "", nested("single-panel")), "");
    expect(locked()).toEqual(["x"]);
  });
});

describe("aria-disabled of a trigger that is open and also disabled", () => {
  it.each<[string, (on: boolean) => void]>([
    ["trigger", (on) => void (trigger("a").disabled = on)],
    ["item", (on) => void (item("a").disabled = on)],
    ["accordion", (on) => void (group().disabled = on)],
    ["trigger attribute", (on) => void trigger("a").toggleAttribute("disabled", on)],
  ])("stays while either reason holds (%s)", async (_, setDisabled) => {
    await mount(itemHtml("a", "open"));

    setDisabled(true);
    expect(ariaDisabled("a")).toBe("true");
    expect(trigger("a").hasAttribute("tabindex")).toBe(false);
    setDisabled(false);
    expect(ariaDisabled("a")).toBe("true");
    expect(trigger("a").getAttribute("tabindex")).toBe("0");

    setDisabled(true);
    item("a").open = false;
    expect(ariaDisabled("a")).toBe("true");
    setDisabled(false);
    expect(ariaDisabled("a")).toBe(null);
  });
});

describe("aria-disabled written by the author", () => {
  it.each(["true", "false"])("keeps %j while the item opens and closes", async (value) => {
    await mount(itemHtml("a", "", `aria-disabled="${value}"`) + itemHtml("b"));
    trigger("a").click();
    expect(ariaDisabled("a")).toBe(value);
    trigger("b").click();
    expect(ariaDisabled("a")).toBe(value);
    group().singlePanel = false;
    expect(ariaDisabled("a")).toBe(value);
  });

  it("keeps a value that replaces the one of the accordion", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    trigger("a").setAttribute("aria-disabled", "false");
    await settle();
    expect(ariaDisabled("a")).toBe("false");
    trigger("b").click();
    expect(ariaDisabled("a")).toBe("false");
  });
});
