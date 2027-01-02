import { beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessContextMenu } from "./index.js";

const TRIGGER = '<hp-context-menu-trigger tabindex="0">Area</hp-context-menu-trigger>';
const item = (value: string) =>
  `<hp-context-menu-item value="${value}">${value}</hp-context-menu-item>`;
const content = (inside = item("a") + item("b")) =>
  `<hp-context-menu-content>${inside}</hp-context-menu-content>`;
const menu = (inside = TRIGGER + content()) => `<hp-context-menu>${inside}</hp-context-menu>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

async function mount(markup = menu()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as HeadlessContextMenu;
}

const triggerOf = (root: Element) => root.querySelector<HTMLElement>("hp-context-menu-trigger")!;
const contentOf = (root: Element) => root.querySelector<HTMLElement>("hp-context-menu-content")!;
const state = (root: Element) => [
  triggerOf(root).getAttribute("data-state"),
  contentOf(root).getAttribute("data-state"),
];
const rightClick = (target: Element) =>
  target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));

beforeEach(() => document.body.replaceChildren());

describe("a copy", () => {
  it.each(["cloneNode", "outerHTML"])("has its own ids with %s", async (way) => {
    const root = await mount();
    const copy = way === "cloneNode" ? (root.cloneNode(true) as HTMLElement) : html(root.outerHTML);
    document.body.append(copy);
    await frame();
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    expect(ids.length).toBe(6);
    expect(new Set(ids).size).toBe(6);
    rightClick(triggerOf(copy));
    expect(state(copy)).toEqual(["open", "open"]);
    expect(state(root)).toEqual(["closed", "closed"]);
  });

  it("keeps the ids of the author", async () => {
    const root = await mount(menu(TRIGGER + '<hp-context-menu-content id="mine">'));
    const copy = root.cloneNode(true) as HTMLElement;
    document.body.append(copy);
    await frame();
    expect(contentOf(copy).id).toBe("mine");
  });
});

describe("a trigger that is replaced while the menu is open", () => {
  const openWithKeys = (root: HeadlessContextMenu) => {
    triggerOf(root).focus();
    const init = { key: "F10", shiftKey: true, bubbles: true };
    triggerOf(root).dispatchEvent(new KeyboardEvent("keydown", init));
  };

  it("has the state of the menu, and gets the focus that the old one had", async () => {
    const root = await mount();
    openWithKeys(root);
    triggerOf(root).replaceWith(html(TRIGGER));
    expect(state(root)).toEqual(["open", "open"]);
    root.close();
    expect(state(root)).toEqual(["closed", "closed"]);
    expect(document.activeElement).toBe(triggerOf(root));
  });

  it("gets the focus when a handler of hp-select replaces it", async () => {
    const root = await mount();
    root.addEventListener("hp-select", () => triggerOf(root).replaceWith(html(TRIGGER)));
    openWithKeys(root);
    root.querySelector<HTMLElement>("hp-context-menu-item")!.click();
    expect(root.open).toBe(false);
    expect(document.activeElement).toBe(triggerOf(root));
  });

  it("leaves the focus alone when something else had it", async () => {
    const root = await mount(menu() + "<input>");
    const field = document.querySelector("input")!;
    field.focus();
    rightClick(triggerOf(root));
    triggerOf(root).replaceWith(html(TRIGGER));
    root.close();
    expect(document.activeElement).toBe(field);
  });
});
