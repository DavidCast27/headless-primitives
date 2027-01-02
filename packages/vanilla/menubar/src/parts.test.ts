import { beforeEach, describe, expect, it } from "vitest";
import "./index.js";
import type { HeadlessMenubar, HeadlessMenubarSub } from "./index.js";

const item = (value: string) => `<hp-menubar-item value="${value}">${value}</hp-menubar-item>`;
const trigger = (name: string) =>
  `<hp-menubar-trigger data-name="${name}">${name}</hp-menubar-trigger>`;
const content = (name: string, inside = item(`${name}-a`) + item(`${name}-b`)) =>
  `<hp-menubar-content data-name="${name}-panel">${inside}</hp-menubar-content>`;
const menu = (name: string, inside = trigger(name) + content(name)) =>
  `<hp-menubar-menu value="${name}">${inside}</hp-menubar-menu>`;
const subTrigger = (name: string) =>
  `<hp-menubar-sub-trigger data-name="${name}">${name}</hp-menubar-sub-trigger>`;
const sub = (name: string, inside = item(`${name}-a`)) =>
  `<hp-menubar-sub data-name="${name}-sub">${subTrigger(name)}
    <hp-menubar-sub-content data-name="${name}-panel">${inside}</hp-menubar-sub-content>
  </hp-menubar-sub>`;
const bar = (menus = menu("file") + menu("edit")) => `<hp-menubar>${menus}</hp-menubar>`;

const frame = () => new Promise(requestAnimationFrame);
const html = (markup: string) => {
  const template = document.createElement("template");
  template.innerHTML = markup;
  return document.importNode(template.content, true).firstElementChild as HTMLElement;
};

async function mount(markup = bar()) {
  document.body.innerHTML = markup;
  await frame();
  return document.body.firstElementChild as HeadlessMenubar;
}

const get = (name: string, root: ParentNode = document) =>
  root.querySelector<HTMLElement>(`[data-name="${name}"]`)!;

/** The trigger and the panel of a menu or of a submenu refer to each other and agree. */
function expectWorking(name: string, open: boolean, root: ParentNode = document) {
  const [opener, panel] = [get(name, root), get(`${name}-panel`, root)];
  expect(opener.id).not.toBe("");
  expect(panel.id).not.toBe("");
  expect(opener.getAttribute("aria-controls")).toBe(panel.id);
  expect(panel.getAttribute("aria-labelledby")).toBe(opener.id);
  expect(opener.getAttribute("aria-expanded")).toBe(String(open));
  expect(opener.getAttribute("data-state")).toBe(open ? "open" : "closed");
  expect(panel.getAttribute("data-state")).toBe(open ? "open" : "closed");
}

const press = (key: string) => {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(event);
};
const focused = () => document.activeElement!.textContent!.trim();

beforeEach(() => document.body.replaceChildren());

describe("a copy", () => {
  const MENUS = menu("file", trigger("file") + content("file", sub("send"))) + menu("edit");

  it.each(["cloneNode", "outerHTML"])("has its own ids with %s", async (way) => {
    const root = await mount(bar(MENUS));
    const copy = way === "cloneNode" ? (root.cloneNode(true) as HTMLElement) : html(root.outerHTML);
    document.body.append(copy);
    await frame();
    const ids = [...document.querySelectorAll("[id]")].map(({ id }) => id);
    expect(ids.length).toBe(12);
    expect(new Set(ids).size).toBe(12);
    get("file", copy).click();
    get("send", copy).click();
    for (const name of ["file", "send", "edit"]) {
      expectWorking(name, name !== "edit", copy);
      expectWorking(name, false, root);
    }
  });

  it("keeps the ids of the author", async () => {
    const root = await mount(
      bar(menu("file", trigger("file") + content("file"))).replace(
        'data-name="file"',
        'data-name="file" id="mine"',
      ),
    );
    const copy = root.cloneNode(true) as HTMLElement;
    document.body.append(copy);
    await frame();
    expect(get("file", copy).id).toBe("mine");
    expectWorking("file", false, copy);
  });
});

describe("a menubar inside a panel", () => {
  const inner = bar(
    menu("inner", trigger("inner") + content("inner", sub("deep"))) + menu("inner-2"),
  );
  const OUTER = [trigger("file"), content("file", item("x") + inner + item("y") + sub("send"))];

  it.each(["after", "before"])("has its own parts, %s the trigger", async (place) => {
    const parts = place === "after" ? OUTER : [...OUTER].reverse();
    await mount(bar(menu("file", parts.join("")) + menu("edit")));
    get("file").click();
    expectWorking("file", true);
    expectWorking("inner", false);

    get("inner").click();
    expectWorking("inner", true);
    expectWorking("file", true);
    get("deep").click();
    expectWorking("deep", true);
    expectWorking("send", false);

    get("edit").click();
    expectWorking("edit", true);
    expectWorking("file", false);
  });

  it("gives the outer one neither its triggers nor its items", async () => {
    await mount(bar(menu("file", OUTER.join("")) + menu("edit")));
    get("file").focus();
    press("ArrowDown");
    expect(focused()).toBe("x");
    press("ArrowDown");
    expect(focused()).toBe("y");
    press("Escape");
    get("file").focus();
    press("ArrowRight");
    expect(focused()).toBe("edit");
    press("ArrowRight");
    expect(focused()).toBe("file");
  });

  it("keeps a tab stop of its own", async () => {
    await mount(bar(menu("file", OUTER.join("")) + menu("edit")));
    const stops = [...document.querySelectorAll('hp-menubar-trigger[tabindex="0"]')];
    expect(stops.map((stop) => stop.textContent)).toEqual(["file", "inner"]);
  });
});

describe("parts that change while a menu is open", () => {
  const MENUS = menu("file", trigger("file") + content("file", item("x") + sub("send")));

  it("a new trigger takes the place of the old one, and nothing closes", async () => {
    const root = await mount(bar(MENUS + menu("edit")));
    get("file").click();
    press("ArrowDown");
    get("send").click();
    const old = get("file");
    old.replaceWith(html(trigger("file")));
    expectWorking("file", true);
    expectWorking("send", true);
    expect(old.hasAttribute("aria-controls")).toBe(false);
    expect(old.getAttribute("aria-expanded")).toBe("false");
    await frame();
    root.value = "";
    expectWorking("file", false);
    expectWorking("send", false);
  });

  it("keeps the highlight when the trigger is replaced", async () => {
    await mount(bar(MENUS));
    get("file").focus();
    press("ArrowDown");
    get("file").replaceWith(html(trigger("file")));
    expect(document.querySelector("[data-highlighted]")?.textContent).toBe("x");
    press("Escape");
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });

  it("a panel that arrives before the old one leaves keeps the trigger", async () => {
    await mount(bar(MENUS));
    get("file").click();
    const old = get("file-panel");
    old.before(html(content("file", item("new"))));
    expectWorking("file", true);
    old.remove();
    expectWorking("file", true);
    await frame();
    expectWorking("file", true);
  });

  it("a new trigger of a submenu keeps it open", async () => {
    await mount(bar(MENUS));
    get("file").click();
    get("send").click();
    get("send").replaceWith(html(subTrigger("send")));
    expectWorking("send", true);
    expect((get("send-sub") as HeadlessMenubarSub).open).toBe(true);
  });
});

describe("a trigger that moves to another menu", () => {
  it.each([
    ["earlier", "first", "second"],
    ["later", "second", "first"],
  ])("that is %s works there", async (_place, to, from) => {
    await mount(
      bar(
        ["first", "second"]
          .map((name) => menu(name, (name === from ? trigger("moved") : "") + content(name)))
          .join(""),
      ),
    );
    const moved = get("moved");
    const panel = get(`${to}-panel`);
    // While something connects, happy-dom repeats the last answer of querySelectorAll() on the
    // elements around it, unless something is written on them before.
    moved.remove();
    panel.parentElement!.toggleAttribute("data-written");
    panel.before(moved);
    await frame();
    expect(moved.getAttribute("aria-controls")).toBe(get(`${to}-panel`).id);
    expect(get(`${from}-panel`).hasAttribute("aria-labelledby")).toBe(false);
    moved.click();
    expect(get(`${to}-panel`).getAttribute("data-state")).toBe("open");
    expect(moved.getAttribute("aria-expanded")).toBe("true");
  });
});
