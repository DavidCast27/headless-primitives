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

  it("emits nothing, also for the item that it closes", async () => {
    await mount(itemHtml("a") + itemHtml("b"));
    trigger("a").click();
    const seen = record();

    item("b").open = true;
    item("a").setAttribute("open", "");
    item("b").toggleAttribute("open", true);
    expect(open()).toEqual(["b"]);

    await settle();
    expect(seen).toEqual([]);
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
    const seen = record();
    trigger("a").click();
    expect(seen).toEqual([]);
    expect(open()).toEqual(["a"]);
  });

  it("emits the events of an item that a listener did not touch", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b") + itemHtml("c"));
    group().addEventListener("hp-change", () => (item("c").open = false));
    const seen = record();
    trigger("b").click();
    expect(open()).toEqual(["b"]);
    expect(seen).toEqual([...closed("a"), ...opened("b")]);
  });

  it("emits no open for the item when a listener of the close shut it again", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    group().addEventListener("hp-close", () => (item("b").open = false));
    const seen = record();
    trigger("b").click();
    expect(open()).toEqual([]);
    expect(marked()).toEqual([]);
    expect(seen).toEqual(closed("a"));
  });

  it("emits no hp-open for the item when a listener of its hp-change shut it again", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    item("b").addEventListener("hp-change", () => (item("b").open = false));
    const seen = record();
    trigger("b").click();
    expect(open()).toEqual([]);
    expect(seen).toEqual([...closed("a"), opened("b")[0]]);
  });

  it.each<[string, () => HTMLElement]>([
    ["item", () => item("a")],
    ["accordion", () => group()],
  ])(
    "leaves the last word to a listener on the %s that opens the closed item again",
    async (_, target) => {
      await mount(itemHtml("a", "open") + itemHtml("b") + itemHtml("c"));
      let calls = 0;
      // Like a consumer that does not let a panel close
      target().addEventListener("hp-close", (event) => {
        calls++;
        (event.target as HeadlessAccordionItem).open = true;
      });
      const seen = record();

      trigger("b").click();
      expect(open()).toEqual(["a"]);
      expect(shown()).toEqual(["a"]);
      expect(marked()).toEqual(["a"]);
      // Nothing for the item of the click: code shut it, and it was never announced as open.
      expect(seen).toEqual(closed("a"));

      trigger("c").click();
      expect(open()).toEqual(["a"]);
      expect(marked()).toEqual(["a"]);
      expect(seen.slice(2)).toEqual(closed("a"));
      expect(calls).toBe(2);
    },
  );
});

describe("single-panel accordion when a listener answers an event with a click", () => {
  it("announces each change once", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    let calls = 0;
    // Opens again the item that closed, twice: the second time it is the item of the click.
    group().addEventListener("hp-close", (event) => {
      if (++calls <= 2) trigger((event.target as Element).id).click();
    });
    const seen = record();

    trigger("b").click();
    expect(open()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
    expect(calls).toBe(3);
    // The item of the click opened twice. The first time was undone before it was announced.
    expect([...seen].sort()).toEqual(
      [...closed("a"), ...closed("a"), ...closed("b"), ...opened("b")].sort(),
    );
    expect(seen.at(-1)).toBe(closed("a")[1]);
  });
});

type Detail = { open: boolean; value: string };
type NextState = (detail: Detail, state: string | null) => string | null;

// What a consumer may do with an hp-change to keep the value of the open item.
const handlers: Record<string, NextState> = {
  "the value of an item that opened": (detail, state) => (detail.open ? detail.value : state),
  "open ? value : null": (detail) => (detail.open ? detail.value : null),
  "the value of every hp-change": (detail) => detail.value,
};

/**
 * A consumer that keeps the value of the open item and writes `open` to every item from it,
 * in document order: at once, or in a microtask as a framework that batches its renders.
 * With `lazy`, only when the value changed.
 */
function controlled(initial: string | null, next: NextState, batched: boolean, lazy = false) {
  let state = initial;
  let queued = false;
  const render = () => {
    for (const el of group().querySelectorAll<HeadlessAccordionItem>("hp-accordion-item")) {
      el.open = el.value === state;
    }
  };
  const setState = (value: string | null) => {
    if (lazy && value === state) return;
    state = value;
    if (!batched) return render();
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      render();
    });
  };
  group().addEventListener("hp-change", (event) => {
    setState(next((event as CustomEvent<Detail>).detail, state));
  });
  return { setState, state: () => state };
}

describe("single-panel accordion that a consumer controls from its own state", () => {
  const three = itemHtml("a") + itemHtml("b") + itemHtml("c", "open");
  const names = Object.keys(handlers);
  const renders: [string, boolean][] = [
    ["batched", true],
    ["synchronous", false],
  ];
  const cases = renders.flatMap(([how, batched]) => names.map((name) => [how, name, batched]));

  it.each(cases)(
    "follows a state that the consumer sets (%s render, handler: %s)",
    async (_, name, batched) => {
      await mount(three);
      const app = controlled("c", handlers[name as string], batched as boolean);
      const seen = record();

      app.setState("a");
      await settle();
      expect(app.state()).toBe("a");
      expect(open()).toEqual(["a"]);
      expect(marked()).toEqual(["a"]);
      expect(seen).toEqual([]);

      app.setState("b");
      await settle();
      expect(app.state()).toBe("b");
      expect(open()).toEqual(["b"]);
      expect(seen).toEqual([]);
    },
  );

  it.each(names)("follows the user with a batched render (handler: %s)", async (name) => {
    await mount(three);
    const app = controlled("c", handlers[name], true);
    const seen = record();
    trigger("a").click();
    await settle();
    expect(app.state()).toBe("a");
    expect(open()).toEqual(["a"]);
    expect(marked()).toEqual(["a"]);
    expect(seen).toEqual([...closed("c"), ...opened("a")]);
  });

  describe("with a synchronous render", () => {
    const opening = "the value of an item that opened";

    it("follows the user when the handler takes the value of an item that opened", async () => {
      await mount(three);
      const app = controlled("c", handlers[opening], false, true);
      const seen = record();
      trigger("a").click();
      expect(app.state()).toBe("a");
      expect(open()).toEqual(["a"]);
      expect(marked()).toEqual(["a"]);
      expect(seen).toEqual([...closed("c"), ...opened("a")]);
    });

    // The close comes first, while the state still has the old value: a render at that
    // point opens the old item again, which shuts the item of the click.
    it("stays on the old item when that handler renders although its state did not change", async () => {
      await mount(three);
      const app = controlled("c", handlers[opening], false);
      const seen = record();
      trigger("a").click();
      expect(app.state()).toBe("c");
      expect(open()).toEqual(["c"]);
      expect(marked()).toEqual(["c"]);
      expect(seen).toEqual([closed("c")[0]]);
    });

    // The close comes first, so this handler empties the state and its render shuts the item
    // of the click before it is announced. Everything ends closed, as the state says.
    it("ends with every item closed when the handler is open ? value : null", async () => {
      await mount(three);
      const app = controlled("c", handlers["open ? value : null"], false);
      const seen = record();
      trigger("a").click();
      expect(app.state()).toBe(null);
      expect(open()).toEqual([]);
      expect(marked()).toEqual([]);
      expect(seen).toEqual(closed("c"));
    });

    // This handler takes the close of the old item for its open, and its render opens it again.
    it("stays on the old item when the handler takes the value of every hp-change", async () => {
      await mount(three);
      const app = controlled("c", handlers["the value of every hp-change"], false);
      const seen = record();
      trigger("a").click();
      expect(app.state()).toBe("c");
      expect(open()).toEqual(["c"]);
      expect(marked()).toEqual(["c"]);
      expect(seen).toEqual([closed("c")[0]]);
    });
  });
});

describe("open attribute of the items of a single-panel accordion", () => {
  it("follows the property when a listener of hp-close writes open", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    item("a").addEventListener("hp-close", () => (item("b").open = false));
    item("b").setAttribute("open", "");
    await settle();
    expect(open()).toEqual(["b"]);
    expect(item("a").hasAttribute("open")).toBe(false);
    expect(item("b").hasAttribute("open")).toBe(true);
  });

  // Only the event for the accordion is emitted while the attribute is read: nothing else
  // lets a listener write the property at that point.
  it("is removed when the item closes again while its attribute is read", async () => {
    await mount(itemHtml("a", "open") + itemHtml("b"));
    item("b").addEventListener("hp-item-open", () => (item("b").open = false));
    item("b").setAttribute("open", "");
    expect(item("b").open).toBe(false);
    await settle();
    expect(item("b").open).toBe(false);
    expect(item("b").hasAttribute("open")).toBe(false);
    expect(shown()).toEqual([]);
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

  it("emits nothing for the ones that it shuts in the markup", async () => {
    const seen = record();
    await mount(itemHtml("a", "open") + itemHtml("b", "open"));
    expect(open()).toEqual(["b"]);
    expect(seen).toEqual([]);
  });

  // Inside one element, so that every item is in the accordion before the first one
  // connects, as when a browser connects a tree.
  it("keeps the last one of the items that are built apart and arrive together", async () => {
    await mount(itemHtml("z"));
    const wrapper = document.createElement("div");
    for (const id of ["a", "b", "c"]) {
      const part = document.createElement("hp-accordion-item") as HeadlessAccordionItem;
      part.id = id;
      part.open = id !== "c";
      const button = document.createElement("hp-accordion-trigger");
      button.id = `${id}-trigger`;
      part.append(button, document.createElement("hp-accordion-content"));
      wrapper.append(part);
    }
    const seen = record();
    group().append(wrapper);
    expect(open()).toEqual(["b"]);
    expect(locked()).toEqual(["b"]);
    await settle();
    expect(open()).toEqual(["b"]);
    expect(marked()).toEqual(["b"]);
    expect(seen).toEqual([]);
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
      expect(seen).toEqual([]);
    },
  );

  it("keeps the last one when both opened while they were detached", async () => {
    await mount(`<div id="wrapper">${itemHtml("a", "open") + itemHtml("b")}</div>`);
    const [wrapper, b] = [get("wrapper"), item("b")];
    wrapper.remove();
    b.open = true;
    group().append(wrapper);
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
    expect(seen).toEqual([]);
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

    switchOn();
    expect(open()).toEqual(["d"]);
    expect(shown()).toEqual(["d"]);
    expect(locked()).toEqual(["d"]);
    expect(marked()).toEqual(["d"]);

    await settle();
    expect(open()).toEqual(["d"]);
    expect(seen).toEqual([]);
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

    item("y").open = true;
    expect(open()).toEqual(["a", "y"]);
    expect(locked()).toEqual(["a", "y"]);
    expect(marked()).toEqual(["a", "y"]);
    expect(seen).toEqual([]);
  });

  it("leaves the items of the outer accordion when the user opens an inner one", async () => {
    await mount(itemHtml("a", "open", nested("single-panel")) + itemHtml("b"));
    const seen = record();
    const outer: string[] = [];
    group().addEventListener("hp-close", (event) => outer.push((event.target as Element).id));

    trigger("y").click();
    expect(open()).toEqual(["a", "y"]);
    expect(locked()).toEqual(["a", "y"]);
    expect(seen).toEqual([...closed("x"), ...opened("y")]);
    // The event of the inner item passes through the outer accordion, which does nothing.
    expect(outer).toEqual(["x"]);
  });

  it("leaves the items of the inner accordion when an outer one opens", async () => {
    await mount(itemHtml("a", "open", nested("single-panel")) + itemHtml("b"));
    const seen = record();
    item("b").open = true;
    expect(open()).toEqual(["x", "b"]);
    expect(locked()).toEqual(["x", "b"]);
    expect(seen).toEqual([]);

    // The trigger of an item that is closed, and whose content is hidden with it
    trigger("a").click();
    expect(open()).toEqual(["a", "x"]);
    expect(seen).toEqual([...closed("b"), ...opened("a")]);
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

    group("inner").singlePanel = true;
    expect(open()).toEqual(["y", "b"]);
    expect(locked()).toEqual(["y", "b"]);
    expect(seen).toEqual([]);
  });
});

describe("single-panel accordion with disabled items", () => {
  const ariaDisabled = (id: string) => trigger(id).getAttribute("aria-disabled");

  it.each<[string, () => void, string[]]>([
    ["click", () => trigger("b").click(), [`hp-close a {"value":"a"}`]],
    ["code", () => void (item("b").open = true), []],
  ])(
    "closes an open item that is disabled when another one opens (%s)",
    async (_, openB, events) => {
      await mount(itemHtml("a", "open disabled") + itemHtml("b"));
      expect(open()).toEqual(["a"]);
      expect(locked()).toEqual([]);
      const seen = record(["hp-close"]);

      openB();
      expect(open()).toEqual(["b"]);
      expect(shown()).toEqual(["b"]);
      expect(seen).toEqual(events);
      // Disabled, which is not the lock of an open panel
      expect(ariaDisabled("a")).toBe("true");
      expect(trigger("a").hasAttribute("data-hp-locked")).toBe(false);
      expect(locked()).toEqual(["b"]);
    },
  );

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
