import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessTree } from "./tree.js";
import type { HeadlessTreeItem } from "./tree-item.js";

const byId = (id: string) => document.getElementById(id) as HeadlessTreeItem;
const focused = () => document.activeElement!.id;
const stops = () =>
  Array.from(document.querySelectorAll('hp-tree-item[tabindex="0"]'), ({ id }) => id);

const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const item = (id: string, attributes = "", children = "", content = id) =>
  `<hp-tree-item id="${id}" value="${id}" ${attributes}>${content}${
    children && `<hp-tree-group>${children}</hp-tree-group>`
  }</hp-tree-item>`;

/** Mounts a tree, and records the events that leave it, as "type:value". */
async function mount(items: string, attributes = "", around = "") {
  document.body.innerHTML = `<div ${around}><hp-tree id="tree" ${attributes}>${items}</hp-tree></div><button id="out"></button>`;
  await settle();
  const events: string[] = [];
  for (const type of ["hp-select", "hp-expand", "hp-collapse"]) {
    document.body.firstElementChild!.addEventListener(type, (event) => {
      events.push(`${type}:${(event as CustomEvent).detail.value}`);
    });
  }
  return { tree: document.getElementById("tree") as HeadlessTree, events };
}

/** Sends the key to what has the focus. Gives whether the tree used it. */
function press(key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    composed: true,
    cancelable: true,
    ...init,
  });
  document.activeElement!.dispatchEvent(event);
  return event.defaultPrevented;
}

const walk = (...keys: string[]) =>
  keys.map((key) => {
    press(key);
    return focused();
  });

// happy-dom gives no style to `hidden` and `dir`.
const HIDDEN = `style="display: none"`;
const RTL = `style="direction: rtl"`;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("the keys that move", () => {
  it.each([HIDDEN, "inert"])("skip an item that is %s, and what it holds", async (attribute) => {
    await mount(
      item("a") + item("b", `${attribute} expanded`, item("b1")) + item("c") + item("d", attribute),
    );
    byId("a").focus();
    expect(walk("ArrowDown", "ArrowDown", "ArrowUp", "End", "Home")).toEqual([
      "c",
      "c",
      "a",
      "c",
      "a",
    ]);
  });

  it("go into an open item through the first child that can be used", async () => {
    const { events } = await mount(
      item("p", "expanded", item("p1", HIDDEN) + item("p2")) +
        item("q", "expanded", item("q1", HIDDEN)),
    );
    byId("p").focus();
    expect(walk("ArrowRight", "ArrowLeft")).toEqual(["p2", "p"]);
    byId("q").focus();
    expect(press("ArrowRight")).toBe(true);
    expect(focused()).toBe("q");
    expect(events).toEqual([]);
  });

  it("open, go in, come back and close from right to left", async () => {
    const { events } = await mount(item("p", "", item("p1")), "", RTL);
    byId("p").focus();
    expect(walk("ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowRight")).toEqual([
      "p",
      "p1",
      "p",
      "p",
    ]);
    expect(events).toEqual(["hp-expand:p", "hp-collapse:p"]);
  });

  it("are for the browser with Alt, Ctrl or Meta, and not with Shift", async () => {
    const { events } = await mount(item("a") + item("p", "", item("p1")) + item("z"));
    byId("p").focus();
    for (const modifier of ["altKey", "ctrlKey", "metaKey"]) {
      for (const key of ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End"]) {
        expect(press(key, { [modifier]: true }), `${modifier} ${key}`).toBe(false);
      }
    }
    expect([focused(), events]).toEqual(["p", []]);
    expect(press("ArrowDown", { shiftKey: true })).toBe(true);
    expect(focused()).toBe("z");
  });

  it("do nothing when something has already used them", async () => {
    const { tree, events } = await mount(item("a") + item("p", "", item("p1")) + item("z"));
    tree.addEventListener("keydown", (event) => event.preventDefault(), { capture: true });
    byId("p").focus();
    expect(walk("ArrowDown", "ArrowUp", "ArrowRight", "Home", "End")).toEqual(Array(5).fill("p"));
    expect(events).toEqual([]);
  });
});

it.each(["ctrlKey", "metaKey", "shiftKey"])("selects with %s, also several", async (modifier) => {
  const { tree, events } = await mount(item("a") + item("b"), "multi-select");
  byId("a").focus();
  expect(press(" ", { [modifier]: true })).toBe(true);
  press("ArrowDown");
  expect(press("Enter", { [modifier]: true })).toBe(true);
  byId("b").dispatchEvent(new MouseEvent("click", { bubbles: true, [modifier]: true }));
  expect(events).toEqual(["hp-select:a", "hp-select:b", "hp-select:b"]);
  expect([...tree.getSelectedValues()]).toEqual(["a"]);
});

describe("what is inside an item", () => {
  const KEYS = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "];

  it.each([
    ["a field", `<input id="inner">`],
    ["a text area", `<textarea id="inner"></textarea>`],
    ["a select", `<select id="inner"></select>`],
    ["an editor", `<div id="inner" contenteditable="true" tabindex="0"></div>`],
  ])("%s keeps its keys", async (_, content) => {
    const { events } = await mount(item("a") + item("p", "", item("p1"), content) + item("z"));
    document.getElementById("inner")!.focus();
    for (const key of KEYS) expect(press(key), key).toBe(false);
    expect([focused(), events]).toEqual(["inner", []]);
  });

  it("a button keeps Enter and Space, and its click gets to the item", async () => {
    const { events } = await mount(item("a", "", "", `<button id="inner"></button>`) + item("b"));
    document.getElementById("inner")!.focus();
    for (const key of ["Enter", " "]) expect(press(key), key).toBe(false);
    expect(events).toEqual([]);
    document.getElementById("inner")!.click();
    expect(events).toEqual(["hp-select:a"]);
    expect(walk("ArrowDown")).toEqual(["b"]);
  });
});

describe("the tab stop", () => {
  it("is the focused item, and then the selected one", async () => {
    await mount(item("a") + item("b") + item("c"), `selected="b"`);
    expect(stops()).toEqual(["b"]);
    byId("b").focus();
    walk("ArrowDown");
    expect(stops()).toEqual(["c"]);
    document.getElementById("out")!.focus();
    expect(stops()).toEqual(["b"]);
  });

  it.each(["", "multi-select"])(
    "is the last one used if none is selected, with %j",
    async (attributes) => {
      await mount(item("a") + item("b") + item("c"), attributes);
      byId("a").focus();
      walk("ArrowDown");
      document.getElementById("out")!.focus();
      expect(stops()).toEqual(["b"]);
    },
  );

  it("is not the selected item while it is hidden", async () => {
    await mount(item("a", HIDDEN) + item("b", HIDDEN) + item("c"), `selected="b"`);
    expect(stops()).toEqual(["c"]);
    byId("b").style.display = "";
    await settle();
    expect(stops()).toEqual(["b"]);
  });
});

describe("the focused item leaves", () => {
  const abc = item("a") + item("p", "expanded", item("p1") + item("p2")) + item("z");

  it.each([
    ["p1", "p2"],
    ["p2", "z"],
    ["p", "z"],
    ["z", "p2"],
  ])("without %s, the focus goes to %s", async (id, next) => {
    const { events } = await mount(abc);
    byId(id).focus();
    byId(id).remove();
    await settle();
    expect([focused(), stops()]).toEqual([next, [next]]);
    expect(events).toEqual([]);
  });

  it("goes to the new item with the same value", async () => {
    const { tree } = await mount(abc);
    byId("p1").focus();
    tree.innerHTML = abc;
    await settle();
    expect([focused(), stops()]).toEqual(["p1", ["p1"]]);
  });

  it("stays on an item that is disabled", async () => {
    await mount(abc);
    byId("p1").focus();
    byId("p1").setAttribute("disabled", "");
    await settle();
    expect([focused(), stops()]).toEqual(["p1", ["p1"]]);
  });

  describe("because a group closes", () => {
    it.each(["p1", "inner"])("from %s, it goes to the item that closes", async (id) => {
      const inner = item("p1", "", "", `<button id="inner"></button>`);
      const { events } = await mount(item("a") + item("p", "expanded", inner) + item("z"));
      document.getElementById(id)!.focus();
      byId("p").expanded = false;
      expect(stops()).toEqual(["p"]);
      await settle();
      expect([focused(), stops()]).toEqual(["p", ["p"]]);
      expect(events).toEqual([]);
    });

    it("goes to the outer one of two that close", async () => {
      await mount(item("o", "expanded", item("p", "expanded", item("p1"))));
      byId("p1").focus();
      byId("p").expanded = false;
      byId("o").expanded = false;
      await settle();
      expect(focused()).toBe("o");
    });

    it("stays if the group opens again at once, or if it is in another one", async () => {
      await mount(abc);
      byId("p1").focus();
      byId("p").expanded = false;
      byId("p").expanded = true;
      await settle();
      expect([focused(), stops()]).toEqual(["p1", ["p1"]]);

      byId("z").focus();
      byId("p").expanded = false;
      await settle();
      expect([focused(), stops()]).toEqual(["z", ["z"]]);
    });
  });
});

it("does not look at all the items for each one that opens", async () => {
  const { tree } = await mount(
    Array.from({ length: 20 }, (_, i) => item(`p${i}`, "", item(`c${i}`))).join(""),
  );
  const look = vi.spyOn(tree as unknown as { _getVisibleItems(): unknown }, "_getVisibleItems");
  for (const each of Array.from(tree.children)) (each as HeadlessTreeItem).expanded = true;
  for (const each of Array.from(tree.children)) (each as HeadlessTreeItem).expanded = false;
  expect(look).not.toHaveBeenCalled();
  for (const each of Array.from(tree.children)) (each as HeadlessTreeItem).expanded = true;
  await settle();
  expect(stops()).toEqual(["p0"]);
  walkTo(tree, "c19");
  expect(stops()).toEqual(["c19"]);
});

function walkTo(tree: HeadlessTree, id: string) {
  (tree.firstElementChild as HTMLElement).focus();
  press("End");
  expect(focused()).toBe(id);
}
