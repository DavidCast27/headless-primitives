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

const nativeFocus = HTMLElement.prototype.focus;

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

  // `Tab` can come from a frame, or from the bar of the browser, where the list does not hear it.
  it("leaves an item that a stylesheet hides by any attribute", async () => {
    setup();
    await settle();
    await nextFrame();
    $("#a").checkVisibility = () => !$("#a").hasAttribute("data-off");
    $("#a").setAttribute("data-off", "");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["b"]);
  });

  it("stays in a list whose items are all hidden, for when they show", () => {
    const visible = vi.spyOn(HTMLElement.prototype, "checkVisibility");
    visible.mockImplementation(function (this: Element) {
      return this.id === "list";
    });
    const { focus } = setup({ entry: () => $("#c") });
    expect(tabStops()).toEqual(["c"]);
    $("#c").setAttribute("disabled", "");
    focus.sync();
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

  it("gives no tabindex to a disabled item, and leaves it the -1 of its component", () => {
    setup({}, `<i id="a"></i><i id="b" disabled></i><i id="c" disabled tabindex="-1"></i>`);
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

  it("is that item after the focus leaves another one", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    focus.markUsed($("#d"));
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["b"]);
    $("#after").focus();
    expect(tabStops()).toEqual(["d"]);
  });

  it("is taken from a disabled item, also if the page writes it there", async () => {
    setup();
    $("#b").setAttribute("disabled", "");
    $("#b").removeAttribute("tabindex");
    $("#b").setAttribute("tabindex", "0");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["a"]);
    expect($("#b").hasAttribute("tabindex")).toBe(false);
  });

  it("writes only on two items when the focus goes from one to another", async () => {
    const { focus, root } = setup({ entry: () => $("#d") });
    focus.move($("#a"));
    await settle();
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((some) => records.push(...some));
    observer.observe(root, { attributes: true, subtree: true });
    focus.move($("#b"));
    await settle();
    expect(records.map(({ target }) => (target as Element).id).sort()).toEqual(["a", "b"]);
    observer.disconnect();
  });

  it("is not written while the list is out of the page", () => {
    const { focus, root } = setup();
    focus.disconnect();
    root.remove();
    root.innerHTML = `<i id="new"></i>`;
    focus.sync();
    expect(root.firstElementChild!.hasAttribute("tabindex")).toBe(false);
  });

  it("is not corrected after disconnect()", async () => {
    const { focus } = setup();
    await settle();
    await nextFrame();
    focus.disconnect();
    $("#c").setAttribute("tabindex", "0");
    await settle();
    await nextFrame();
    expect(tabStops()).toEqual(["a", "c"]);
  });

  it("costs nothing after disconnect()", async () => {
    const { focus } = setup();
    await settle();
    await nextFrame();
    focus.disconnect();
    const frames = vi.spyOn(window, "requestAnimationFrame");
    $("#c").className = "x";
    await settle();
    expect(frames).not.toHaveBeenCalled();
  });

  it("is not corrected after disconnect() by what was waiting", async () => {
    const { focus } = setup();
    focus.move($("#a"));
    $("#b").setAttribute("class", "x");
    await settle();
    pressTab();
    focus.disconnect();
    $("#c").setAttribute("tabindex", "0");
    await nextTask();
    expect(tabStops()).toEqual(["a", "c"]);
    await nextFrame();
    expect(tabStops()).toEqual(["a", "c"]);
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

describe("move()", () => {
  it("focuses an item that has just come, which has no tabindex yet", () => {
    const { focus, root } = setup();
    root.insertAdjacentHTML("beforeend", `<i id="late"></i>`);
    // happy-dom focuses anything. A browser needs the attribute by then.
    let tabindex: string | null = null;
    $("#late").focus = function () {
      tabindex = this.getAttribute("tabindex");
      nativeFocus.call(this);
    };
    focus.move($("#late"));
    expect(tabindex).toBe("-1");
    expect(focused()).toBe("late");
    expect(tabStops()).toEqual(["late"]);
  });

  it("brings the tab stop along when no event tells that the focus moved", () => {
    const { focus } = setup();
    // As in a window that does not have the focus.
    $("#c").addEventListener("focusin", (event) => event.stopPropagation());
    focus.move($("#c"));
    expect(tabStops()).toEqual(["c"]);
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

  it("finds an item by the value 0, and not by one that says nothing", async () => {
    // The page can set a number as a property, whatever the type says.
    let values: unknown[] = [1, 0];
    const items = () => Array.from(document.querySelectorAll<HTMLElement>("#list i"));
    const itemValue = (item: HTMLElement) => values[items().indexOf(item)] as string;
    const { root, focus } = setup({ itemValue }, `<i></i><i></i>`);
    focus.move(items()[1]);
    values = [0, 1];
    root.innerHTML = `<i id="0"></i><i id="1"></i>`;
    await settle();
    expect(focused()).toBe("0");

    for (const nothing of ["", null, undefined]) {
      values = ["x", nothing];
      focus.move(items()[1]);
      focus.sync();
      values = [nothing, "y"];
      root.innerHTML = `<i id="first"></i><i id="second"></i>`;
      await settle();
      expect(focused(), String(nothing)).toBe("second");
    }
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

  it("goes to the first one of two with its value", async () => {
    const { root, focus } = setup({ itemValue: (item) => item.dataset.value ?? null });
    focus.move($("#b"));
    root.innerHTML = `<i id="1" data-value="b"></i><i id="2" data-value="b"></i>`;
    await settle();
    expect(focused()).toBe("1");
  });

  it.each(["class", "style"])("knows at once when its %s hides it", async (attribute) => {
    const { focus } = setup();
    vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
      return !this.hasAttribute(attribute);
    });
    focus.move($("#b"));
    await settle();
    $("#b").setAttribute(attribute, "");
    await settle();
    expect(focused()).toBe("c");
  });

  it("stays on a field of an item that moves", async () => {
    const { root, focus } = setup({}, `<i id="a"><input id="field"></i><i id="b"></i>`);
    focus.move($("#a"));
    $("#field").focus();
    root.append($("#a"));
    await settle();
    expect(focused()).toBe("field");
  });

  it("goes to the item that moves if its field cannot be used anymore", async () => {
    const { root, focus } = setup({}, `<i id="a"><input id="field"></i><i id="b"></i>`);
    focus.move($("#a"));
    $("#field").focus();
    root.append($("#a"));
    $<HTMLInputElement>("#field").disabled = true;
    await settle();
    expect(focused()).toBe("a");
  });

  it("stays on what has the focus in a shadow root of an item that moves", async () => {
    const { root } = setup({}, `<i id="a"><b id="host"></b></i><i id="b"></i>`);
    const shadow = $("#host").attachShadow({ mode: "open" });
    shadow.innerHTML = "<button></button>";
    const button = shadow.querySelector("button")!;
    button.focus();
    root.append($("#a"));
    // happy-dom leaves the focus in the shadow root. Browsers take it away.
    button.blur();
    await settle();
    expect(shadow.activeElement).toBe(button);
  });

  it("goes to the item when what had the focus inside it is removed", async () => {
    const { focus } = setup({}, `<i id="a"><button id="in"></button></i><i id="b"></i>`);
    focus.move($("#a"));
    $("#in").focus();
    $("#in").remove();
    await settle();
    expect(focused()).toBe("a");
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

  it("is not given to the item if disconnect() comes first", async () => {
    const { focus } = setup({}, `<i id="a"><button id="in"></button></i><i id="b"></i>`);
    $("#in").focus();
    $("#in").remove();
    // Runs after the observer, and before the item gets the focus.
    queueMicrotask(() => focus.disconnect());
    await settle();
    expect(focused()).toBe("body");
  });

  it("is not given to the item if the page gives it to another element first", async () => {
    setup({}, `<i id="a"><button id="in"></button></i><i id="b"></i>`);
    $("#in").focus();
    $("#in").remove();
    queueMicrotask(() => $("#after").focus());
    await settle();
    expect(focused()).toBe("after");
  });

  it("works without IntersectionObserver, as in jsdom", async () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    const { focus } = setup();
    focus.move($("#b"));
    $("#b").remove();
    await settle();
    vi.unstubAllGlobals();
    expect(focused()).toBe("c");
  });

  it("does not take it from what the page focuses next", async () => {
    const { focus } = setup();
    focus.move($("#b"));
    $("#b").remove();
    $("#after").focus();
    await settle();
    expect(focused()).toBe("after");
  });

  describe("with a field that the page removes when it loses the focus", () => {
    /** `next` is what gets the focus after the field, as the browser does after its blur. */
    async function leave(by: Event, target: Element, next?: HTMLElement) {
      $("#field").addEventListener("blur", () => $("#field").remove());
      target.dispatchEvent(by);
      $("#field").blur();
      // A browser runs the microtasks here, when no element has the focus yet.
      await settle();
      const during = focused();
      next?.focus();
      await nextTask();
      return [during, focused()];
    }
    const press = () => new MouseEvent("mousedown", { bubbles: true, composed: true });
    const withField = `<i id="a"><u id="text"></u><input id="field"></i><i id="b"></i>`;

    beforeEach(() => {
      setup({}, withField);
      $("#field").focus();
    });

    it("leaves it out after a press outside", async () => {
      expect(await leave(press(), document.body)).toEqual(["body", "body"]);
    });

    it("leaves it to what Tab goes to", async () => {
      const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true });
      expect(await leave(tab, $("#field"), $("#after"))).toEqual(["body", "after"]);
    });

    it("goes to the item when the page ends the edit with Tab, and cancels it", async () => {
      $("#field").addEventListener("keydown", (event) => event.preventDefault());
      const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      expect(await leave(tab, $("#field"))).toEqual(["a", "a"]);
    });

    it("goes to the item after another key, or a press on the same item", async () => {
      const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
      expect(await leave(enter, $("#field"))).toEqual(["a", "a"]);
      setup({}, withField);
      $("#field").focus();
      expect(await leave(press(), $("#text"))).toEqual(["a", "a"]);
    });
  });

  it("does not take it back when the item removes itself as the user leaves", async () => {
    setup();
    $("#b").focus();
    $("#b").addEventListener("blur", () => $("#b").remove());
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    $("#b").blur();
    await settle();
    expect(focused()).toBe("body");
  });

  it("leaves it to another element that is about to get it", async () => {
    setup();
    $("#b").focus();
    const stop = (event: Event) => event.stopPropagation();
    $("#b").addEventListener("focusout", stop, { once: true });
    $("#b").blur();
    // A browser sends this before the next one has the focus, and runs the microtasks after it.
    const relatedTarget = $("#after");
    $("#b").dispatchEvent(new FocusEvent("focusout", { relatedTarget, bubbles: true }));
    $("#b").remove();
    await settle();
    expect(focused()).toBe("body");
  });

  it("recovers it after a press outside that does not take it", async () => {
    setup();
    $("#b").focus();
    await settle();
    await nextFrame();
    // happy-dom sends it before the focus moves, and not every browser does for a removal.
    $("#b").addEventListener("focusout", (event) => event.stopPropagation());
    $("#after").dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    await nextTask();
    $("#b").remove();
    await settle();
    expect(focused()).toBe("c");
  });

  // A button that removes the current item, and does not take the focus from the list.
  it.each(["pointerdown", "mousedown"])(
    "goes to the next one when a button removes it on %s and cancels the press",
    async (type) => {
      setup();
      $("#b").focus();
      $("#after").addEventListener("mousedown", (event) => event.preventDefault());
      $("#after").addEventListener(type, () => $("#b").remove());
      for (const each of ["pointerdown", "mousedown"]) {
        $("#after").dispatchEvent(new MouseEvent(each, { bubbles: true, cancelable: true }));
        await settle();
      }
      expect(focused()).toBe("c");
    },
  );

  describe("with the focus on something inside an item that is disabled", () => {
    const INSIDE = `<i id="a"></i><i id="b"><input id="in"></i><i id="c"></i>`;

    /** Focuses the field in the second item, and disables that item. */
    async function disable(options: Parameters<typeof setup>[0] = {}, html = INSIDE) {
      const list = setup(options, html);
      $("#in").focus();
      $("#b").setAttribute("disabled", "");
      await settle();
      return list;
    }

    it("stays there, and another item has the tab stop until it is enabled", async () => {
      await disable();
      expect(focused()).toBe("in");
      await nextFrame();
      expect(focused()).toBe("in");
      expect(tabStops()).toEqual(["a"]);

      $("#b").removeAttribute("disabled");
      await settle();
      await nextFrame();
      expect(focused()).toBe("in");
      expect(tabStops()).toEqual(["b"]);
    });

    it("stays there with focus-only, and in a shadow root", async () => {
      await disable({ mode: () => "focus-only" });
      expect(focused()).toBe("in");

      setup({}, `<i id="a"><b id="host"></b></i><i id="b"></i>`);
      const shadow = $("#host").attachShadow({ mode: "open" });
      shadow.innerHTML = "<button></button>";
      shadow.querySelector("button")!.focus();
      $("#a").setAttribute("disabled", "");
      await settle();
      expect(shadow.activeElement).toBe(shadow.firstElementChild);
    });

    it("leaves the list with Tab, and does not come back", async () => {
      await disable();
      pressTab();
      expect(tabStops()).toEqual(["a"]);
      $("#after").focus();
      await nextTask();
      $("#b").remove();
      await settle();
      expect(focused()).toBe("after");
      expect(tabStops()).toEqual(["a"]);
    });

    it.each([
      ["the item is hidden", () => ($("#b").hidden = true)],
      ["the item is inert", () => ($("#b").inert = true)],
      ["what has it is disabled", () => ($<HTMLInputElement>("#in").disabled = true)],
      ["what has it is removed", () => $("#in").remove()],
      ["the item is removed", () => $("#b").remove()],
    ])("goes to the next item when %s", async (_, change) => {
      vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
        return !this.closest("[hidden]");
      });
      await disable();
      expect(focused()).toBe("in");
      change();
      await settle();
      expect(focused()).toBe("c");
      expect(tabStops()).toEqual(["c"]);
    });

    it("goes to the next item when the second control that the user goes to is removed", async () => {
      await disable({}, INSIDE.replace('</i><i id="c"', `<button id="in2"></button>$&`));
      $("#in2").focus();
      await settle();
      expect(focused()).toBe("in2");
      $("#in2").remove();
      await settle();
      expect(focused()).toBe("c");
    });

    it("goes to the next item also if the item was disabled when the user came", async () => {
      setup({}, INSIDE);
      $("#b").setAttribute("disabled", "");
      $("#in").focus();
      await settle();
      $("#b").remove();
      await settle();
      expect(focused()).toBe("c");
    });

    it("leaves the tab stop on the last item used, and not on the disabled one", async () => {
      const { focus } = setup({}, INSIDE);
      $("#b").setAttribute("disabled", "");
      focus.move($("#c"));
      $("#in").focus();
      $("#after").focus();
      expect(tabStops()).toEqual(["c"]);
    });

    it("goes to the next item when a custom element that has it is disabled", async () => {
      await disable({}, INSIDE.replace(/<input(.*?)>/, "<hp-control$1></hp-control>"));
      // As hp-button does. The browser does not know that it is disabled.
      Object.assign($("#in"), { disabled: true }).setAttribute("aria-disabled", "true");
      await settle();
      expect(focused()).toBe("c");
    });

    it("goes to the item, and not with the control, when that moves to another item", async () => {
      setup({}, INSIDE);
      $("#in").focus();
      $("#c").append($("#in"));
      await settle();
      expect(focused()).toBe("b");
    });

    it("goes to the item when the control leaves a shadow root inside it", async () => {
      setup({}, INSIDE);
      const inner = document.createElement("button");
      $("#b").attachShadow({ mode: "open" }).append(inner);
      inner.focus();
      await settle();
      inner.blur();
      inner.remove();
      await settle();
      expect(focused()).toBe("b");
    });

    it("leaves it on a control that is disabled and keeps it, while the item works", async () => {
      setup({}, INSIDE);
      $("#in").focus();
      await settle();
      // The browser takes it only from its own controls.
      Object.assign($("#in"), { disabled: true });
      $("#b").setAttribute("data-changed", "");
      await settle();
      expect(focused()).toBe("in");
    });

    it("does nothing when a control is hidden and its item works", async () => {
      vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
        return !this.closest("[hidden]");
      });
      setup({}, INSIDE);
      $("#in").focus();
      await settle();
      $("#in").hidden = true;
      $("#in").blur();
      await settle();
      expect(focused()).toBe("body");
    });

    it("goes back to it when the disabled item moves", async () => {
      const { root } = await disable();
      root.append($("#b"));
      await settle();
      expect(focused()).toBe("in");
    });

    it("goes to the next item if the item itself has it", async () => {
      const { focus } = await disable();
      $("#b").removeAttribute("disabled");
      focus.move($("#b"));
      $("#b").setAttribute("disabled", "");
      await settle();
      expect(focused()).toBe("c");
    });
  });

  describe("when the user or the page takes it away", () => {
    const INSIDE = `<i id="a"></i><i id="b"><u id="text"></u><input id="in"></i><i id="c"></i>`;
    const press = (target: string, isStopped = false) => {
      const stop = (event: Event) => event.stopPropagation();
      if (isStopped) $(target).addEventListener("mousedown", stop, { once: true });
      $(target).dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true }));
      (document.activeElement as HTMLElement).blur();
    };
    const WAYS: [string, () => void, string][] = [
      ["a press on the text of the item", () => press("#text"), "body"],
      ["a press outside that the page stops", () => press("#after", true), "body"],
      ["blur()", () => (document.activeElement as HTMLElement).blur(), "body"],
      // A browser runs the microtasks between the two, and the list does not hear of the press.
      [
        "a press in a frame",
        () => {
          (document.activeElement as HTMLElement).blur();
          queueMicrotask(() => queueMicrotask(() => $("#after").focus()));
        },
        "after",
      ],
    ];
    const CHANGES: [string, (element: HTMLElement) => void][] = [
      ["disabled", (element) => element.toggleAttribute("disabled", true)],
      ["hidden", (element) => (element.hidden = true)],
      ["inert", (element) => (element.inert = true)],
    ];

    beforeEach(() => {
      vi.spyOn(Element.prototype, "checkVisibility").mockImplementation(function (this: Element) {
        return !this.closest("[hidden]");
      });
    });

    /** Whether an item gets the focus meanwhile, also if something else has it at the end. */
    async function check(leave: () => void, expected: string, items: string[] = []) {
      const got: string[] = [];
      const listener = ({ target }: FocusEvent) => got.push((target as Element).id);
      $("#list").addEventListener("focusin", listener);
      leave();
      await settle();
      expect([focused(), ...got]).toEqual([expected, ...items]);
    }

    it.each(WAYS)("from a control in a disabled item, with %s", async (_, leave, expected) => {
      setup({}, INSIDE);
      $("#in").focus();
      $("#b").setAttribute("disabled", "");
      await settle();
      await check(leave, expected);
      await nextTask();
      // The user has left: what happens there now does not bring it back.
      $("#b").remove();
      await settle();
      expect(focused()).toBe(expected);
    });

    describe.each(WAYS)("with %s", (_, leave, expected) => {
      for (const id of ["b", "in"]) {
        it.each(CHANGES)(`from #${id}, which the page then makes %s`, async (_, change) => {
          const { focus } = setup({}, INSIDE);
          focus.move($("#b"));
          $(`#${id}`).focus();
          if (id === "in") $("#b").setAttribute("disabled", "");
          await settle();
          // Before the list hears that the focus left.
          $(`#${id}`).addEventListener("blur", () => change($(`#${id}`)));
          await check(leave, expected);
        });
      }
    });

    it("stays on the disabled item when the user presses it", async () => {
      setup({}, INSIDE);
      $("#in").focus();
      $("#b").setAttribute("disabled", "");
      await settle();
      // Some components keep a tabindex on it, and the browser focuses it.
      await check(() => $("#b").focus(), "b", ["b"]);
    });

    it.each(["b", "in"])("from #%s, which the page removes when it hears of it", async (id) => {
      const { focus } = setup({}, INSIDE);
      focus.move($("#b"));
      $(`#${id}`).focus();
      await settle();
      $(`#${id}`).blur();
      // A browser runs the microtasks before the next listener.
      await Promise.resolve();
      $("#b").remove();
      await settle();
      expect(focused()).toBe("body");
    });

    it("but not if the page gives it back at once", async () => {
      const { focus } = setup({}, INSIDE);
      focus.move($("#b"));
      $("#b").blur();
      $("#b").focus();
      await settle();
      $("#b").setAttribute("disabled", "");
      await settle();
      expect(focused()).toBe("c");
    });

    it("but not if only the window lost the focus before the item is disabled", async () => {
      const { focus } = setup({}, INSIDE);
      focus.move($("#b"));
      $("#b").dispatchEvent(new FocusEvent("blur"));
      await settle();
      // In a window without the focus, the browser takes it without an event.
      const stop = (event: Event) => event.stopImmediatePropagation();
      for (const type of ["blur", "focusout"]) window.addEventListener(type, stop, true);
      $("#b").setAttribute("disabled", "");
      $("#b").blur();
      for (const type of ["blur", "focusout"]) window.removeEventListener(type, stop, true);
      await settle();
      expect(focused()).toBe("c");
    });

    it.each(CHANGES)("but not if the item was %s before", async (_, change) => {
      const { focus } = setup({}, INSIDE);
      focus.move($("#b"));
      change($("#b"));
      $("#b").blur();
      await settle();
      expect(focused()).toBe("c");
    });

    it("but not if the item is moved or removed, which some browsers tell as a blur", async () => {
      for (const [change, expected] of [
        [() => $("#b").remove(), "c"],
        [() => $("#list").append($("#b")), "c"],
      ] as const) {
        const { focus } = setup({}, INSIDE);
        focus.move($("#b"));
        $("#b").blur();
        change();
        $("#b")?.setAttribute("disabled", "");
        await settle();
        expect(focused()).toBe(expected);
      }
    });
  });

  describe("with a list inside an item", () => {
    const INNER = `<u id="p" tabindex="-1"></u><u id="q" tabindex="-1"></u><u id="r" tabindex="-1"></u>`;
    const values = (item: HTMLElement) => item.dataset.value ?? item.id;

    /** The outer list connects first, so its observer runs first too. */
    function setupNested() {
      setup({}, `<i id="a"></i><i id="b"><span id="inner">${INNER}</span></i>`);
      const root = $("#inner");
      const items = () => Array.from(root.querySelectorAll<HTMLElement>("u"));
      const inner = new ListFocus({
        list: { root, items, orientation: () => "both" },
        mode: () => "tab-stop",
        itemValue: values,
      });
      lists.push(inner);
      inner.connect();
      inner.move($("#q"));
      return root;
    }

    it.each([
      ["removed", "r", () => $("#q").remove()],
      ["moved", "q", (root: HTMLElement) => root.append($("#q"))],
      [
        "rendered again",
        "new",
        (root: HTMLElement) =>
          (root.innerHTML = INNER.replace(`id="q"`, `id="new" data-value="q"`)),
      ],
    ])("leaves it to that list when its item is %s", async (_, expected, change) => {
      const ways = [true, false].flatMap((isSent) =>
        [true, false].flatMap((isFirst) =>
          [true, false].map((isEnabled) => ({ isSent, isFirst, isEnabled })),
        ),
      );
      // Without the event of the removal too, which not every browser sends.
      for (const { isSent, isFirst, isEnabled } of ways) {
        const root = setupNested();
        if (!isEnabled) {
          $("#b").setAttribute("disabled", "");
          await settle();
        }
        const stop = (event: Event) => event.stopImmediatePropagation();
        if (!isSent) window.addEventListener("focusout", stop, true);
        if (!isFirst) $("#p").className = "x";
        change(root);
        await settle();
        window.removeEventListener("focusout", stop, true);
        const way = `event: ${isSent}, first: ${isFirst}, enabled: ${isEnabled}`;
        expect(focused(), way).toBe(expected);
      }
    });
  });

  describe("with the item out of view", () => {
    let report: (isIntersecting: boolean) => void;
    const observed = new Set<Element>();

    beforeEach(() => {
      observed.clear();
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: (records: { isIntersecting: boolean }[]) => void) {
            report = (isIntersecting) => callback([{ isIntersecting }]);
          }
          observe = (element: Element) => observed.add(element);
          disconnect = () => observed.clear();
        },
      );
    });
    afterEach(() => void vi.unstubAllGlobals());

    it.each([true, false])("scrolls to the next one only if it was in view: %s", async (isIn) => {
      const { focus } = setup({ fallback: () => $("#after") });
      const scrolls: unknown[] = [];
      vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, o) {
        scrolls.push([this.id, !o?.preventScroll]);
        nativeFocus.call(this);
      });
      focus.move($("#b"));
      expect([...observed]).toEqual([$("#b")]);
      report(isIn);
      $("#b").remove();
      await settle();
      // The observer has not told about the new one yet.
      $("#c").remove();
      await settle();
      expect(scrolls).toEqual([
        ["b", true],
        ["c", isIn],
        ["d", isIn],
      ]);
      expect([...observed]).toEqual([$("#d")]);
      focus.disconnect();
      expect([...observed]).toEqual([]);
    });

    it("scrolls again after the user goes to another one", async () => {
      const { focus } = setup();
      focus.move($("#a"));
      report(false);
      focus.move($("#b"));
      expect([...observed]).toEqual([$("#b")]);
      const scrolls = vi.spyOn($("#c"), "focus");
      $("#b").remove();
      await settle();
      expect(scrolls).toHaveBeenCalledWith({ preventScroll: false });
    });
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

it("forgets the focused item with disconnect()", async () => {
  const { focus, root } = setup();
  focus.move($("#b"));
  focus.disconnect();
  root.remove();
  $("#before").focus();
  $("#before").blur();
  root.querySelector("#b")!.remove();
  document.body.append(root);
  focus.connect();
  focus.sync();
  await settle();
  expect(focused()).toBe("body");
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
