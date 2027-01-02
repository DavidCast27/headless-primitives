import { beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { NavigationMenu } from "./index.js";

const trigger = (name: string, attributes = "") =>
  `<hp-navigation-menu-trigger data-name="${name}" ${attributes}>${name}</hp-navigation-menu-trigger>`;
const content = (name: string, inside = `<a href="#${name}">${name}</a>`, attributes = "") =>
  `<hp-navigation-menu-content data-name="${name}-panel" ${attributes}>${inside}</hp-navigation-menu-content>`;
const item = (name: string, inside = trigger(name) + content(name)) =>
  `<hp-navigation-menu-item data-name="${name}-item" value="${name}">${inside}</hp-navigation-menu-item>`;
const INDICATOR = "<hp-navigation-menu-indicator></hp-navigation-menu-indicator>";
const nav = (items = item("a") + item("b"), after = "") =>
  `<hp-navigation-menu><hp-navigation-menu-list>${items}</hp-navigation-menu-list>${after}</hp-navigation-menu>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

async function mount(markup = nav()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as NavigationMenu;
}

const get = (name: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(`[data-name="${name}"]`)!;

/** The trigger and the panel of an item agree, and the trigger refers to the panel. */
function expectWorking(name: string, open: boolean, root: ParentNode = document) {
  const [opener, panel] = [get(name, root), get(`${name}-panel`, root)];
  expect(panel.id).not.toBe("");
  expect(opener.getAttribute("aria-controls")).toBe(panel.id);
  expect(opener.getAttribute("aria-expanded")).toBe(String(open));
  expect(panel.getAttribute("data-state")).toBe(open ? "open" : "closed");
}

beforeEach(() => document.body.replaceChildren());

describe("a copy", () => {
  it.each(["cloneNode", "outerHTML"])("has its own ids with %s", async (way) => {
    const root = await mount();
    const copy = way === "cloneNode" ? (root.cloneNode(true) as HTMLElement) : html(root.outerHTML);
    document.body.append(copy);
    await frame();
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    expect(ids.length).toBe(4);
    expect(new Set(ids).size).toBe(4);
    get("a", copy).click();
    expectWorking("a", true, copy);
    expectWorking("b", false, copy);
    expectWorking("a", false, root);
  });

  it("keeps the ids of the author", async () => {
    const root = await mount(
      nav(item("a", trigger("a") + content("a", "", 'id="mine"')) + item("b")),
    );
    const copy = root.cloneNode(true) as HTMLElement;
    document.body.append(copy);
    await frame();
    expect(get("a-panel", copy).id).toBe("mine");
    expectWorking("a", false, copy);
  });
});

describe("the reference to the content", () => {
  it.each([false, true])("follows a content that replaces another (open: %s)", async (open) => {
    const root = await mount();
    if (open) root.open("a");
    get("a-panel").replaceWith(html(content("a")));
    expectWorking("a", open);
  });

  it("goes with the content", async () => {
    await mount();
    get("a-panel").remove();
    expect(get("a").hasAttribute("aria-controls")).toBe(false);
  });
});

describe("a menu inside a content", () => {
  const inner = nav(item("inner") + item("inner-2"), INDICATOR);

  it.each(["after", "before"])("has its own parts, %s the trigger", async (place) => {
    const parts = [trigger("a"), content("a", inner)];
    if (place === "before") parts.reverse();
    const root = await mount(nav(item("a", parts.join("")) + item("b")));
    get("a").click();
    expectWorking("a", true);
    expectWorking("inner", false);
    get("inner").click();
    expectWorking("inner", true);
    expectWorking("a", true);
    root.close();
    expectWorking("a", false);
  });

  it("keeps its own indicator", async () => {
    await mount(nav(item("a", trigger("a") + content("a", inner)) + item("b"), INDICATOR));
    const [innerOne, outerOne] = document.querySelectorAll("hp-navigation-menu-indicator");
    get("a").click();
    expect(outerOne.getAttribute("data-state")).toBe("visible");
    expect(innerOne.getAttribute("data-state")).toBe("hidden");
  });
});

describe("an indicator that arrives", () => {
  it("while a panel is open shows it at once, and keeps its state", async () => {
    const root = await mount();
    root.open("a");
    const indicator = html(INDICATOR);
    root.toggleAttribute("data-written");
    root.append(indicator);
    expect(indicator.getAttribute("data-state")).toBe("visible");
    await frame();
    expect(indicator.getAttribute("data-state")).toBe("visible");
  });

  it("is idle outside of a menu", async () => {
    document.body.append(html(INDICATOR));
    await frame();
    expect(document.body.firstElementChild!.getAttribute("data-state")).toBe("idle");
  });
});

describe("an item", () => {
  it("that arrives with the value of the menu opens, and the arrows reach it", async () => {
    const root = await mount();
    const list = root.firstElementChild!;
    root.value = "c";
    list.toggleAttribute("data-written");
    list.append(html(item("c")));
    expectWorking("c", true);
    get("b").focus();
    const init = { key: "ArrowRight", bubbles: true };
    get("b").dispatchEvent(new KeyboardEvent("keydown", init));
    expect(document.activeElement).toBe(get("c"));
  });

  it("of a list in a content is not one of the menu", async () => {
    const list = `<hp-navigation-menu-list>${item("deep")}</hp-navigation-menu-list>`;
    const root = await mount(nav(item("a", content("a", list) + trigger("a")) + item("b")));
    root.value = "deep";
    expect(get("deep").getAttribute("aria-expanded")).toBe("false");
  });
});
