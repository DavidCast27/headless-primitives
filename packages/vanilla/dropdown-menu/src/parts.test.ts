import { beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessDropdownMenu, HeadlessDropdownMenuTrigger } from "./index.js";

const TRIGGER = "<hp-dropdown-menu-trigger>Menu</hp-dropdown-menu-trigger>";
const item = (value: string) =>
  `<hp-dropdown-menu-item value="${value}">${value}</hp-dropdown-menu-item>`;
const content = (inside = item("a") + item("b")) =>
  `<hp-dropdown-menu-content>${inside}</hp-dropdown-menu-content>`;
const menu = (inside = TRIGGER + content(), attributes = "") =>
  `<hp-dropdown-menu ${attributes}>${inside}</hp-dropdown-menu>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

async function mount(markup = menu()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as HeadlessDropdownMenu;
}

/** The parts of a menu that has nothing nested. */
const partsOf = (root: Element) => ({
  trigger: root.querySelector<HeadlessDropdownMenuTrigger>("hp-dropdown-menu-trigger")!,
  content: root.querySelector<HTMLElement>("hp-dropdown-menu-content")!,
});

/** The parts refer to each other and carry the state of the menu. */
function expectWorking(root: Element, open: boolean) {
  const { trigger, content } = partsOf(root);
  expect(content.id).not.toBe("");
  expect(trigger.getAttribute("aria-controls")).toBe(content.id);
  expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
  expect(trigger.getAttribute("aria-expanded")).toBe(String(open));
  expect(content.getAttribute("data-state")).toBe(open ? "open" : "closed");
}

function expectNoRepeatedIds() {
  const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
}

beforeEach(() => document.body.replaceChildren());

describe("a copy", () => {
  it.each(["cloneNode", "outerHTML"])("has its own ids with %s", async (way) => {
    const root = await mount();
    const { id } = partsOf(root).content;
    const copy = way === "cloneNode" ? (root.cloneNode(true) as HTMLElement) : html(root.outerHTML);
    document.body.append(copy);
    await frame();
    expectNoRepeatedIds();
    expect(partsOf(root).content.id).toBe(id);
    partsOf(copy).trigger.click();
    expectWorking(copy, true);
    expectWorking(root, false);
  });

  it("of an open one is open, with its own ids", async () => {
    const root = await mount();
    root.open = true;
    await root.updateComplete;
    const copy = root.cloneNode(true) as HTMLElement;
    document.body.append(copy);
    await frame();
    expectNoRepeatedIds();
    expectWorking(copy, true);
  });

  it("keeps the ids of the author", async () => {
    const root = await mount(menu(TRIGGER + '<hp-dropdown-menu-content id="mine">'));
    const copy = root.cloneNode(true) as HTMLElement;
    document.body.append(copy);
    await frame();
    expect(partsOf(copy).content.id).toBe("mine");
    expect(partsOf(copy).trigger.getAttribute("aria-controls")).toBe("mine");
  });
});

describe("the reference to the content", () => {
  it("goes with the content", async () => {
    const root = await mount();
    const { trigger, content: old } = partsOf(root);
    old.remove();
    expect(trigger.hasAttribute("aria-controls")).toBe(false);
    root.append(old);
    expectWorking(root, false);
  });

  it("is the one of a content that replaces another, also while the menu is open", async () => {
    const root = await mount();
    root.open = true;
    partsOf(root).content.replaceWith(html(content()));
    expectWorking(root, true);
  });
});

describe("one menu inside the other", () => {
  it.each(["after", "before"])("has its own parts, %s the trigger", async (place) => {
    const inner = menu().replace("<hp-dropdown-menu ", '<hp-dropdown-menu id="inner" ');
    const outer = content(item("x") + inner);
    const root = await mount(menu(place === "after" ? TRIGGER + outer : outer + TRIGGER));
    const own = (name: string) =>
      [...root.children].find(({ localName }) => localName === `hp-dropdown-menu-${name}`)!;
    expect(own("trigger").getAttribute("aria-controls")).toBe(own("content").id);
    expectWorking(document.getElementById("inner")!, false);
    (own("trigger") as HTMLElement).click();
    expect(own("content").getAttribute("data-state")).toBe("open");
    expectWorking(document.getElementById("inner")!, false);
  });
});

describe("focus after hp-select", () => {
  const select = (root: HeadlessDropdownMenu) => {
    root.openMenu();
    root.querySelector<HTMLElement>("hp-dropdown-menu-item")!.click();
  };

  it("goes to the trigger that the handler puts in the place of the old one", async () => {
    const root = await mount();
    root.addEventListener("hp-select", () => partsOf(root).trigger.replaceWith(html(TRIGGER)));
    select(root);
    expect(root.open).toBe(false);
    expect(document.activeElement).toBe(partsOf(root).trigger);
  });

  it("goes back to the trigger after a field that the handler removes", async () => {
    const root = await mount();
    root.addEventListener("hp-select", () => {
      const field = document.createElement("textarea");
      document.body.append(field);
      field.focus();
      field.remove();
    });
    select(root);
    expect(document.activeElement).toBe(partsOf(root).trigger);
  });

  it("stays where the handler moved it", async () => {
    const root = await mount(menu() + "<input>");
    const field = document.querySelector("input")!;
    root.addEventListener("hp-select", () => field.focus());
    select(root);
    expect(document.activeElement).toBe(field);
  });
});
