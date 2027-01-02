import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListFocus, type ListFocusOptions } from "./list-focus.js";
import type { ListOptions } from "./list-navigation.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Lets the observers and the microtasks run, and not the timers. */
const settle = async () => {
  for (let turn = 0; turn < 5; turn++) await Promise.resolve();
};
/** Lets the next frame run too, where the tab stop is brought up to date. */
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

const ITEMS = ["a", "b", "c", "d"].map((id) => `<i id="${id}" data-value="${id}"></i>`).join("");

let lists: ListFocus[] = [];

/** A list of the `<i>` elements of the page, between two buttons. */
function setup(
  {
    list,
    ...options
  }: Partial<Omit<ListFocusOptions, "list">> & { list?: Partial<ListOptions> } = {},
  html = ITEMS,
) {
  document.body.innerHTML = `
    <button id="before"></button><div id="list">${html}</div><button id="after"></button>`;
  const root = $("#list");
  const focus = new ListFocus({
    list: {
      root,
      items: () => Array.from(root.querySelectorAll<HTMLElement>("i")),
      orientation: () => "both",
      ...list,
    },
    mode: () => "tab-stop",
    ...options,
  });
  lists.push(focus);
  focus.connect();
  focus.sync();
  return { root, focus };
}

/** The ids of the items with each value of tabindex. */
const tabStops = () => Array.from(document.querySelectorAll('i[tabindex="0"]'), ({ id }) => id);
const focused = () => document.activeElement?.id || document.activeElement?.localName;
const pressTab = () =>
  document.activeElement!.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
  );

afterEach(() => {
  lists.forEach((list) => list.disconnect());
  lists = [];
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("the tab stop", () => {
  it("is the first item that can be used, and the only one", () => {
    setup(
      {},
      `<i id="a" aria-disabled="true"></i><i id="b" inert></i><i id="c"></i><i id="d"></i>`,
    );
    expect(tabStops()).toEqual(["c"]);
    expect($("#d").getAttribute("tabindex")).toBe("-1");
  });

  it("takes the one that came with a copy or with the markup", () => {
    setup({}, `<i id="a"></i><i id="b" tabindex="0"></i><i id="c" tabindex="0" hidden inert></i>`);
    expect(tabStops()).toEqual(["a"]);
  });

  it("is the entry, and another one while the entry cannot be used", async () => {
    const { focus } = setup({ entry: () => $("#c") });
    expect(tabStops()).toEqual(["c"]);
    $("#c").setAttribute("disabled", "");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["a"]);
    $("#c").removeAttribute("disabled");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["c"]);
    $("#c").remove();
    focus.sync();
    expect(tabStops()).toEqual(["a"]);
  });

  it("is the focused item while the focus is in the list, and then the entry again", () => {
    const { focus } = setup({ entry: () => $("#c") });
    focus.move($("#b"));
    expect(focused()).toBe("b");
    expect(tabStops()).toEqual(["b"]);
    $("#after").focus();
    expect(tabStops()).toEqual(["c"]);
  });

  it("is the last item used if there is no entry, or if the entry prefers it", () => {
    for (const entry of [undefined, (last: HTMLElement | null) => last ?? $("#c")]) {
      setup({ entry });
      expect(tabStops()).toEqual([entry ? "c" : "a"]);
      $("#b").focus();
      $("#after").focus();
      expect(tabStops()).toEqual(["b"]);
    }
  });

  it("stays in a list that is inert or hidden as a whole", () => {
    const { root, focus } = setup();
    root.inert = true;
    root.hidden = true;
    focus.sync();
    expect(tabStops()).toEqual(["a"]);
  });

  it("is none when no item can be used, and comes back", async () => {
    setup({}, `<i id="a"></i>`);
    $("#a").setAttribute("aria-disabled", "true");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual([]);
    $("#a").setAttribute("aria-disabled", "false");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["a"]);
  });

  it("reaches the items that come late", async () => {
    const { root } = setup({}, "");
    root.innerHTML = ITEMS;
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["a"]);
    expect($("#d").getAttribute("tabindex")).toBe("-1");
  });

  it("is checked before Tab moves the focus, for what changes around the list", () => {
    const { root } = setup();
    vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
      return this.id !== "a";
    });
    expect(root.contains(document.activeElement)).toBe(false);
    $("#before").focus();
    pressTab();
    expect(tabStops()).toEqual(["b"]);
  });

  it("leaves a disabled item without a tabindex if its component took it away", () => {
    setup({}, `<i id="a"></i><i id="b" disabled></i><i id="c" disabled tabindex="0"></i>`);
    expect($("#b").hasAttribute("tabindex")).toBe(false);
    expect($("#c").getAttribute("tabindex")).toBe("-1");
  });

  it("is not written on an element of ours before it connects", async () => {
    const { root } = setup(
      { list: { items: () => Array.from(document.querySelectorAll<HTMLElement>("hp-late")) } },
      "<hp-late></hp-late>",
    );
    const item = root.firstElementChild!;
    expect(item.hasAttribute("tabindex")).toBe(false);
    item.setAttribute("data-hp-component", "late");
    await settle();
    await nextFrame();
    expect(item.getAttributeNames()).toEqual(["data-hp-component", "tabindex"]);
  });

  it("is corrected once in each frame, whoever writes a tabindex", async () => {
    const { focus } = setup();
    const sync = vi.spyOn(focus, "sync");
    for (let write = 0; write < 3; write++) {
      $("#c").setAttribute("tabindex", "0");
      await settle();
    }
    expect(sync).not.toHaveBeenCalled();
    await nextFrame();
    expect(sync).toHaveBeenCalledOnce();
    expect(tabStops()).toEqual(["a"]);
  });

  it("goes from an item that the list leaves out", () => {
    let selector = "i";
    const items = () => Array.from(document.querySelectorAll<HTMLElement>(selector));
    const { focus } = setup({ list: { items }, entry: () => $("#d") });
    selector = "i:not(#d)";
    focus.sync();
    expect(tabStops()).toEqual(["a"]);
  });

  it("stays on the item of a tree that closed over it", () => {
    let selector = "#list i";
    const items = () => Array.from(document.querySelectorAll<HTMLElement>(selector));
    const { focus } = setup(
      { list: { items }, entry: () => items().find(({ id }) => id === "c") },
      `<i id="a"></i><i id="b"><i id="c"></i></i>`,
    );
    expect(tabStops()).toEqual(["c"]);
    selector = "#list > i";
    focus.sync();
    expect(tabStops()).toEqual(["b"]);
    // Also when nothing has closed since the last time.
    focus.sync();
    expect(tabStops()).toEqual(["b"]);
    selector = "#list i";
    focus.sync();
    expect(tabStops()).toEqual(["c"]);
  });

  it("is an item that was used without the focus", () => {
    const { focus } = setup();
    focus.markUsed($("#c"));
    expect(tabStops()).toEqual(["c"]);
  });

  it("writes only what changes", async () => {
    const { focus, root } = setup();
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((some) => records.push(...some));
    observer.observe(root, { attributes: true, subtree: true });
    focus.sync();
    await settle();
    await nextFrame();
    expect(records).toEqual([]);
    observer.disconnect();
  });

  it("belongs to something else with focus-only, which can change", async () => {
    let mode: "focus-only" | "tab-stop" = "focus-only";
    const { focus } = setup({ mode: () => mode });
    expect($("#a").hasAttribute("tabindex")).toBe(false);
    mode = "tab-stop";
    focus.sync();
    expect(tabStops()).toEqual(["a"]);
  });
});

describe("current", () => {
  it("is the item that has the focus, or holds what has it", () => {
    const { focus } = setup(
      {},
      `<i id="a"><button id="in"></button></i><button id="out"></button>`,
    );
    expect(focus.current).toBeNull();
    $("#a").focus();
    expect(focus.current).toBe($("#a"));
    $("#in").focus();
    expect(focus.current).toBe($("#a"));
    $("#out").focus();
    expect(focus.current).toBeNull();
  });

  it("is the nearest one of a tree", () => {
    const { focus } = setup({}, `<i id="a"><i id="b"></i></i>`);
    $("#b").focus();
    expect(focus.current).toBe($("#b"));
  });

  it("sees the focus inside a shadow root, in an item and around the list", () => {
    const { focus } = setup({}, `<i id="a"><b id="host"></b></i>`);
    const inner = $("#host").attachShadow({ mode: "open" });
    inner.innerHTML = "<button></button>";
    inner.querySelector("button")!.focus();
    expect(focus.current).toBe($("#a"));

    const host = document.body.appendChild(document.createElement("div"));
    const around = host.attachShadow({ mode: "closed" });
    around.innerHTML = `<div><i></i><i></i></div>`;
    const root = around.querySelector("div")!;
    const list = { root, orientation: () => "both" as const };
    const items = () => Array.from(root.querySelectorAll<HTMLElement>("i"));
    const shadowed = new ListFocus({ list: { ...list, items }, mode: () => "tab-stop" });
    lists.push(shadowed);
    shadowed.connect();
    shadowed.move(items()[1]);
    expect(shadowed.current).toBe(items()[1]);
    expect(items().map((item) => item.tabIndex)).toEqual([-1, 0]);
  });
});

describe("itemOf()", () => {
  it("is the nearest item that an event comes from, whatever has the focus", () => {
    const { focus, root } = setup(
      {},
      `<i id="a"><i id="b"><u id="in"></u></i></i><button id="out"></button>`,
    );
    const seen: (string | undefined)[] = [];
    document.body.addEventListener("x", (event) => seen.push(focus.itemOf(event)?.id));
    for (const target of [$("#in"), $("#a"), $("#out"), root, $("#after")]) {
      target.dispatchEvent(new Event("x", { bubbles: true }));
    }
    expect(seen).toEqual(["b", "a", undefined, undefined, undefined]);
  });
});

describe("when the focused item leaves", () => {
  for (const mode of ["tab-stop", "focus-only"] as const) {
    it.each([
      ["removed", (item: HTMLElement) => item.remove()],
      ["disabled", (item: HTMLElement) => item.setAttribute("disabled", "")],
      [
        "marked with aria-disabled",
        (item: HTMLElement) => item.setAttribute("aria-disabled", "true"),
      ],
      ["inert", (item: HTMLElement) => item.setAttribute("inert", "")],
      [
        "hidden",
        (item: HTMLElement) =>
          Object.assign(item, { hidden: true }).style.setProperty("display", "none"),
      ],
    ])(`goes to the next one if it is %s, with ${mode}`, async (_, change) => {
      const { focus } = setup({ mode: () => mode }, ITEMS.replaceAll("<i", `<i tabindex="0"`));
      focus.move($("#b"));
      change($("#b"));
      await settle();
      expect(focused()).toBe("c");
      if (mode === "tab-stop") expect(tabStops()).toEqual(["c"]);
    });
  }

  it("goes to the one before if it was the last, and skips the ones that cannot be used", async () => {
    const { focus } = setup();
    focus.move($("#d"));
    $("#c").setAttribute("disabled", "");
    $("#d").remove();
    await settle();
    expect(focused()).toBe("b");
  });

  it("goes on when one after the other is removed, also in the same task", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    $("#b").remove();
    $("#c").remove();
    await settle();
    expect(focused()).toBe("d");
    $("#d").remove();
    await settle();
    expect(focused()).toBe("a");
  });

  it("goes to the new element with its value when the page renders the list again", async () => {
    const { root, focus } = setup({ itemValue: (item) => item.dataset.value ?? null });
    focus.move($("#b"));
    root.innerHTML = ["d", "b", "a"]
      .map((id) => `<i id="new-${id}" data-value="${id}"></i>`)
      .join("");
    // As a component does when its parts change, before the observer knows.
    focus.sync();
    await settle();
    expect(focused()).toBe("new-b");
  });

  it("goes to the neighbour by value, and to the same place if everything is new", async () => {
    const { root, focus } = setup({ itemValue: (item) => item.dataset.value ?? null });
    focus.move($("#b"));
    root.innerHTML = `<i id="1" data-value="a"></i><i id="2" data-value="c"></i>`;
    await settle();
    expect(focused()).toBe("2");
    root.innerHTML = `<i id="3"></i><i id="4"></i><i id="5"></i>`;
    await settle();
    expect(focused()).toBe("4");
  });

  it("stays on an item that moves", async () => {
    const { root, focus } = setup();
    focus.move($("#b"));
    root.append($("#b"));
    await settle();
    expect(focused()).toBe("b");
  });

  it("goes to the item that closed over it in a tree", async () => {
    let selector = "#list i";
    const items = () => Array.from(document.querySelectorAll<HTMLElement>(selector));
    const { focus } = setup({ list: { items } }, `<i id="a"><i id="b"></i></i><i id="c"></i>`);
    focus.move($("#b"));
    selector = "#list > i";
    $("#b").inert = true;
    focus.sync();
    expect(tabStops()).toContain("a");
    await settle();
    expect(focused()).toBe("a");
  });

  it("goes to the fallback if no item is left", async () => {
    const { focus } = setup({ fallback: () => $("#after") }, `<i id="a"></i>`);
    focus.move($("#a"));
    $("#a").remove();
    await settle();
    expect(focused()).toBe("after");
  });

  it("stays on a disabled item that the list lets the user reach", async () => {
    const { focus } = setup({ list: { isDisabled: () => false } });
    focus.move($("#b"));
    $("#b").setAttribute("aria-disabled", "true");
    await settle();
    expect(focused()).toBe("b");
    expect(tabStops()).toEqual(["b"]);
  });

  it("does not take the focus from anything else", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    $("#after").focus();
    $("#b").remove();
    await settle();
    expect(focused()).toBe("after");
    $("#after").blur();
    $("#c").remove();
    await settle();
    expect(focused()).toBe("body");
  });

  it("does not take it back from a user who left the item", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    $("#b").blur();
    await nextTask();
    $("#b").remove();
    await settle();
    expect(focused()).toBe("body");
  });

  it("recovers it when the browser takes it from an item that a stylesheet hides", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
      return this.id !== "b";
    });
    $("#b").blur();
    await nextTask();
    expect(focused()).toBe("c");
  });

  it("does not take it from another window", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    vi.spyOn(window, "parent", "get").mockReturnValue({} as Window & typeof globalThis);
    vi.spyOn(document, "hasFocus").mockReturnValue(false);
    $("#b").remove();
    await settle();
    expect(focused()).toBe("body");
  });

  it("does nothing after disconnect(), and works again after connect()", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    focus.disconnect();
    $("#b").remove();
    await settle();
    expect(focused()).toBe("body");
    focus.connect();
    focus.sync();
    focus.move($("#c"));
    $("#c").remove();
    await settle();
    expect(focused()).toBe("d");
  });
});

describe("without checkVisibility(), as in Safari before 17.4", () => {
  const native = Object.getOwnPropertyDescriptor(Element.prototype, "checkVisibility")!;
  beforeEach(() => void Reflect.deleteProperty(Element.prototype, "checkVisibility"));
  afterEach(() => void Object.defineProperty(Element.prototype, "checkVisibility", native));

  it("goes by the markup", async () => {
    const { focus } = setup();
    focus.move($("#a"));
    $("#b").hidden = true;
    $("#a").hidden = true;
    await settle();
    expect(focused()).toBe("c");
    expect(tabStops()).toEqual(["c"]);
  });
});
