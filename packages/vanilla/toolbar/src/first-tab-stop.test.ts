import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import "../../accordion/src/index.js";
import "../../button/src/index.js";
import "../../checkbox/src/index.js";
import "../../collapsible/src/index.js";
import "../../dialog/src/index.js";
import "../../dropdown-menu/src/index.js";
import "../../popover/src/index.js";
import "../../select/src/index.js";
import "../../switch/src/index.js";
import "../../toggle/src/index.js";
import "../../toggle-group/src/index.js";
import "../../tooltip/src/index.js";
import type { HeadlessToolbar } from "./toolbar.js";

// happy-dom only keeps a WeakRef to the listener of a MutationObserver, so any
// garbage collection silently stops it. Hold it for the duration of the test.
class StrongRef<T> {
  constructor(private _value: T) {}
  deref() {
    return this._value;
  }
}

let container: HTMLDivElement;
let styles: HTMLStyleElement;

// base.css hides the content of a popup that is not open
const CLOSED = ["dialog", "popover", "dropdown-menu", "select"]
  .map((name) => `hp-${name}-content:not([data-state='open'])`)
  .join(", ");

// What gives `display: none` in these tests. happy-dom has no style for `hidden`.
const HIDDEN = `[hidden], [style*="display: none"], .off`;

beforeEach(() => {
  vi.stubGlobal("WeakRef", StrongRef);
  // Not implemented by happy-dom
  Object.assign(HTMLElement.prototype, {
    checkVisibility(this: HTMLElement) {
      return this.isConnected && !this.closest(`${HIDDEN}, ${CLOSED}`);
    },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  styles = document.createElement("style");
  styles.textContent = `${HIDDEN} { display: none }`;
  document.head.appendChild(styles);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, "checkVisibility");
  container.remove();
  styles.remove();
});

// Longer than a frame, so observers and requestAnimationFrame have run
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const button = (id: string) => `<button id="${id}">${id}</button>`;

/** The elements of the toolbar with tabindex="0", without the content of its closed popups. */
const stops = () =>
  Array.from(container.querySelectorAll<HTMLElement>("hp-toolbar [tabindex='0']"))
    .filter((el) => el.checkVisibility())
    .map((el) => el.id);

// Each one writes tabindex="0" on itself, or on its trigger, when it connects.
const COMPONENTS: Record<string, string> = {
  "hp-dropdown-menu": `<hp-dropdown-menu>
    <hp-dropdown-menu-trigger id="t">More</hp-dropdown-menu-trigger>
    <hp-dropdown-menu-content>
      <hp-dropdown-menu-item value="a">A</hp-dropdown-menu-item>
    </hp-dropdown-menu-content>
  </hp-dropdown-menu>`,
  "hp-select": `<hp-select>
    <hp-select-trigger id="t"><hp-select-value></hp-select-value></hp-select-trigger>
    <hp-select-content><hp-select-item value="a">A</hp-select-item></hp-select-content>
  </hp-select>`,
  "hp-dialog": `<hp-dialog>
    <hp-dialog-trigger id="t">Open</hp-dialog-trigger>
    <hp-dialog-content><hp-dialog-close>Close</hp-dialog-close></hp-dialog-content>
  </hp-dialog>`,
  "hp-collapsible": `<hp-collapsible>
    <hp-collapsible-trigger id="t">Toggle</hp-collapsible-trigger>
    <hp-collapsible-content>Content</hp-collapsible-content>
  </hp-collapsible>`,
  "hp-accordion": `<hp-accordion>
    <hp-accordion-item value="a">
      <hp-accordion-trigger id="t">A</hp-accordion-trigger>
      <hp-accordion-content>Content</hp-accordion-content>
    </hp-accordion-item>
  </hp-accordion>`,
  "hp-popover": `<hp-popover>
    <hp-popover-trigger id="t" role="button">Open</hp-popover-trigger>
    <hp-popover-content>Content</hp-popover-content>
  </hp-popover>`,
  "hp-button": `<hp-button id="t">Button</hp-button>`,
  "hp-switch": `<hp-switch id="t">Switch</hp-switch>`,
  "hp-checkbox": `<hp-checkbox id="t">Checkbox</hp-checkbox>`,
};
const NAMES = Object.keys(COMPONENTS);

type Position = "first" | "middle" | "last";
const POSITIONS: Position[] = ["first", "middle", "last"];

/** Inserts `html` in a toolbar that has the buttons b1 and b2. */
function insert(toolbar: HTMLElement, html: string, position: Position) {
  if (position === "first") toolbar.insertAdjacentHTML("afterbegin", html);
  else if (position === "last") toolbar.insertAdjacentHTML("beforeend", html);
  else get("b1").insertAdjacentHTML("afterend", html);
}

const layout = (html: string, position: Position) =>
  ({
    first: html + button("b1") + button("b2"),
    middle: button("b1") + html + button("b2"),
    last: button("b1") + button("b2") + html,
  })[position];

// When the component writes its tabindex, as seen by the toolbar
const TIMINGS = {
  // An application that renders the toolbar and its items at once
  "with the toolbar": (html: string, position: Position) => {
    const toolbar = document.createElement("hp-toolbar");
    toolbar.innerHTML = layout(html, position);
    container.append(toolbar);
  },
  // The parser, with every element defined
  "right after the toolbar connects": (html: string, position: Position) => {
    container.innerHTML = `<hp-toolbar>${layout(html, position)}</hp-toolbar>`;
  },
  // The component is defined, or rendered, after the toolbar gave the tab stop to a button
  "after the toolbar chose a button": (html: string, position: Position) => {
    container.innerHTML = `<hp-toolbar>${button("b1") + button("b2")}</hp-toolbar>`;
    insert(container.querySelector("hp-toolbar")!, html, position);
  },
  "a frame later": async (html: string, position: Position) => {
    container.innerHTML = `<hp-toolbar>${button("b1") + button("b2")}</hp-toolbar>`;
    await settle();
    insert(container.querySelector("hp-toolbar")!, html, position);
  },
};
type Timing = keyof typeof TIMINGS;
const TIMING_NAMES = Object.keys(TIMINGS) as Timing[];

async function mount(html: string, position: Position, timing: Timing) {
  await TIMINGS[timing](html, position);
  await settle();
  return container.querySelector("hp-toolbar") as HeadlessToolbar;
}

const cases = NAMES.flatMap((name) =>
  POSITIONS.flatMap((position) => TIMING_NAMES.map((timing) => [name, position, timing] as const)),
);

describe("hp-toolbar first tab stop — a component that makes itself focusable", () => {
  it.each(cases)(
    "is the first item with %s as the %s item, written %s",
    async (name, position, timing) => {
      await mount(COMPONENTS[name], position, timing);
      expect(stops()).toEqual([position === "first" ? "t" : "b1"]);
    },
  );

  it.each(TIMING_NAMES)("is the first item with all of them, written %s", async (timing) => {
    const all = NAMES.map((name, i) => COMPONENTS[name].replace(`id="t"`, `id="t${i}"`)).join("");
    await mount(all, "last", timing);
    expect(stops()).toEqual(["b1"]);
  });

  it("is the first item in a vertical toolbar", async () => {
    container.innerHTML = `<hp-toolbar orientation="vertical">
      ${layout(COMPONENTS["hp-dropdown-menu"], "last")}
    </hp-toolbar>`;
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it("is the first enabled item when the first one is a disabled trigger", async () => {
    const disabled = COMPONENTS["hp-dialog"].replace(`id="t"`, `id="off" disabled`);
    await mount(
      disabled + button("b0") + COMPONENTS["hp-dropdown-menu"],
      "first",
      "with the toolbar",
    );
    expect(stops()).toEqual(["b0"]);
  });

  it("stays on the item that the user left it on", async () => {
    await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    get("t").focus();
    get("t").blur();
    insert(
      container.querySelector("hp-toolbar")!,
      COMPONENTS["hp-button"].replace(`id="t"`, `id="late"`),
      "first",
    );
    await settle();
    expect(stops()).toEqual(["t"]);
  });

  it("moves to a component that arrives before the first item, until the toolbar is used", async () => {
    const toolbar = await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    insert(toolbar, COMPONENTS["hp-button"].replace(`id="t"`, `id="h1"`), "first");
    await settle();
    expect(stops()).toEqual(["h1"]);

    get("b2").focus();
    insert(toolbar, COMPONENTS["hp-switch"].replace(`id="t"`, `id="h2"`), "first");
    await settle();
    expect(stops()).toEqual(["b2"]);
  });
});

describe("hp-toolbar first tab stop — items that change later", () => {
  it.each(["hp-dialog", "hp-dropdown-menu", "hp-button"])(
    "adds no second tab stop when %s is enabled again",
    async (name) => {
      await mount(COMPONENTS[name], "last", "with the toolbar");
      get("t").setAttribute("disabled", "");
      await settle();
      get("t").removeAttribute("disabled");
      await settle();
      expect(stops()).toEqual(["b1"]);
    },
  );

  it.each([
    ["disabled", () => get("t").setAttribute("disabled", "")],
    ["removed", () => get("t").closest("hp-dialog")!.remove()],
  ])("moves to the next item when the first one, a trigger, is %s", async (_, change) => {
    await mount(COMPONENTS["hp-dialog"], "first", "with the toolbar");
    expect(stops()).toEqual(["t"]);
    change();
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it.each(["hp-dialog", "hp-button"])(
    "stays on the next item when %s, the first item, is enabled again",
    async (name) => {
      await mount(COMPONENTS[name], "first", "with the toolbar");
      get("t").setAttribute("disabled", "");
      await settle();
      get("t").removeAttribute("disabled");
      await settle();
      expect(stops()).toEqual(["b1"]);
    },
  );

  it("stays on the button that the user reached when a trigger before it is enabled", async () => {
    await mount(COMPONENTS["hp-dialog"], "first", "with the toolbar");
    get("t").setAttribute("disabled", "");
    get("b2").focus();
    get("t").removeAttribute("disabled");
    await settle();
    expect(stops()).toEqual(["b2"]);
  });

  it("leaves the tab stop where it put it when the item that the user left is enabled again", async () => {
    await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    get("t").focus();
    get("t").setAttribute("disabled", "");
    await settle();
    expect(stops()).toEqual(["b1"]);
    get("t").removeAttribute("disabled");
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it("gives the default back to a component that leaves the toolbar", async () => {
    await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    expect(get("t").getAttribute("tabindex")).toBe("-1");
    container.append(get("t").closest("hp-dialog")!);
    await settle();
    expect(get("t").getAttribute("tabindex")).toBe("0");
  });
});

describe("hp-toolbar first tab stop — a toolbar that is removed", () => {
  it.each(["hp-dialog", "hp-dropdown-menu", "hp-button"])(
    "gives the default back to %s, which is used again elsewhere",
    async (name) => {
      const toolbar = await mount(COMPONENTS[name], "last", "with the toolbar");
      expect(get("t").getAttribute("tabindex")).toBe("-1");
      toolbar.remove();
      container.append(toolbar.lastElementChild!);
      await settle();
      expect(get("t").getAttribute("tabindex")).toBe("0");
    },
  );

  it("takes the default again when the toolbar is connected again", async () => {
    const toolbar = await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    toolbar.remove();
    container.append(toolbar);
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it("keeps the tab stop of the user when the toolbar is connected again", async () => {
    const toolbar = await mount(COMPONENTS["hp-dialog"], "middle", "with the toolbar");
    get("b2").focus();
    toolbar.remove();
    container.append(toolbar);
    await settle();
    expect(stops()).toEqual(["b2"]);
  });

  it("does not give a tab stop to a toggle of a group", async () => {
    const group = `<hp-toggle-group value="g2">
      <hp-toggle id="g1" value="g1">1</hp-toggle>
      <hp-toggle id="g2" value="g2">2</hp-toggle>
    </hp-toggle-group>`;
    const toolbar = await mount(group, "last", "with the toolbar");
    get("b1").focus();
    const before = ["g1", "g2"].map((id) => get(id).getAttribute("tabindex"));
    toolbar.remove();
    expect(
      ["g1", "g2"].map((id) => toolbar.querySelector(`#${id}`)!.getAttribute("tabindex")),
    ).toEqual(before);
  });
});

// A toolbar that is in the document when it is defined: its items are there, and one of
// them can have focus. Each test defines the toolbar again, under another name.
describe("hp-toolbar first tab stop — a toolbar that is defined late", () => {
  let count = 0;

  function mountUndefined(html: string) {
    const tag = `hp-toolbar-late-${++count}`;
    container.innerHTML = `<${tag}>${html}</${tag}>`;
    return () => {
      expect(container.firstElementChild!.hasAttribute("role")).toBe(false);
      customElements.define(tag, class extends (customElements.get("hp-toolbar")!) {});
      expect(container.firstElementChild!.getAttribute("role")).toBe("toolbar");
    };
  }
  const lateStops = () => [...container.querySelectorAll("[tabindex='0']")].map((el) => el.id);

  it.each([
    ["a component", "t"],
    ["a button", "b2"],
  ])("leaves the tab stop on %s that has focus", async (_, id) => {
    const define = mountUndefined(layout(COMPONENTS["hp-button"], "last"));
    get(id).focus();
    define();
    expect(get(id).getAttribute("tabindex")).toBe("0");
    await settle();
    expect(lateStops()).toEqual([id]);
    expect(document.activeElement).toBe(get(id));
  });

  it("gives it to the first item when focus is elsewhere", async () => {
    const define = mountUndefined(layout(COMPONENTS["hp-button"], "last"));
    define();
    await settle();
    expect(lateStops()).toEqual(["b1"]);
  });
});

describe("hp-toolbar first tab stop — a component that leaves and comes back", () => {
  const MOVED: Record<string, string> = {
    "hp-toggle": `<hp-toggle id="t">Toggle</hp-toggle>`,
    "hp-popover": COMPONENTS["hp-popover"],
    "hp-dialog": COMPONENTS["hp-dialog"],
    "hp-button": COMPONENTS["hp-button"],
  };

  it.each(Object.keys(MOVED))("does not take the tab stop: %s", async (name) => {
    const toolbar = await mount(MOVED[name], "last", "with the toolbar");
    const moved = get("t").closest(name)!;
    container.append(moved);
    await settle();
    toolbar.append(moved);
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  // The toolbar takes hp-toggle by its tag and a trigger by the role in its markup, so it
  // can write their tabindex before the component connects: when the toolbar is defined
  // first, or a framework appends the whole tree. happy-dom connects the items first, so
  // this plays the part of the component.
  it("does not take it when the toolbar wrote its tabindex before the component did", async () => {
    const toolbar = await mount(`<div id="t" role="button">Late</div>`, "last", "with the toolbar");
    const late = get("t");
    expect(late.getAttribute("tabindex")).toBe("-1");
    late.setAttribute("data-hp-component", "late");
    expect(late.getAttributeNames()).toEqual(["id", "role", "tabindex", "data-hp-component"]);

    container.append(late);
    await settle();
    expect(late.getAttribute("tabindex")).toBe("0");
    toolbar.append(late);
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it("keeps the tab stop that the author gave it before it first entered", async () => {
    const toolbar = await mount(
      `<hp-toggle id="t" tabindex="0">Toggle</hp-toggle>`,
      "last",
      "right after the toolbar connects",
    );
    expect(stops()).toEqual(["t"]);
    container.append(get("t"));
    await settle();
    toolbar.append(get("t"));
    await settle();
    expect(stops()).toEqual(["t"]);
  });
});

describe("hp-toolbar first tab stop — what still counts as a choice", () => {
  it.each(TIMING_NAMES)("is a native button with tabindex=0, written %s", async (timing) => {
    await mount(`<button id="t" tabindex="0">Chosen</button>`, "last", timing);
    expect(stops()).toEqual(["t"]);
  });

  it.each(
    ["hp-dialog", "hp-dropdown-menu", "hp-select", "hp-button"].flatMap((name) =>
      TIMING_NAMES.map((timing) => [name, timing] as const),
    ),
  )("is the trigger of %s with tabindex=0 in the markup, written %s", async (name, timing) => {
    const chosen = COMPONENTS[name].replace(`id="t"`, `id="t" tabindex="0"`);
    await mount(
      chosen + COMPONENTS["hp-collapsible"].replace(`id="t"`, `id="other"`),
      "last",
      timing,
    );
    expect(stops()).toEqual(["t"]);
  });

  it("is an element that the application creates with tabindex=0", async () => {
    const toolbar = document.createElement("hp-toolbar");
    toolbar.innerHTML = button("b1");
    const trigger = document.createElement("hp-collapsible-trigger");
    trigger.id = "t";
    trigger.setAttribute("tabindex", "0");
    toolbar.append(trigger);
    container.append(toolbar);
    await settle();
    expect(stops()).toEqual(["t"]);
  });

  it("is the pressed toggle when its group comes first", async () => {
    container.innerHTML = `<hp-toolbar>
      <hp-toggle-group value="g2">
        <hp-toggle id="g1" value="g1">1</hp-toggle>
        <hp-toggle id="g2" value="g2">2</hp-toggle>
      </hp-toggle-group>
      ${COMPONENTS["hp-dropdown-menu"]}
    </hp-toolbar>`;
    await settle();
    expect(stops()).toEqual(["g2"]);
  });

  it("is the item that the application gives tabindex=0 later", async () => {
    await mount(COMPONENTS["hp-dialog"], "last", "with the toolbar");
    get("b1").setAttribute("tabindex", "-1");
    get("b2").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b2"]);
  });
});

// A page that runs the tab stop itself takes the "0" from the item that has it and gives
// it to another one. On a component, that "0" looks like the default of the component.
describe("hp-toolbar first tab stop — a page that moves it to a component", () => {
  const move = (from: string, to: string) => {
    get(to).setAttribute("tabindex", "0");
    get(from).setAttribute("tabindex", "-1");
  };

  it.each(["hp-button", "hp-dialog", "hp-dropdown-menu", "hp-switch"])(
    "stays on %s when the page takes it from the first item",
    async (name) => {
      await mount(COMPONENTS[name], "last", "with the toolbar");
      expect(stops()).toEqual(["b1"]);
      move("b1", "t");
      await settle();
      expect(stops()).toEqual(["t"]);
      // And it is not taken back later
      get("b2").setAttribute("title", "any change");
      await settle();
      expect(stops()).toEqual(["t"]);
    },
  );

  it("stays on the component when the page takes it from the item that the user left", async () => {
    await mount(COMPONENTS["hp-button"], "last", "with the toolbar");
    get("b2").focus();
    expect(stops()).toEqual(["b2"]);
    move("b2", "t");
    await settle();
    expect(stops()).toEqual(["t"]);
  });

  it("follows the page from one component to another", async () => {
    const other = COMPONENTS["hp-collapsible"].replace(`id="t"`, `id="other"`);
    await mount(COMPONENTS["hp-button"] + other, "last", "with the toolbar");
    move("b1", "t");
    await settle();
    move("t", "other");
    await settle();
    expect(stops()).toEqual(["other"]);
  });

  it.each([
    ["a button", button("a").replace("<button", `<button tabindex="0"`), "hp-button"],
    ["hp-button", `<hp-button id="a" tabindex="0">a</hp-button>`, "hp-button"],
    ["hp-button", `<hp-button id="a" tabindex="0">a</hp-button>`, "hp-dialog"],
  ])(
    "stays on the component when the page takes it from %s that the author chose",
    async (_, chosen, name) => {
      await mount(chosen + COMPONENTS[name], "last", "with the toolbar");
      expect(stops()).toEqual(["a"]);
      move("a", "t");
      await settle();
      expect(stops()).toEqual(["t"]);
    },
  );

  it("is checked when Tab is pressed, before the next frame", async () => {
    await mount(COMPONENTS["hp-button"], "last", "with the toolbar");
    move("b1", "t");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(stops()).toEqual(["t"]);
  });

  it("stays on the first item when the page does not take it from there", async () => {
    await mount(COMPONENTS["hp-button"], "last", "with the toolbar");
    get("t").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it("goes back to the first item when only a component that arrives has tabindex=0", async () => {
    const toolbar = await mount("", "last", "with the toolbar");
    get("b1").setAttribute("tabindex", "-1");
    toolbar.insertAdjacentHTML("beforeend", COMPONENTS["hp-button"]);
    await settle();
    expect(stops()).toEqual(["b1"]);
  });
});

// An application that disables its toolbar during a request and enables it again. Enabled
// again inside a toolbar, a trigger comes back with tabindex="-1" and hp-button with "0".
describe("hp-toolbar first tab stop — items that are disabled and enabled again", () => {
  const hpButton = (id: string) => `<hp-button id="${id}">${id}</hp-button>`;
  const FIRST: Record<string, string> = {
    ...COMPONENTS,
    "hp-toggle": `<hp-toggle id="t">Toggle</hp-toggle>`,
    button: button("t"),
  };
  const setDisabled = (ids: string[], value: boolean) =>
    ids.forEach((id) => get(id).toggleAttribute("disabled", value));
  const WAYS = {
    "and later enabled": async (ids: string[]) => {
      setDisabled(ids, true);
      await settle();
      setDisabled(ids, false);
    },
    "and enabled in the same task": (ids: string[]) => {
      setDisabled(ids, true);
      setDisabled(ids, false);
    },
    "and later enabled, with the property": async (ids: string[]) => {
      const set = (value: boolean) =>
        ids.forEach((id) => ((get(id) as HTMLButtonElement).disabled = value));
      set(true);
      await settle();
      set(false);
    },
  };
  type Way = keyof typeof WAYS;
  const WAY_NAMES = Object.keys(WAYS) as Way[];
  const toolbarOf = async (html: string) => {
    container.innerHTML = `<hp-toolbar>${html}</hp-toolbar>`;
    await settle();
  };

  it.each(Object.keys(FIRST).flatMap((name) => WAY_NAMES.map((way) => [name, way] as const)))(
    "goes back to %s, the first item, when all the items are disabled %s",
    async (name, way) => {
      await toolbarOf(FIRST[name] + hpButton("x") + hpButton("y"));
      expect(stops()).toEqual(["t"]);
      await WAYS[way](["t", "x", "y"]);
      await settle();
      expect(stops()).toEqual(["t"]);
    },
  );

  it.each(WAY_NAMES)(
    "stays on the first item when the components after it are disabled %s",
    async (way) => {
      await toolbarOf(button("b1") + hpButton("x") + COMPONENTS["hp-switch"] + hpButton("y"));
      await WAYS[way](["x", "t", "y"]);
      await settle();
      expect(stops()).toEqual(["b1"]);
    },
  );

  // Disabled for a while, the tab stop moves to the first item, and stays there
  it.each([
    ["and later enabled", "b1"],
    ["and enabled in the same task", "t"],
    ["and later enabled, with the property", "b1"],
  ] as const)(
    "has one tab stop when the trigger that the user left and a component are disabled %s",
    async (way, expected) => {
      await toolbarOf(button("b1") + COMPONENTS["hp-dialog"] + hpButton("x"));
      get("t").focus();
      get("t").blur();
      await WAYS[way](["t", "x"]);
      await settle();
      expect(stops()).toEqual([expected]);
    },
  );

  it.each([
    ["a button", button("u")],
    ["hp-button", hpButton("u")],
    ["a trigger", COMPONENTS["hp-dialog"].replace(`id="t"`, `id="u"`)],
  ])("adds no second tab stop when %s that the user left is enabled again", async (_, item) => {
    await toolbarOf(button("b1") + item + hpButton("x"));
    get("u").focus();
    get("u").blur();
    setDisabled(["u"], true);
    await settle();
    expect(stops().filter((id) => id !== "u")).toEqual(["b1"]);
    setDisabled(["u"], false);
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  it.each(WAY_NAMES)(
    "goes back to the trigger that the user left when all the items are disabled %s",
    async (way) => {
      await toolbarOf(hpButton("x") + COMPONENTS["hp-dialog"] + hpButton("y"));
      get("t").focus();
      get("t").blur();
      await WAYS[way](["x", "t", "y"]);
      await settle();
      expect(stops()).toEqual(["t"]);
    },
  );

  it("gives the tabindex back to the trigger from which the page removed it", async () => {
    await toolbarOf(COMPONENTS["hp-dialog"] + hpButton("x"));
    get("t").removeAttribute("tabindex");
    setDisabled(["x"], true);
    setDisabled(["x"], false);
    await settle();
    expect(stops()).toEqual(["t"]);
  });

  it("does not move to a component that writes its tabindex again", async () => {
    await toolbarOf(button("b1") + hpButton("x"));
    get("b1").removeAttribute("tabindex");
    get("x").setAttribute("tabindex", "0");
    await settle();
    expect(stops()).toEqual(["b1"]);
  });

  // Any sequence of changes of `disabled`, with no tabindex written by the page
  describe("in any order", () => {
    const KINDS = [
      (id: string) => button(id),
      (id: string) => hpButton(id),
      (id: string) => `<hp-switch id="${id}">s</hp-switch>`,
      (id: string) => `<hp-checkbox id="${id}">c</hp-checkbox>`,
      (id: string) => `<hp-toggle id="${id}">t</hp-toggle>`,
      ...["hp-dialog", "hp-dropdown-menu", "hp-select", "hp-popover", "hp-collapsible"].map(
        (name) => (id: string) => COMPONENTS[name].replace(`id="t"`, `id="${id}"`),
      ),
    ];

    function random(seed: number) {
      let state = seed;
      const next = () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
      return {
        int: (max: number) => Math.floor(next() * max),
        chance: (p: number) => next() < p,
      };
    }

    it.each(Array.from({ length: 120 }, (_, i) => i + 1))("seed %i", async (seed) => {
      const { int, chance } = random(seed * 7919);
      const ids = Array.from({ length: 2 + int(4) }, (_, i) => `i${i}`);
      await toolbarOf(ids.map((id) => KINDS[int(KINDS.length)](id)).join(""));
      const kinds = ids.map((id) => get(id).localName).join(" ");

      const isEnabled = (id: string) => !get(id).hasAttribute("disabled");
      let used: string | null = null;
      if (chance(0.5)) {
        used = ids[int(ids.length)];
        get(used).focus();
        get(used).blur();
      }
      let stop: string | null = stops()[0];
      const log: string[] = [];

      // The items that changed since the tab stop was last read
      const changed = new Set<string>();
      for (let step = 0; step < 6; step++) {
        const picked = ids.filter(() => chance(0.5));
        const isFlash = chance(0.3);
        // Disabled and enabled in one task, or the opposite of what each one is
        const toChange = isFlash ? picked.filter(isEnabled) : picked;
        for (const id of toChange) get(id).toggleAttribute("disabled");
        if (isFlash) setDisabled(toChange, false);
        toChange.forEach((id) => changed.add(id));
        log.push(`${isFlash ? "flash" : "toggle"} ${toChange.join(",")}`);
        if (chance(0.2)) continue;
        await settle();
        log.push("wait");

        const enabled = ids.filter(isEnabled);
        if (enabled.length === 0) continue;
        const where = `${kinds} | used ${used} | ${log.join(" → ")}`;
        // A disabled button keeps the attribute, and takes no focus
        const now = stops().filter(isEnabled);
        // Where it was. If its item was disabled meanwhile: there, on the item that the
        // user left or on the first one.
        const allowed =
          stop && isEnabled(stop) && !changed.has(stop)
            ? [stop]
            : [stop, used, enabled[0]].filter((id) => id && isEnabled(id));
        expect(now, where).toHaveLength(1);
        expect(allowed, where).toContain(now[0]);
        stop = now[0];
        changed.clear();
      }
    });
  });
});

describe("hp-toolbar first tab stop — what it leaves alone", () => {
  it.each(TIMING_NAMES)("keeps the tab stops inside a popup, written %s", async (timing) => {
    await mount(COMPONENTS["hp-dialog"], "last", timing);
    const close = container.querySelector("hp-dialog-close")!;
    expect(close.getAttribute("tabindex")).toBe("0");
    expect(stops()).toEqual(["b1"]);
  });

  it("gives the tab stop to the first item when only the content of a popup has tabindex=0", async () => {
    const toolbar = document.createElement("hp-toolbar");
    toolbar.innerHTML = `${button("b1")}
      <div role="menu" hidden><div role="menuitem" tabindex="0">Item</div></div>`;
    container.append(toolbar);
    expect(stops()).toEqual(["b1"]);
  });

  const tooltip = (content: string, attributes = "") => `<hp-tooltip>
    <hp-tooltip-trigger id="wrap" ${attributes}>${content}</hp-tooltip-trigger>
    <hp-tooltip-content>Tip</hp-tooltip-content>
  </hp-tooltip>`;
  const stopsBesidesWrapper = () => stops().filter((id) => id !== "wrap");

  it("has one tab stop, on the button inside an hp-tooltip-trigger", async () => {
    container.innerHTML = `<hp-toolbar>${layout(tooltip(button("t")), "first")}</hp-toolbar>`;
    await settle();
    expect(get("wrap").hasAttribute("tabindex")).toBe(false);
    expect(stops()).toEqual(["t"]);
  });

  it("does not write the tabindex that the author gave to an hp-tooltip-trigger", async () => {
    const trigger = tooltip(button("t"), 'tabindex="0"');
    container.innerHTML = `<hp-toolbar>${layout(trigger, "first")}</hp-toolbar>`;
    await settle();
    expect(get("wrap").getAttribute("tabindex")).toBe("0");
    expect(stopsBesidesWrapper()).toEqual(["t"]);
  });

  it("does not write the tabindex of an hp-tooltip-trigger with text", async () => {
    container.innerHTML = `<hp-toolbar>${layout(tooltip("Info"), "first")}</hp-toolbar>`;
    await settle();
    expect(get("wrap").getAttribute("tabindex")).toBe("0");
    expect(stopsBesidesWrapper()).toEqual(["b1"]);
  });
});

describe("hp-toolbar first tab stop — the open panel of a single-panel accordion", () => {
  const accordion = (open: "a" | "b") => `<hp-accordion single-panel>
    <hp-accordion-item value="a" ${open === "a" ? "open" : ""}>
      <hp-accordion-trigger id="t">A</hp-accordion-trigger>
      <hp-accordion-content>Content</hp-accordion-content>
    </hp-accordion-item>
    <hp-accordion-item value="b" ${open === "b" ? "open" : ""}>
      <hp-accordion-trigger id="t2">B</hp-accordion-trigger>
      <hp-accordion-content>Content</hp-accordion-content>
    </hp-accordion-item>
  </hp-accordion>`;

  it.each(TIMING_NAMES)("has the tab stop as the first item, written %s", async (timing) => {
    await mount(accordion("a"), "first", timing);
    expect(get("t").hasAttribute("data-hp-locked")).toBe(true);
    expect(stops()).toEqual(["t"]);
  });

  it.each(TIMING_NAMES)("does not take it as the last item, written %s", async (timing) => {
    await mount(accordion("b"), "last", timing);
    expect(get("t2").hasAttribute("data-hp-locked")).toBe(true);
    expect(stops()).toEqual(["b1"]);
  });
});

// Nothing in a toolbar that is hidden can be used, and the toolbar is not told when
// it is shown: the tab stop has to be in place before, for the initial focus of the dialog.
describe("hp-toolbar that is hidden", () => {
  const DISABLED: Record<string, string> = {
    "hp-dropdown-menu": `<hp-dropdown-menu>
      <hp-dropdown-menu-trigger id="off" disabled>More</hp-dropdown-menu-trigger>
      <hp-dropdown-menu-content>
        <hp-dropdown-menu-item id="inside" value="a">A</hp-dropdown-menu-item>
      </hp-dropdown-menu-content>
    </hp-dropdown-menu>`,
    "hp-dialog": `<hp-dialog>
      <hp-dialog-trigger id="off" disabled>Open</hp-dialog-trigger>
      <hp-dialog-content><hp-dialog-close id="inside">Close</hp-dialog-close></hp-dialog-content>
    </hp-dialog>`,
    "hp-select": `<hp-select>
      <hp-select-trigger id="off" disabled><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content><hp-select-item id="inside" value="a">A</hp-select-item></hp-select-content>
    </hp-select>`,
    "hp-popover": `<hp-popover>
      <hp-popover-trigger id="off" role="button" disabled>Open</hp-popover-trigger>
      <hp-popover-content><button id="inside">Inside</button></hp-popover-content>
    </hp-popover>`,
  };
  const inDialog = (items: string) => `<hp-dialog>
    <hp-dialog-trigger id="open">Open</hp-dialog-trigger>
    <hp-dialog-content>
      <hp-toolbar>${items}</hp-toolbar>
      <button id="after">After</button>
    </hp-dialog-content>
  </hp-dialog>`;
  // The orders in which the toolbar and its items connect
  const ORDERS = {
    "the items after the toolbar": (html: string) => {
      container.innerHTML = html;
    },
    "the items before the toolbar": (html: string) => {
      const template = document.createElement("template");
      template.innerHTML = html;
      container.append(template.content);
    },
  };
  const cases = Object.keys(DISABLED).flatMap((name) =>
    (Object.keys(ORDERS) as (keyof typeof ORDERS)[]).map((order) => [name, order] as const),
  );
  const tabindexOf = (...ids: string[]) => ids.map((id) => get(id).getAttribute("tabindex"));

  it.each(cases)(
    "keeps a tab stop when it starts with a disabled %s, with %s",
    async (name, order) => {
      ORDERS[order](inDialog(DISABLED[name] + button("b1") + button("b2")));
      await settle();
      expect(tabindexOf("b1", "b2")).toEqual(["0", "-1"]);

      get("open").click();
      await settle();
      expect(stops()).toEqual(["b1"]);
      // happy-dom applies no styles, so the focus trap of the dialog finds the close button
      // of the closed dialog, which keeps its own tabindex="0"
      if (name !== "hp-dialog") expect(document.activeElement?.id).toBe("b1");
    },
  );

  it.each(Object.keys(ORDERS) as (keyof typeof ORDERS)[])(
    "gives the initial focus to the first button and not to a later trigger, with %s",
    async (order) => {
      const later = COMPONENTS["hp-dropdown-menu"];
      ORDERS[order](inDialog(DISABLED["hp-dropdown-menu"] + button("b1") + button("b2") + later));
      await settle();
      get("open").click();
      await settle();
      expect(document.activeElement?.id).toBe("b1");
      expect(stops()).toEqual(["b1"]);
    },
  );

  it.each([
    ["a disabled button", `<button id="off" disabled>Off</button>`],
    ["a disabled hp-button", `<hp-button id="off" disabled>Off</hp-button>`],
    [
      "a button in a disabled fieldset",
      `<fieldset disabled><button id="off">Off</button></fieldset>`,
    ],
  ])("gives the tab stop to the first item that is not disabled after %s", async (_, first) => {
    // happy-dom does not apply fieldset[disabled] to :disabled
    const matches = HTMLElement.prototype.matches;
    const spy = vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (
      this: HTMLElement,
      selector: string,
    ) {
      if (selector === ":disabled") return this.closest("fieldset[disabled], [disabled]") !== null;
      return matches.call(this, selector);
    });
    container.innerHTML = inDialog(first + button("b1") + button("b2"));
    await settle();
    spy.mockRestore();
    expect(tabindexOf("b1", "b2")).toEqual(["0", "-1"]);
    get("open").click();
    await settle();
    expect(document.activeElement?.id).toBe("b1");
  });

  it("keeps the tab stop on the component that the page moved it to", async () => {
    container.innerHTML = inDialog(button("b1") + button("b2") + COMPONENTS["hp-button"]);
    await settle();
    get("t").setAttribute("tabindex", "0");
    get("b1").setAttribute("tabindex", "-1");
    await settle();
    expect(tabindexOf("b1", "b2", "t")).toEqual(["-1", "-1", "0"]);
    get("open").click();
    await settle();
    expect(stops()).toEqual(["t"]);
    expect(document.activeElement?.id).toBe("t");
  });

  // The dialog looks for its first tab stop in the call that opens it, before the toolbar
  // can check anything. The tab stop has to be on an item that will be shown by then.
  describe("with an item that the page hides while the dialog is closed", () => {
    const HIDE: Record<string, (el: HTMLElement) => void> = {
      "the hidden attribute": (el) => (el.hidden = true),
      "display: none": (el) => (el.style.display = "none"),
      "a class that hides it": (el) => el.classList.add("off"),
    };
    const NEXT: Record<string, string> = {
      "hp-button": COMPONENTS["hp-button"],
      "the trigger of hp-dropdown-menu": COMPONENTS["hp-dropdown-menu"],
    };
    const cases = Object.keys(HIDE).flatMap((how) => Object.keys(NEXT).map((next) => [how, next]));
    const dialog = () => container.querySelector("hp-dialog") as HTMLElement & { close(): void };

    it.each(cases)("with %s, moves the tab stop to %s, the next item", async (how, next) => {
      container.innerHTML = inDialog(button("b1") + NEXT[next] + button("b2"));
      await settle();
      get("open").click();
      await settle();
      expect(stops()).toEqual(["b1"]);
      dialog().close();
      await settle();

      HIDE[how](get("b1"));
      await settle();
      expect(tabindexOf("b1", "t", "b2")).toEqual(["-1", "0", "-1"]);
      get("open").click();
      expect(document.activeElement?.id).toBe("t");
      await settle();
      expect(stops()).toEqual(["t"]);
    });

    it.each(Object.keys(HIDE))("with %s on an element around the item", async (how) => {
      const group = `<div id="group">${button("b1")}${button("b2")}</div>`;
      container.innerHTML = inDialog(group + COMPONENTS["hp-button"] + button("b3"));
      await settle();
      expect(tabindexOf("b1", "b2", "b3")).toEqual(["0", "-1", "-1"]);
      HIDE[how](get("group"));
      await settle();
      expect(tabindexOf("b1", "b2", "t", "b3")).toEqual(["-1", "-1", "0", "-1"]);
    });

    it.each(Object.keys(HIDE))(
      "with %s, starts on the first item that is not hidden",
      async (how) => {
        container.innerHTML = inDialog(button("b1") + COMPONENTS["hp-switch"] + button("b2"));
        HIDE[how](get("b1"));
        await settle();
        expect(tabindexOf("b1", "t", "b2")).toEqual(["-1", "0", "-1"]);
      },
    );

    it("gives it back to no item that is hidden when the one that has it is disabled", async () => {
      container.innerHTML = inDialog(button("b1") + button("b2") + button("b3"));
      await settle();
      get("b2").hidden = true;
      (get("b1") as HTMLButtonElement).disabled = true;
      await settle();
      expect(tabindexOf("b2", "b3")).toEqual(["-1", "0"]);
    });
  });

  it("has a tab stop once it is shown, when its first item is hidden", async () => {
    container.hidden = true;
    container.innerHTML = `<hp-toolbar>
      <button id="a" hidden></button>${button("b1")}${COMPONENTS["hp-dialog"]}
    </hp-toolbar>`;
    await settle();
    container.hidden = false;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    expect(stops()).toEqual(["b1"]);
  });
});

describe("hp-dialog that starts with a toolbar", () => {
  it.each([
    ["the first button", "last", "b1"],
    ["the trigger that is the first item", "first", "t"],
  ] as const)("puts its initial focus on %s", async (_, position, expected) => {
    container.innerHTML = `<hp-dialog>
      <hp-dialog-trigger id="open">Open</hp-dialog-trigger>
      <hp-dialog-content>
        <hp-toolbar>${layout(COMPONENTS["hp-dropdown-menu"], position)}</hp-toolbar>
        <button id="after">After</button>
      </hp-dialog-content>
    </hp-dialog>`;
    await settle();
    get("open").click();
    await settle();
    expect(document.activeElement?.id).toBe(expected);
  });
});
