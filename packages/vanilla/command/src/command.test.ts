import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type {
  CommandFilter,
  HeadlessCommand,
  HeadlessCommandInput,
  HeadlessCommandItem,
  HeadlessCommandList,
} from "./index.js";

const ITEMS = `
  <hp-command-item>New File</hp-command-item>
  <hp-command-item>Open File</hp-command-item>
  <hp-command-item disabled>Save</hp-command-item>
  <hp-command-item>Close</hp-command-item>`;

const nextFrame = () => new Promise(requestAnimationFrame);

function palette(attributes = "", items = ITEMS, input = "") {
  return `<hp-command ${attributes}>
    <hp-command-input>${input}</hp-command-input>
    <hp-command-list>${items}</hp-command-list>
  </hp-command>`;
}

function mount(html = palette()) {
  // Connected as a whole tree, like frameworks do. Assigning body.innerHTML in happy-dom connects
  // every element before its children exist.
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  const root = document.querySelector<HeadlessCommand>("hp-command")!;
  const input = root.querySelector("input")!;
  const list = root.querySelector<HeadlessCommandList>("hp-command-list")!;
  const items = [...root.querySelectorAll<HeadlessCommandItem>("hp-command-item")];
  const highlights: string[] = [];
  const selections: string[] = [];
  root.addEventListener("hp-highlight", (e) => highlights.push((e as CustomEvent).detail.value));
  root.addEventListener("hp-select", (e) => selections.push((e as CustomEvent).detail.value));

  return {
    root,
    input,
    list,
    items,
    highlights,
    selections,
    type(text: string) {
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    },
    press(key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent("keydown", {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      input.dispatchEvent(event);
      return event;
    },
    visible: () => items.filter((i) => !i.hasAttribute("data-hidden")).map((i) => i.value),
    active: () => items.filter((i) => i.dataset.state === "active").map((i) => i.value),
  };
}

function pointerMove(target: Element, screenX: number, screenY: number) {
  target.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, screenX, screenY }));
}

let scrollIntoView: ReturnType<typeof vi.fn>;

beforeEach(() => {
  scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as Element["scrollIntoView"];
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-command", () => {
  describe("ARIA", () => {
    it("exposes the input as a combobox that controls the list", () => {
      const { input, list } = mount();
      expect(input.getAttribute("role")).toBe("combobox");
      expect(input.getAttribute("aria-autocomplete")).toBe("list");
      expect(input.getAttribute("autocomplete")).toBe("off");
      expect(input.getAttribute("aria-expanded")).toBe("true");
      expect(list.getAttribute("role")).toBe("listbox");
      expect(list.id).not.toBe("");
      expect(input.getAttribute("aria-controls")).toBe(list.id);
    });

    it("marks only the active option as selected", () => {
      const { input, items } = mount();
      expect(items.map((item) => item.getAttribute("role"))).toEqual(items.map(() => "option"));
      expect(new Set(items.map((item) => item.id).filter(Boolean)).size).toBe(4);
      expect(items.map((item) => item.getAttribute("aria-selected"))).toEqual([
        "true",
        "false",
        "false",
        "false",
      ]);
      expect(items.map((item) => item.dataset.state)).toEqual([
        "active",
        "inactive",
        "inactive",
        "inactive",
      ]);
      expect(input.getAttribute("aria-activedescendant")).toBe(items[0].id);
      expect(items.map((item) => item.getAttribute("aria-disabled"))).toEqual([
        null,
        null,
        "true",
        null,
      ]);
    });

    it("keeps ids set by the consumer", () => {
      const { input, list, items } = mount(`<hp-command><hp-command-input></hp-command-input>
        <hp-command-list id="results"><hp-command-item id="one">One</hp-command-item></hp-command-list>
      </hp-command>`);
      expect(input.getAttribute("aria-controls")).toBe("results");
      expect(list.id).toBe("results");
      expect(items[0].id).toBe("one");
      expect(input.getAttribute("aria-activedescendant")).toBe("one");
    });

    it("names every part in data-hp-component", () => {
      const { root } = mount();
      for (const part of [root, ...root.querySelectorAll("*")]) {
        const tag = part.localName;
        if (!tag.startsWith("hp-")) continue;
        expect(part.getAttribute("data-hp-component")).toBe(tag.replace("hp-", ""));
      }
    });

    it("marks the list as busy while loading", async () => {
      const { root, list } = mount();
      expect(list.hasAttribute("aria-busy")).toBe(false);
      root.loading = true;
      expect(list.getAttribute("aria-busy")).toBe("true");
      await root.updateComplete;
      expect(root.hasAttribute("loading")).toBe(true);
      root.removeAttribute("loading");
      expect(root.loading).toBe(false);
      expect(list.hasAttribute("aria-busy")).toBe(false);
    });
  });

  describe("input", () => {
    it("creates a single native input when there is none", async () => {
      const { root, input } = mount();
      await nextFrame();
      const part = root.querySelector<HeadlessCommandInput>("hp-command-input")!;
      expect(root.querySelectorAll("input").length).toBe(1);
      expect(part.nativeInput).toBe(input);
      expect(input.type).toBe("text");
    });

    it("adopts the consumer's input and its initial value", async () => {
      const { root, visible } = mount(palette("", ITEMS, `<input type="search" value="cl">`));
      await nextFrame();
      const part = root.querySelector<HeadlessCommandInput>("hp-command-input")!;
      expect(root.querySelectorAll("input").length).toBe(1);
      expect(part.nativeInput!.type).toBe("search");
      expect(root.search).toBe("cl");
      expect(visible()).toEqual(["Close"]);
    });

    it("gives way to a consumer input that is inserted right after connecting", async () => {
      const { root } = mount();
      const part = root.querySelector<HeadlessCommandInput>("hp-command-input")!;
      const own = document.createElement("input");
      part.append(own);
      await nextFrame();
      expect([...root.querySelectorAll("input")]).toEqual([own]);
      expect(part.nativeInput).toBe(own);
      expect(own.getAttribute("role")).toBe("combobox");
    });
  });

  it("follows an input that is replaced later", async () => {
    const { root, visible } = mount(palette("", ITEMS, "<input>"));
    await nextFrame();
    const input = document.createElement("input");
    root.querySelector("input")!.replaceWith(input);
    input.value = "cl";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(visible()).toEqual(["Close"]);
    expect(input.value).toBe("cl");
    expect(input.getAttribute("role")).toBe("combobox");
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(root.value).toBe("Close");
  });

  describe("label", () => {
    it("names the input and the list", () => {
      const { root, input, list } = mount(palette(`label="Commands"`));
      expect(input.getAttribute("aria-label")).toBe("Commands");
      expect(list.getAttribute("aria-label")).toBe("Commands");
      root.label = "Actions";
      expect(input.getAttribute("aria-label")).toBe("Actions");
      expect(list.getAttribute("aria-label")).toBe("Actions");
      root.label = "";
      expect(input.hasAttribute("aria-label")).toBe(false);
      expect(list.hasAttribute("aria-label")).toBe(false);
    });

    it("does not replace aria-label or aria-labelledby", () => {
      const { root, input, list } = mount(`<hp-command label="Commands">
        <hp-command-input><input aria-label="Mine"></hp-command-input>
        <hp-command-list aria-labelledby="title">${ITEMS}</hp-command-list>
      </hp-command>`);
      root.label = "Other";
      expect(input.getAttribute("aria-label")).toBe("Mine");
      expect(list.hasAttribute("aria-label")).toBe(false);
    });

    it("does not replace an associated label", async () => {
      const { input, list } = mount(
        `<label for="query">Search</label>${palette(`label="Commands"`, ITEMS, `<input id="query">`)}`,
      );
      await nextFrame();
      expect(input.hasAttribute("aria-label")).toBe(false);
      expect(list.getAttribute("aria-label")).toBe("Commands");
    });
  });

  describe("initial state", () => {
    it("activates the first enabled item without emitting", async () => {
      const onHighlight = vi.fn();
      document.addEventListener("hp-highlight", onHighlight);
      const { root, active } = mount(
        palette("", `<hp-command-item disabled>Off</hp-command-item>${ITEMS}`),
      );
      expect(root.value).toBe("New File");
      expect(active()).toEqual(["New File"]);
      await nextFrame();
      expect(active()).toEqual(["New File"]);
      expect(onHighlight).not.toHaveBeenCalled();
      expect(scrollIntoView).not.toHaveBeenCalled();
      document.removeEventListener("hp-highlight", onHighlight);
    });

    it("activates the item of the value attribute", async () => {
      const { root, active, highlights } = mount(palette(`value="Close"`));
      expect(active()).toEqual(["Close"]);
      await nextFrame();
      expect(root.value).toBe("Close");
      expect(highlights).toEqual([]);
    });

    it("activates a value set before connecting", () => {
      const root = document.createElement("hp-command") as HeadlessCommand;
      root.value = "Open File";
      root.innerHTML = `<hp-command-input></hp-command-input>
        <hp-command-list>${ITEMS}</hp-command-list>`;
      expect(root.value).toBe("");
      document.body.append(root);
      expect(root.value).toBe("Open File");
    });

    it("activates the initial value when the items arrive before the first frame", async () => {
      const { root, list } = mount(palette(`value="Close"`, ""));
      expect(root.value).toBe("");
      list.innerHTML = ITEMS;
      await nextFrame();
      expect(root.value).toBe("Close");
    });

    it("is ready after a frame when the elements connect before their children", async () => {
      document.body.innerHTML = palette(`value="Close"`, ITEMS, `<input id="own">`);
      await nextFrame();
      const root = document.querySelector<HeadlessCommand>("hp-command")!;
      expect(root.value).toBe("Close");
      expect([...root.querySelectorAll("input")].map((input) => input.id)).toEqual(["own"]);
      expect(root.querySelector("input")!.getAttribute("role")).toBe("combobox");
    });

    it("does not reflect value", async () => {
      const { root, press } = mount(palette(`value="Close"`));
      press("Home");
      await root.updateComplete;
      expect(root.value).toBe("New File");
      expect(root.getAttribute("value")).toBe("Close");
    });
  });

  describe("value", () => {
    it("activates the matching enabled item and ignores the others", () => {
      const { root, active } = mount();
      root.value = "Close";
      expect(active()).toEqual(["Close"]);
      root.value = "Save";
      expect(active()).toEqual(["Close"]);
      root.value = "missing";
      expect(root.value).toBe("Close");
    });
  });

  describe("filtering", () => {
    it("hides the items that do not match and activates the best one", () => {
      const { type, visible, active, items, input } = mount();
      type("cl");
      expect(visible()).toEqual(["Close"]);
      expect(active()).toEqual(["Close"]);
      expect(input.getAttribute("aria-activedescendant")).toBe(items[3].id);
    });

    it("has no active item when nothing matches", () => {
      const { root, type, visible, active, input } = mount();
      type("zzz");
      expect(visible()).toEqual([]);
      expect(active()).toEqual([]);
      expect(root.value).toBe("");
      expect(input.hasAttribute("aria-activedescendant")).toBe(false);
      expect(input.getAttribute("aria-expanded")).toBe("false");
    });

    it("shows everything again when the query is cleared", () => {
      const { type, visible, active, input } = mount();
      type("cl");
      type("");
      expect(visible()).toEqual(["New File", "Open File", "Save", "Close"]);
      expect(active()).toEqual(["New File"]);
      expect(input.getAttribute("aria-expanded")).toBe("true");
    });

    it("keeps a disabled match visible but not active", () => {
      const { root, type, visible, input } = mount();
      type("save");
      expect(visible()).toEqual(["Save"]);
      expect(root.value).toBe("");
      expect(input.getAttribute("aria-expanded")).toBe("true");
    });

    it("activates the best score and keeps the DOM order", () => {
      const { list, items, type, active } = mount(
        palette(
          "",
          `<hp-command-item>Reset</hp-command-item><hp-command-item>Settings</hp-command-item>`,
        ),
      );
      type("set");
      expect(active()).toEqual(["Settings"]);
      expect([...list.children]).toEqual(items);
    });

    it("keeps the active item when only outer whitespace changes", () => {
      const { type, press, active } = mount();
      type("file");
      press("ArrowDown");
      expect(active()).toEqual(["Open File"]);
      type("file ");
      expect(active()).toEqual(["Open File"]);
    });
  });

  describe("filter", () => {
    it("exact requires a substring", () => {
      const { root, type, visible } = mount(palette(`filter="exact"`));
      expect(root.filter).toBe("exact");
      type("nf");
      expect(visible()).toEqual([]);
      type("w f");
      expect(visible()).toEqual(["New File"]);
    });

    it("none shows everything and activates the first enabled item", () => {
      const { type, press, visible, active } = mount(palette(`filter="none"`));
      press("End");
      type("zzz");
      expect(visible().length).toBe(4);
      expect(active()).toEqual(["New File"]);
    });

    it("accepts a function", () => {
      const { root, items, type, visible, active } = mount(
        palette(
          "",
          `<hp-command-item>  One
             Two </hp-command-item>
           <hp-command-item>False</hp-command-item>
           <hp-command-item>Zero</hp-command-item>
           <hp-command-item>Best</hp-command-item>`,
        ),
      );
      const results: Record<string, number | boolean> = {
        "One Two": true,
        False: false,
        Zero: 0,
        Best: 5,
      };
      const filter = vi.fn<Exclude<CommandFilter, string>>((text) => results[text]);
      root.filter = filter;
      expect(root.filter).toBe(filter);
      expect(filter).not.toHaveBeenCalled();
      type("  My Query ");
      expect(filter.mock.calls).toEqual([
        ["One Two", "My Query", items[0]],
        ["False", "My Query", items[1]],
        ["Zero", "My Query", items[2]],
        ["Best", "My Query", items[3]],
      ]);
      expect(visible()).toEqual(["One Two", "Best"]);
      expect(active()).toEqual(["Best"]);
      filter.mockClear();
      type("   ");
      expect(filter).not.toHaveBeenCalled();
      expect(visible().length).toBe(4);
    });

    it("filters again when it changes", () => {
      const { root, type, visible } = mount();
      type("nwf");
      expect(visible()).toEqual(["New File"]);
      root.filter = "exact";
      expect(visible()).toEqual([]);
      root.setAttribute("filter", "none");
      expect(visible().length).toBe(4);
    });

    // React creates a new inline function on every render.
    it("keeps the active item when one function replaces another", () => {
      const { root, type, press, active } = mount();
      root.filter = () => true;
      type("x");
      press("ArrowDown");
      expect(active()).toEqual(["Open File"]);
      root.filter = () => true;
      expect(active()).toEqual(["Open File"]);
    });

    it("falls back to fuzzy for unknown names", () => {
      const { root } = mount(palette(`filter="other"`));
      expect(root.filter).toBe("fuzzy");
      root.filter = "exact";
      root.filter = "toString" as CommandFilter;
      expect(root.filter).toBe("fuzzy");
    });
  });

  describe("keyboard", () => {
    it("moves through visible, enabled items and wraps", () => {
      const { root, press, type } = mount();
      const visit = (key: string, times: number) =>
        Array.from({ length: times }, () => {
          expect(press(key).defaultPrevented).toBe(true);
          return root.value;
        });
      expect(visit("ArrowDown", 3)).toEqual(["Open File", "Close", "New File"]);
      expect(visit("ArrowUp", 3)).toEqual(["Close", "Open File", "New File"]);
      type("file");
      expect(visit("ArrowDown", 2)).toEqual(["Open File", "New File"]);
    });

    it.each([
      ["attribute", () => mount(palette(`loop="false"`))],
      [
        "property",
        () => {
          const mounted = mount();
          mounted.root.loop = false;
          return mounted;
        },
      ],
    ])("stops at the ends when loop is off by %s", (_, setup) => {
      const { root, press, highlights } = setup();
      expect(root.loop).toBe(false);
      expect(press("ArrowUp").defaultPrevented).toBe(true);
      expect(root.value).toBe("New File");
      press("End");
      press("ArrowDown");
      expect(root.value).toBe("Close");
      expect(highlights).toEqual(["Close"]);
    });

    it("loops by default and with any attribute value other than false", () => {
      const { root } = mount();
      expect(root.loop).toBe(true);
      root.setAttribute("loop", "false");
      expect(root.loop).toBe(false);
      root.setAttribute("loop", "");
      expect(root.loop).toBe(true);
      root.setAttribute("loop", "false");
      root.removeAttribute("loop");
      expect(root.loop).toBe(true);
    });

    it("goes to the first and last item with Home and End", () => {
      const { root, press } = mount();
      expect(press("End").defaultPrevented).toBe(true);
      expect(root.value).toBe("Close");
      expect(press("Home").defaultPrevented).toBe(true);
      expect(root.value).toBe("New File");
    });

    it.each([
      ["Home", { shiftKey: true }],
      ["ArrowDown", { ctrlKey: true }],
      ["ArrowDown", { altKey: true }],
      ["ArrowDown", { metaKey: true }],
      ["ArrowDown", { isComposing: true }],
    ])("ignores %s with %j", (key, init) => {
      const { root, press } = mount();
      root.value = "Open File";
      expect(press(key, init).defaultPrevented).toBe(false);
      expect(root.value).toBe("Open File");
    });

    it("lets Escape through", () => {
      const onKeydown = vi.fn();
      document.body.addEventListener("keydown", onKeydown, { once: true });
      const { press } = mount();
      expect(press("Escape").defaultPrevented).toBe(false);
      expect(onKeydown).toHaveBeenCalledOnce();
    });

    it("ignores keys from other controls and keys the consumer handled", () => {
      const { root, input, press, selections } = mount(
        `<hp-command><hp-command-input></hp-command-input>
          <hp-command-list>${ITEMS}</hp-command-list><button>Help</button></hp-command>`,
      );
      root
        .querySelector("button")!
        .dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      input.addEventListener("keydown", (event) => event.preventDefault());
      press("Enter");
      press("ArrowDown");
      expect(selections).toEqual([]);
      expect(root.value).toBe("New File");
    });
  });

  describe("execution", () => {
    it("selects the active item with Enter", () => {
      const { root, press, selections } = mount();
      const onSelect = vi.fn();
      root.addEventListener("hp-select", onSelect);
      press("ArrowDown");
      expect(press("Enter").defaultPrevented).toBe(true);
      expect(selections).toEqual(["Open File"]);
      expect(onSelect.mock.calls[0][0].target).toBe(root);
    });

    it("selects an item with a click, also on its children", () => {
      const { items, selections } = mount(
        palette(
          "",
          `<hp-command-item value="a">A</hp-command-item>
           <hp-command-item value="b"><b>B</b></hp-command-item>`,
        ),
      );
      items[0].click();
      items[1].querySelector("b")!.click();
      expect(selections).toEqual(["a", "b"]);
    });

    it("emits nothing while composing, without an active item or on a disabled one", () => {
      const { items, press, type, selections } = mount();
      expect(press("Enter", { isComposing: true }).defaultPrevented).toBe(false);
      items[2].click();
      type("zzz");
      press("Enter");
      expect(selections).toEqual([]);
    });
  });

  describe("pointer", () => {
    it("activates the enabled item under the pointer without scrolling", () => {
      const { root, items, highlights } = mount();
      pointerMove(items[1], 1, 1);
      expect(root.value).toBe("Open File");
      pointerMove(items[2], 2, 2);
      expect(root.value).toBe("Open File");
      expect(highlights).toEqual(["Open File"]);
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("ignores moves that come from scrolling under a still pointer", () => {
      const { root, items, press } = mount();
      pointerMove(items[0], 5, 5);
      press("ArrowDown");
      pointerMove(items[0], 5, 5);
      expect(root.value).toBe("Open File");
      pointerMove(items[0], 5, 6);
      expect(root.value).toBe("New File");
    });

    it("keeps the focus in the input when an item is pressed", () => {
      const { items, input } = mount();
      const press = (target: Element) => {
        const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };
      expect(press(items[0])).toBe(true);
      expect(press(items[2])).toBe(true);
      expect(press(input)).toBe(false);
    });
  });

  describe("hp-highlight", () => {
    it("is emitted once per change by typing, keys or pointer", () => {
      const { items, type, press, highlights } = mount();
      press("ArrowDown");
      pointerMove(items[3], 1, 1);
      type("new");
      type("zzz");
      expect(highlights).toEqual(["Open File", "Close", "New File", ""]);
    });

    it("is not emitted when the active item stays the same", () => {
      const { items, type, press, highlights } = mount();
      type("w");
      type("we");
      press("ArrowDown");
      press("Home");
      pointerMove(items[0], 1, 1);
      expect(highlights).toEqual([]);
    });

    it("is not emitted by assigning properties", () => {
      const { root, highlights } = mount();
      root.value = "Close";
      root.search = "open";
      root.filter = "none";
      expect(highlights).toEqual([]);
    });
  });

  describe("search", () => {
    it("reads what was typed", () => {
      const { root, type } = mount();
      type(" New ");
      expect(root.search).toBe(" New ");
    });

    it("updates the input and filters", () => {
      const { root, input, visible, active } = mount();
      root.search = "cl";
      expect(input.value).toBe("cl");
      expect(visible()).toEqual(["Close"]);
      expect(active()).toEqual(["Close"]);
    });

    it("applies when it is set before connecting", () => {
      const root = document.createElement("hp-command") as HeadlessCommand;
      root.search = "cl";
      root.innerHTML = `<hp-command-input></hp-command-input>
        <hp-command-list>${ITEMS}</hp-command-list>`;
      document.body.append(root);
      expect(root.querySelector("input")!.value).toBe("cl");
      expect(root.value).toBe("Close");
    });

    it("resets the active item when it is emptied, even without a query", () => {
      const { root, press } = mount();
      press("End");
      root.search = "";
      expect(root.value).toBe("New File");
    });
  });

  describe("duplicated values", () => {
    const duplicated = `<hp-command-item value="x">X1</hp-command-item>
      <hp-command-item value="x">X2</hp-command-item>
      <hp-command-item value="y">Y</hp-command-item>`;

    it("navigates them one by one", () => {
      const { root, press } = mount(palette("", duplicated));
      press("ArrowDown");
      press("ArrowDown");
      expect(root.value).toBe("y");
    });

    it("keeps the active one when its value is assigned back", () => {
      const { root, press } = mount(palette("", duplicated));
      root.addEventListener("hp-highlight", () => (root.value = String(root.value)));
      press("ArrowDown");
      press("ArrowDown");
      expect(root.value).toBe("y");
    });
  });

  describe("scrolling", () => {
    it("keeps the active item in view for keys and typing", () => {
      const { items, press, type } = mount();
      press("ArrowDown");
      expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest" });
      expect(scrollIntoView.mock.contexts.at(-1)).toBe(items[1]);
      type("cl");
      expect(scrollIntoView.mock.contexts.at(-1)).toBe(items[3]);
    });

    it("works without scrollIntoView", () => {
      const { root, items, press } = mount();
      for (const item of items) Object.assign(item, { scrollIntoView: undefined });
      expect(() => press("ArrowDown")).not.toThrow();
      expect(root.value).toBe("Open File");
    });
  });

  it("ignores the parts of a nested palette", () => {
    const { root, input, list, selections } = mount(
      `<hp-command><hp-command-input></hp-command-input><hp-command-list>
        <hp-command-item>Outer</hp-command-item></hp-command-list>
        <hp-command id="inner"><hp-command-input></hp-command-input><hp-command-list>
        <hp-command-item>Inner</hp-command-item></hp-command-list></hp-command></hp-command>`,
    );
    const inner = document.querySelector<HeadlessCommand>("#inner")!;
    expect([root.value, inner.value]).toEqual(["Outer", "Inner"]);
    const onOuter = vi.fn();
    root.addEventListener("hp-select", (event) => onOuter(event.target));
    inner.querySelector<HTMLElement>("hp-command-item")!.click();
    expect(onOuter.mock.calls).toEqual([[inner]]);
    expect(selections).toEqual(["Inner"]);
    input.value = "zzz";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect([root.value, inner.value]).toEqual(["", "Inner"]);
    expect(list.querySelector("[data-hidden]")).not.toBeNull();
    expect(inner.querySelector("[data-hidden]")).toBeNull();
  });

  it("applies a value set while it is detached", async () => {
    const { root } = mount();
    await nextFrame();
    root.remove();
    root.value = "Close";
    document.body.append(root);
    expect(root.value).toBe("Close");
  });

  it("keeps working after it is moved", () => {
    const { root, press, highlights, selections } = mount();
    press("ArrowDown");
    root.remove();
    document.body.append(root);
    expect(root.value).toBe("Open File");
    press("ArrowDown");
    press("Enter");
    expect(highlights).toEqual(["Open File", "Close"]);
    expect(selections).toEqual(["Close"]);
    expect(root.querySelectorAll("input").length).toBe(1);
  });
});

describe("hp-command-item", () => {
  it("falls back to its text without reflecting it", async () => {
    const { items } = mount(palette("", `<hp-command-item>  New\n  File </hp-command-item>`));
    const [item] = items;
    expect(item.value).toBe("New File");
    await item.updateComplete;
    expect(item.hasAttribute("value")).toBe(false);
    item.value = "new";
    expect(item.getAttribute("value")).toBe("new");
    item.removeAttribute("value");
    expect(item.value).toBe("New File");
    item.value = "new";
    item.value = null as unknown as string;
    await item.updateComplete;
    expect(item.hasAttribute("value")).toBe(false);
    expect(item.value).toBe("New File");
  });

  it("accepts properties set before it is appended", async () => {
    const item = document.createElement("hp-command-item") as HeadlessCommandItem;
    item.value = "first";
    item.disabled = true;
    item.textContent = "First";
    const { root, list, press } = mount(palette("", `<hp-command-item>Second</hp-command-item>`));
    list.prepend(item);
    await nextFrame();
    expect(item.getAttribute("value")).toBe("first");
    expect(item.hasAttribute("disabled")).toBe(true);
    expect(item.getAttribute("aria-disabled")).toBe("true");
    press("Home");
    expect(root.value).toBe("Second");
  });
});
