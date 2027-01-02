import { beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessAccordion, HeadlessAccordionItem } from "./index.js";

const TRIGGER = "<hp-accordion-trigger>Title</hp-accordion-trigger>";
const CONTENT = "<hp-accordion-content>Text</hp-accordion-content>";
const item = (attributes = "", inside = TRIGGER + CONTENT) =>
  `<hp-accordion-item ${attributes}>${inside}</hp-accordion-item>`;
const accordion = (items = item(), attributes = "") =>
  `<hp-accordion ${attributes}>${items}</hp-accordion>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

/**
 * Appends to a connected element. While something connects, happy-dom repeats the last answer of
 * querySelectorAll() on the elements around it, unless something is written on them before.
 */
function append(parent: Element, ...parts: Element[]) {
  parent.toggleAttribute("data-written");
  parent.append(...parts);
}

const itemsOf = (root: Element) => [
  ...root.querySelectorAll<HeadlessAccordionItem>("hp-accordion-item"),
];
/** The parts of an item that has nothing nested. */
const partsOf = (one: Element) => ({
  trigger: one.querySelector<HTMLElement>("hp-accordion-trigger")!,
  content: one.querySelector<HTMLElement>("hp-accordion-content")!,
});

/** The parts of the item refer to each other and carry its state. */
function expectWorking(one: HeadlessAccordionItem, open: boolean) {
  const { trigger, content } = partsOf(one);
  expect(content.id).not.toBe("");
  expect(trigger.id).not.toBe("");
  expect(content.getAttribute("aria-labelledby")).toBe(trigger.id);
  expect(content.getAttribute("data-state")).toBe(open ? "open" : "closed");
  expect(trigger.getAttribute("aria-controls")).toBe(content.id);
  expect(trigger.getAttribute("aria-expanded")).toBe(String(open));
}

function expectNoRepeatedIds() {
  const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
}

async function mount(markup = accordion()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as HeadlessAccordion;
}

beforeEach(() => document.body.replaceChildren());

describe("parts that arrive after the item", () => {
  it.each(["", "open"])("get its state at once, one by one (%s)", async (attributes) => {
    const [one] = itemsOf(await mount(accordion(item(attributes, ""))));
    const content = html(CONTENT);
    append(one, content);
    expect(content.getAttribute("data-state")).toBe(attributes ? "open" : "closed");
    await frame();
    one.prepend(html(TRIGGER));
    expectWorking(one, Boolean(attributes));
    partsOf(one).trigger.click();
    expectWorking(one, !attributes);
  });

  it("get the disabled and the lock of an open item in single-panel mode", async () => {
    const root = await mount(
      accordion(item("open", CONTENT) + item("disabled", CONTENT), "single-panel"),
    );
    const [open, disabled] = itemsOf(root);
    for (const one of [open, disabled]) one.prepend(html(TRIGGER));
    expect(partsOf(open).trigger.hasAttribute("data-hp-locked")).toBe(true);
    expect(partsOf(open).trigger.getAttribute("tabindex")).toBe("0");
    expect(partsOf(disabled).trigger.hasAttribute("disabled")).toBe(true);
    expect(partsOf(disabled).trigger.hasAttribute("tabindex")).toBe(false);
  });

  it("emit nothing", async () => {
    const root = await mount(accordion(item("open") + item("open", ""), "single-panel"));
    const listener = vi.fn();
    for (const name of ["hp-open", "hp-close", "hp-change", "hp-item-open"]) {
      root.addEventListener(name, listener);
    }
    const last = itemsOf(root)[1];
    append(last, html(TRIGGER), html(CONTENT));
    partsOf(last).content.replaceWith(html(CONTENT));
    await frame();
    expect(listener).not.toHaveBeenCalled();
    expect(itemsOf(root).map((one) => one.open)).toEqual([false, true]);
  });
});

describe("parts that replace others", () => {
  it.each([
    ["trigger", TRIGGER],
    ["content", CONTENT],
  ])("a new %s works at once, and the old one loses the generated id", async (name, markup) => {
    const [one] = itemsOf(await mount(accordion(item("open"))));
    const old = one.querySelector<HTMLElement>(`hp-accordion-${name}`)!;
    old.replaceWith(html(markup));
    expectWorking(one, true);
    document.body.append(old);
    expect(old.id).toBe("");
    expectNoRepeatedIds();
  });

  it("the references to one that leaves go with it, also with an id of the author", async () => {
    const [one] = itemsOf(
      await mount(
        accordion(
          item(
            "",
            `<hp-accordion-trigger id="mine"></hp-accordion-trigger>
             <hp-accordion-content id="panel"></hp-accordion-content>`,
          ),
        ),
      ),
    );
    const { trigger, content } = partsOf(one);
    content.remove();
    expect(trigger.getAttribute("aria-controls")).not.toBe("panel");
    one.append(content);
    expectWorking(one, false);
    trigger.remove();
    expect(content.hasAttribute("aria-labelledby")).toBe(false);
  });
});

describe("ids of the parts", () => {
  it.each(["", "open", 'value="faq"', 'value="faq" open'])(
    "are its own in a copy (%s)",
    async (attributes) => {
      const root = await mount(accordion(item(attributes) + item()));
      const before = root.outerHTML;
      const copy = root.cloneNode(true) as HeadlessAccordion;
      document.body.append(copy);
      const isOpen = attributes.includes("open");
      expectWorking(itemsOf(copy)[0], isOpen);
      expectWorking(itemsOf(copy)[1], false);
      expectNoRepeatedIds();
      partsOf(copy).trigger.click();
      expectWorking(itemsOf(copy)[0], !isOpen);
      await frame();
      expect(root.outerHTML).toBe(before);
    },
  );

  it("are different in two accordions that have the same values", async () => {
    await mount(accordion(item('value="faq"')) + accordion(item('value="faq"')));
    expectNoRepeatedIds();
  });

  it("are one id when the value has a space", async () => {
    const [one] = itemsOf(await mount(accordion(item('value="my question"'))));
    expectWorking(one, false);
    expect(partsOf(one).content.id).not.toContain(" ");
  });

  it("keeps the ones of the author in a copy", async () => {
    const root = await mount(
      accordion(
        item(
          "",
          `<hp-accordion-trigger id="a"></hp-accordion-trigger>
           <hp-accordion-content id="b"></hp-accordion-content>`,
        ),
      ),
    );
    const copy = root.cloneNode(true) as HeadlessAccordion;
    document.body.append(copy);
    const { trigger, content } = partsOf(copy);
    expect([trigger.id, content.id]).toEqual(["a", "b"]);
  });

  it("stay when the accordion moves or its items change places", async () => {
    const root = await mount(accordion(item('open value="a"') + item('value="b"')));
    const before = itemsOf(root).map((one) => one.outerHTML);
    root.append(itemsOf(root)[0]);
    await frame();
    document.body.appendChild(document.createElement("div")).append(root);
    await frame();
    expect(itemsOf(root).map((one) => one.outerHTML)).toEqual(before.reverse());
  });
});
