import { afterEach, describe, expect, it } from "vitest";
import "./index.js";
import type {
  HeadlessAccordion,
  HeadlessAccordionItem,
  HeadlessAccordionTrigger,
} from "./accordion.js";

// Longer than a frame, so that requestAnimationFrame and the update of Lit have run
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const group = (id = "group") => get<HeadlessAccordion>(id);
const item = (id: string) => get<HeadlessAccordionItem>(id);
const trigger = (id: string) => get<HeadlessAccordionTrigger>(`${id}-trigger`);

const itemHtml = (id: string, attrs = "", content = "") => `
  <hp-accordion-item id="${id}" value="${id}" ${attrs}>
    <hp-accordion-trigger id="${id}-trigger">${id}</hp-accordion-trigger>
    <hp-accordion-content id="${id}-content">${content}</hp-accordion-content>
  </hp-accordion-item>`;

const accordionHtml = (items: string, attrs = "single-panel", id = "group") =>
  `<hp-accordion id="${id}" ${attrs}>${items}</hp-accordion>`;

async function mount(items: string, attrs = "single-panel") {
  document.body.innerHTML = accordionHtml(items, attrs);
  await settle();
}

/** The ids of the items that are open, by the property. */
const open = () =>
  Array.from(document.querySelectorAll<HeadlessAccordionItem>("hp-accordion-item"))
    .filter((el) => el.open)
    .map((el) => el.id);

/** The ids of the items whose content is shown. */
const shown = () =>
  Array.from(document.querySelectorAll("hp-accordion-content[data-state='open']"), (el) =>
    el.id.replace("-content", ""),
  );

/** The ids of the triggers that have the `aria-disabled` of a panel that cannot be collapsed. */
const locked = () =>
  Array.from(
    document.querySelectorAll("hp-accordion-trigger[data-hp-locked][aria-disabled='true']"),
    (el) => el.id.replace("-trigger", ""),
  );

/** The ids of the triggers that have either attribute of the lock. */
const marked = () =>
  Array.from(document.querySelectorAll("hp-accordion-trigger"))
    .filter((el) => el.hasAttribute("data-hp-locked") || el.hasAttribute("aria-disabled"))
    .map((el) => el.id.replace("-trigger", ""));

const PUBLIC = ["hp-change", "hp-open", "hp-close"];

/** Records each event with the id of its item and its detail, from now on. */
function record(types = PUBLIC) {
  const seen: string[] = [];
  const controller = new AbortController();
  for (const type of types) {
    document.addEventListener(
      type,
      (event) => {
        const { id } = event.target as Element;
        seen.push(`${type} ${id} ${JSON.stringify((event as CustomEvent).detail)}`);
      },
      { signal: controller.signal },
    );
  }
  stops.push(() => controller.abort());
  return seen;
}

const stops: (() => void)[] = [];

const closed = (id: string) => [
  `hp-change ${id} {"open":false,"value":"${id}"}`,
  `hp-close ${id} {"value":"${id}"}`,
];
const opened = (id: string) => [
  `hp-change ${id} {"open":true,"value":"${id}"}`,
  `hp-open ${id} {"value":"${id}"}`,
];

afterEach(() => {
  stops.splice(0).forEach((stop) => stop());
  document.body.innerHTML = "";
});

describe("single-panel accordion when code opens an item", () => {
  it.each<[string, (id: string) => void]>([
    ["property", (id) => void (item(id).open = true)],
    ["attribute", (id) => item(id).setAttribute("open", "")],
    ["toggleAttribute", (id) => void item(id).toggleAttribute("open", true)],
  ])("closes the one that was open, in the same task (%s)", async (_, openIt) => {
    await mount(itemHtml("a") + itemHtml("b") + itemHtml("c"));
    trigger("a").click();

    openIt("b");
    expect(open()).toEqual(["b"]);
    expect(shown()).toEqual(["b"]);
    expect(trigger("a").getAttribute("aria-expanded")).toBe("false");
    expect(trigger("b").getAttribute("aria-expanded")).toBe("true");

    await settle();
    expect(open()).toEqual(["b"]);
    expect(item("a").hasAttribute("open")).toBe(false);
    expect(item("b").hasAttribute("open")).toBe(true);
  });

  it("moves the lock of the trigger to the item that opened", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    trigger("a").click();
    expect(locked()).toEqual(["a"]);

    item("b").open = true;
    expect(locked()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);

    item("a").setAttribute("open", "");
    expect(locked()).toEqual(["a"]);
    expect(marked()).toEqual(["a"]);
  });

  it("leaves only the last one open after the steps of the report", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    trigger("a").click();
    trigger("b").click();
    item("a").open = true;
    expect(open()).toEqual(["a"]);
    expect(shown()).toEqual(["a"]);
  });

  it("emits the close of the other item once, and nothing for the one that code opened", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    trigger("a").click();
    const seen = record();

    item("b").open = true;
    expect(seen).toEqual(closed("a"));

    item("a").setAttribute("open", "");
    expect(seen.slice(2)).toEqual(closed("b"));

    await settle();
    expect(seen).toHaveLength(4);
  });

  it("emits nothing when the item was open already, or when no other one was", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    const seen = record();
    item("a").open = true;
    item("a").open = true;
    item("a").setAttribute("open", "");
    expect(open()).toEqual(["a"]);
    expect(seen).toEqual([]);
  });

  it("emits nothing, as before, when code closes the open item", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const seen = record();
    item("a").open = false;
    expect(open()).toEqual([]);
    expect(marked()).toEqual([]);
    expect(seen).toEqual([]);
  });

  it("keeps every item that code opens without single-panel", async () => {
    await mount(itemHtml("a") + itemHtml("b"), "");
    const seen = record();
    item("a").open = true;
    item("b").setAttribute("open", "");
    expect(open()).toEqual(["a", "b"]);
    expect(seen).toEqual([]);
  });

  it("does not close the others for an item that is not connected", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const b = item("b");
    b.remove();
    b.open = true;
    expect(open()).toEqual(["a"]);
  });
});

describe("single-panel accordion when the user opens another item", () => {
  const press = (id: string, key: string) =>
    trigger(id).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

  it.each<[string, (id: string) => void]>([
    ["click", (id) => trigger(id).click()],
    ["Enter", (id) => press(id, "Enter")],
    ["Space", (id) => press(id, " ")],
  ])("emits the close of the other item before the open of the new one (%s)", async (_, use) => {
    await mount(itemHtml("a") + itemHtml("b"));
    const seen = record();

    use("a");
    expect(seen).toEqual(opened("a"));

    use("b");
    expect(seen.slice(2)).toEqual([...closed("a"), ...opened("b")]);
    expect(open()).toEqual(["b"]);
  });

  it("tells the accordion once about each item that opens", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    const seen = record(["hp-item-open"]);
    trigger("a").click();
    trigger("b").click();
    item("a").open = true;
    expect(seen).toEqual([
      `hp-item-open a {"value":"a"}`,
      `hp-item-open b {"value":"b"}`,
      `hp-item-open a {"value":"a"}`,
    ]);
  });

  it("has every panel and trigger in its final state when the first event is emitted", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const states: unknown[] = [];
    for (const type of PUBLIC) {
      group().addEventListener(type, () => states.push([open(), shown(), marked()]));
    }
    trigger("b").click();
    expect(states).toHaveLength(4);
    for (const state of states) expect(state).toEqual([["b"], ["b"], ["b"]]);
  });

  it("emits nothing for a click on the trigger of the open item", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const seen = record([...PUBLIC, "hp-item-open"]);
    trigger("a").click();
    expect(seen).toEqual([]);
    expect(open()).toEqual(["a"]);
  });

  it("emits no open for an item that a listener of the close shut again", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    // Like a consumer that does not let this panel close
    item("a").addEventListener("hp-close", () => (item("a").open = true));
    const seen = record();
    trigger("b").click();
    expect(open()).toEqual(["a"]);
    expect(locked()).toEqual(["a"]);
    // The listener runs while the hp-close of the first item is on its way up.
    const [change, close] = closed("a");
    expect(seen).toEqual([change, ...closed("b"), close]);
  });
});

describe("single-panel accordion with more than one open item", () => {
  it("keeps the last one of the markup", async () => {
    await mount(
      itemHtml("a", "open") + itemHtml("b", "open") + itemHtml("c", "open") + itemHtml("d"),
    );
    expect(open()).toEqual(["c"]);
    expect(shown()).toEqual(["c"]);
    expect(locked()).toEqual(["c"]);
    expect(marked()).toEqual(["c"]);
    expect(Array.from(document.querySelectorAll("hp-accordion-item[open]"), (el) => el.id)).toEqual(
      ["c"],
    );
  });

  it("emits the close of the ones that it shuts in the markup", async () => {
    const seen = record();
    await mount(itemHtml("a", "open") + itemHtml("b", "open"));
    expect(seen).toEqual(closed("a"));
  });

  it("keeps the last one of a tree that is built before it is connected", async () => {
    const root = document.createElement("hp-accordion") as HeadlessAccordion;
    root.singlePanel = true;
    for (const id of ["a", "b", "c"]) {
      const part = document.createElement("hp-accordion-item") as HeadlessAccordionItem;
      part.id = id;
      part.open = id !== "c";
      const button = document.createElement("hp-accordion-trigger");
      button.id = `${id}-trigger`;
      part.append(button, document.createElement("hp-accordion-content"));
      root.append(part);
    }
    document.body.append(root);
    expect(open()).toEqual(["b"]);
    expect(locked()).toEqual(["b"]);
    await settle();
    expect(open()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
  });

  it.each(["beforeend", "afterbegin"] as const)(
    "closes the open item when another one arrives open (%s)",
    async (where) => {
      await mount(itemHtml("a", "open") + itemHtml("b"));
      const seen = record();
      group().insertAdjacentHTML(where, itemHtml("new", "open"));
      expect(open()).toEqual(["new"]);
      expect(shown()).toEqual(["new"]);
      expect(locked()).toEqual(["new"]);
      expect(marked()).toEqual(["new"]);
      expect(seen).toEqual(closed("a"));
    },
  );

  it("keeps the last one when both opened while the accordion was detached", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    const root = group();
    const b = item("b");
    root.remove();
    b.open = true;
    document.body.append(root);
    expect(open()).toEqual(["b"]);
    expect(locked()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
  });

  it("closes the open item when an open one moves in from another accordion", async () => {
    document.body.innerHTML =
      accordionHtml(itemHtml("a", "open") + itemHtml("b")) +
      accordionHtml(itemHtml("x", "open") + itemHtml("y", "open"), "", "multi");
    await settle();
    expect(open()).toEqual(["a", "x", "y"]);
    const seen = record();
    group().prepend(item("x"));
    expect(open()).toEqual(["x", "y"]);
    expect(locked()).toEqual(["x"]);
    expect(seen).toEqual(closed("a"));
  });

  it.each<[string, () => void]>([
    ["property", () => void (group().singlePanel = true)],
    ["attribute", () => group().setAttribute("single-panel", "")],
  ])("keeps the last one when single-panel is switched on (%s)", async (_, switchOn) => {
    await mount(
      itemHtml("a", "open") + itemHtml("b") + itemHtml("c", "open") + itemHtml("d", "open"),
      "",
    );
    expect(open()).toEqual(["a", "c", "d"]);
    const seen = record();
    const states: unknown[] = [];
    group().addEventListener("hp-close", () => states.push([open(), shown(), marked()]));

    switchOn();
    expect(open()).toEqual(["d"]);
    expect(shown()).toEqual(["d"]);
    expect(locked()).toEqual(["d"]);
    expect(marked()).toEqual(["d"]);
    expect(seen).toEqual([...closed("a"), ...closed("c")]);
    expect(states).toEqual([
      [["d"], ["d"], ["d"]],
      [["d"], ["d"], ["d"]],
    ]);

    await settle();
    expect(open()).toEqual(["d"]);
    expect(seen).toHaveLength(4);
  });

  it("emits nothing when single-panel is switched on with one open item, or switched off", async () => {
    await mount(itemHtml("a") + itemHtml("b", "open"), "");
    const seen = record();
    group().singlePanel = true;
    expect(open()).toEqual(["b"]);
    group().singlePanel = false;
    item("a").open = true;
    expect(open()).toEqual(["a", "b"]);
    expect(seen).toEqual([]);
  });
});

describe("single-panel in nested accordions", () => {
  const nested = (attrs: string) =>
    accordionHtml(itemHtml("x", "open") + itemHtml("y"), attrs, "inner");

  it("leaves the items of the outer accordion when code opens an inner one", async () => {
    await mount(itemHtml("a", "open", nested("single-panel")) + itemHtml("b"));
    expect(open()).toEqual(["a", "x"]);
    const seen = record();
    const outer: string[] = [];
    group().addEventListener("hp-close", (event) => outer.push((event.target as Element).id));

    item("y").open = true;
    expect(open()).toEqual(["a", "y"]);
    expect(locked()).toEqual(["a", "y"]);
    expect(marked()).toEqual(["a", "y"]);
    expect(seen).toEqual(closed("x"));
    // The event of the inner item passes through the outer accordion, which does nothing.
    expect(outer).toEqual(["x"]);
  });

  it("leaves the items of the inner accordion when code opens an outer one", async () => {
    await mount(itemHtml("a", "open", nested("single-panel")) + itemHtml("b"));
    const seen = record();
    item("b").open = true;
    expect(open()).toEqual(["x", "b"]);
    expect(locked()).toEqual(["x", "b"]);
    expect(seen).toEqual(closed("a"));
  });

  it("does not take the single panel of the accordion around a regular one", async () => {
    await mount(itemHtml("a", "open", nested("")) + itemHtml("b"));
    const seen = record();
    item("y").open = true;
    expect(open()).toEqual(["a", "x", "y"]);
    expect(seen).toEqual([]);
  });

  it("does not give its single panel to a regular accordion around it", async () => {
    await mount(itemHtml("a", "open", nested("single-panel")) + itemHtml("b", "open"), "");
    expect(open()).toEqual(["a", "x", "b"]);
    item("y").open = true;
    expect(open()).toEqual(["a", "y", "b"]);
  });

  it("keeps one open item in each accordion of the markup", async () => {
    await mount(
      itemHtml("a", "open") +
        itemHtml(
          "b",
          "open",
          accordionHtml(itemHtml("x", "open") + itemHtml("y", "open"), "single-panel", "inner"),
        ),
    );
    expect(open()).toEqual(["b", "y"]);
    expect(locked()).toEqual(["b", "y"]);
  });

  it("closes only its own items when single-panel is switched on", async () => {
    const inner = accordionHtml(itemHtml("x", "open") + itemHtml("y", "open"), "", "inner");
    await mount(itemHtml("a", "open", inner) + itemHtml("b", "open"), "");
    const seen = record();

    group().singlePanel = true;
    expect(open()).toEqual(["x", "y", "b"]);
    expect(seen).toEqual(closed("a"));

    group("inner").singlePanel = true;
    expect(open()).toEqual(["y", "b"]);
    expect(seen.slice(2)).toEqual(closed("x"));
    expect(locked()).toEqual(["y", "b"]);
  });
});

describe("single-panel accordion with disabled items", () => {
  const ariaDisabled = (id: string) => trigger(id).getAttribute("aria-disabled");

  it.each<[string, () => void]>([
    ["click", () => trigger("b").click()],
    ["code", () => void (item("b").open = true)],
  ])("closes an open item that is disabled when another one opens (%s)", async (_, openB) => {
    await mount(itemHtml("a", "open disabled") + itemHtml("b"));
    expect(open()).toEqual(["a"]);
    expect(locked()).toEqual([]);
    const seen = record(["hp-close"]);

    openB();
    expect(open()).toEqual(["b"]);
    expect(shown()).toEqual(["b"]);
    expect(seen).toEqual([`hp-close a {"value":"a"}`]);
    // Disabled, which is not the lock of an open panel
    expect(ariaDisabled("a")).toBe("true");
    expect(trigger("a").hasAttribute("data-hp-locked")).toBe(false);
    expect(locked()).toEqual(["b"]);
  });

  it("gives the single panel to a disabled item that code opens", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b", "disabled"));
    expect(locked()).toEqual(["a"]);

    item("b").open = true;
    expect(open()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
    expect(locked()).toEqual([]);
    expect(trigger("b").hasAttribute("tabindex")).toBe(false);

    item("b").disabled = false;
    expect(locked()).toEqual(["b"]);
    expect(trigger("b").getAttribute("tabindex")).toBe("0");
  });

  it("keeps a single panel while the accordion is disabled", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"), "single-panel disabled");
    item("b").open = true;
    expect(open()).toEqual(["b"]);
    expect(ariaDisabled("a")).toBe("true");
    expect(locked()).toEqual([]);

    group().disabled = false;
    expect(locked()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
  });
});
