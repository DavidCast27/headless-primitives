/// <reference types="vite/client" />
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import baseCss from "@headless-primitives/utils/base.css?raw";
import "./index.js";
import type {
  CommandFilter,
  HeadlessCommand,
  HeadlessCommandGroup,
  HeadlessCommandInput,
  HeadlessCommandItem,
  HeadlessCommandList,
} from "./index.js";

const ITEMS = `
  <hp-command-item>New File</hp-command-item>
  <hp-command-item>Open File</hp-command-item>
  <hp-command-item disabled>Save</hp-command-item>
  <hp-command-item>Close</hp-command-item>`;

const GROUPS = `
  <hp-command-group label="Files">
    <hp-command-item>New File</hp-command-item>
    <hp-command-item>Open File</hp-command-item>
  </hp-command-group>
  <hp-command-separator></hp-command-separator>
  <hp-command-group label="Window"><hp-command-item>Close</hp-command-item></hp-command-group>`;

const nextFrame = () => new Promise(requestAnimationFrame);

/** happy-dom delivers mutations in a frame, and Lit reflects properties before that. */
async function flush() {
  await nextFrame();
  await nextFrame();
}

function createItem(text: string, value?: string) {
  const item = document.createElement("hp-command-item") as HeadlessCommandItem;
  item.textContent = text;
  if (value !== undefined) item.value = value;
  return item;
}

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

    it("keeps the list out of the tab order unless the consumer sets a tabindex", async () => {
      const { root, list } = mount(
        palette(
          "",
          `${ITEMS}<hp-command id="inner">
          <hp-command-list tabindex="0"></hp-command-list></hp-command>`,
        ),
      );
      const inner = root.querySelector("#inner hp-command-list")!;
      expect(list.getAttribute("tabindex")).toBe("-1");
      expect(inner.getAttribute("tabindex")).toBe("0");
      list.setAttribute("tabindex", "0");
      root.label = "Commands";
      await flush();
      expect(list.getAttribute("tabindex")).toBe("0");
      expect(inner.getAttribute("tabindex")).toBe("0");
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
        <hp-command-list id="results"><hp-command-item id="hp-command-item-1">One</hp-command-item>
        </hp-command-list>
      </hp-command>`);
      expect(input.getAttribute("aria-controls")).toBe("results");
      expect(list.id).toBe("results");
      expect(items[0].id).toBe("hp-command-item-1");
      expect(input.getAttribute("aria-activedescendant")).toBe("hp-command-item-1");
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
    const { root, visible, selections } = mount(palette("", ITEMS, "<input>"));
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
    expect(selections).toEqual(["Close"]);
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

    // Frameworks bind numbers as properties.
    it("accepts numbers, also 0, like the value of an item", () => {
      const items = ["a", "0", "2"].map((v) => `<hp-command-item value="${v}">I</hp-command-item>`);
      const { root } = mount(palette("", items.join("")));
      for (const value of [2, 0]) {
        root.value = value as unknown as string;
        expect(root.value).toBe(String(value));
      }
    });

    it.each([null, undefined, ""])("takes %j as no request", async (value) => {
      const { root, list } = mount(palette(`value="late"`));
      await flush();
      root.value = value as unknown as string;
      const names = ["late", "null", "undefined"];
      list.append(...names.map((name) => createItem(name)));
      await flush();
      expect(root.value).toBe("New File");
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

    it("does not select an active item that was disabled a moment ago", () => {
      const { items, press, selections } = mount();
      items[0].disabled = true;
      expect(press("Enter").defaultPrevented).toBe(true);
      items[0].click();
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

    it("does not sync again over the active item", () => {
      const { root, items } = mount();
      pointerMove(items[1], 1, 1);
      const sync = vi.spyOn(root as never, "_sync");
      pointerMove(items[1], 2, 2);
      pointerMove(items[1], 3, 3);
      expect(sync).not.toHaveBeenCalled();
    });

    describe("focus", () => {
      const press = (target: Element) => {
        const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event.defaultPrevented;
      };

      it("stays in the input when any part of the list is pressed", () => {
        const { root, input, list, items } = mount(
          palette("", `${GROUPS}<hp-command-item disabled><button>Off</button></hp-command-item>`),
        );
        expect(items.map(press)).toEqual(items.map(() => true));
        expect(press(items[3].querySelector("button")!)).toBe(true);
        expect(press(root.querySelector("[data-hp-command-group-heading]")!)).toBe(true);
        expect(press(root.querySelector("hp-command-separator")!)).toBe(true);
        expect(press(list)).toBe(true);
        expect(press(input)).toBe(false);
        expect(press(root)).toBe(false);
      });

      it.each([
        "<input>",
        "<textarea></textarea>",
        "<select></select>",
        "<button><b>Clear</b></button>",
        `<a href="#help">Help</a>`,
        `<div contenteditable><p>Note</p></div>`,
      ])("can move to a control of the consumer in the list: %s", (html) => {
        const { list } = mount(palette("", `${ITEMS}<div id="extra">${html}</div>`));
        const control = list.querySelector("#extra")!.firstElementChild!;
        expect(press(control)).toBe(false);
        expect(press(control.firstElementChild ?? control)).toBe(false);
      });

      it("is not kept by text that is not editable or by a control around the palette", () => {
        const { list } = mount(
          `<div contenteditable>${palette("", `<p contenteditable="false">Note</p>`)}</div>`,
        );
        expect(press(list)).toBe(true);
        expect(press(list.querySelector("p")!)).toBe(true);
      });

      it("is handled by a nested palette on its own", () => {
        const { list } = mount(
          palette("", `${ITEMS}<hp-command id="inner"><p>Text</p></hp-command>`),
        );
        expect(press(list.querySelector("#inner p")!)).toBe(false);
        list.querySelector("#inner")!.innerHTML = "<hp-command-list></hp-command-list>";
        expect(press(list.querySelector("#inner hp-command-list")!)).toBe(true);
      });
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

    it("wins over the text of an input that replaced the last one", async () => {
      const { root, visible } = mount(palette("", ITEMS, "<input>"));
      await flush();
      const input = document.createElement("input");
      input.value = "cl";
      root.querySelector("input")!.replaceWith(input);
      root.search = "";
      expect(input.value).toBe("");
      expect(root.search).toBe("");
      expect(visible().length).toBe(4);
      await flush();
      expect(root.search).toBe("");
    });

    it("wins over a prefilled input when it is emptied before connecting", async () => {
      const root = document.createElement("hp-command") as HeadlessCommand;
      root.search = "";
      root.innerHTML = `<hp-command-input><input value="cl"></hp-command-input>
        <hp-command-list>${ITEMS}</hp-command-list>`;
      document.body.append(root);
      await flush();
      expect(root.querySelector("input")!.value).toBe("");
      expect(root.search).toBe("");
      expect(root.value).toBe("New File");
    });

    it("leaves alone a text written to the input without an event", () => {
      const { root, input } = mount();
      root.search = "";
      input.value = "draft";
      root.label = "Commands";
      expect(input.value).toBe("draft");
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

    // Scrolling moves the page too, to a palette that nobody may be using.
    it("waits for the focus to show the changes made by code", async () => {
      const { root, input, list, items } = mount();
      await flush();
      root.value = "Close";
      list.replaceChildren(...["A", "B"].map((text) => createItem(text)), items[3]);
      root.value = "B";
      await flush();
      expect(root.value).toBe("B");
      expect(scrollIntoView).not.toHaveBeenCalled();

      input.focus();
      expect(scrollIntoView.mock.contexts).toEqual([list.children[1]]);
      input.blur();
      input.focus();
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });

    it("shows an initial value on the first focus", async () => {
      const { input, items } = mount(palette(`value="Close"`));
      await flush();
      expect(scrollIntoView).not.toHaveBeenCalled();
      input.focus();
      expect(scrollIntoView.mock.contexts).toEqual([items[3]]);
    });

    it("follows the active item when the visible items before it change", async () => {
      const { root, input, list, items } = mount(palette(`value="Close"`));
      await flush();
      input.focus();
      const shown = () => scrollIntoView.mock.contexts;
      scrollIntoView.mockClear();
      list.prepend(createItem("Remote"));
      await flush();
      expect(shown()).toEqual([items[3]]);
      list.append(items[0]); // Same items in another order
      await flush();
      expect(shown()).toEqual([items[3], items[3]]);
      list.prepend(createItem("Assigned"));
      root.loading = true;
      expect(shown().length).toBe(3);
      await flush();
      expect(shown().length).toBe(3);

      input.blur();
      list.prepend(createItem("Unfocused"));
      await flush();
      expect(shown().length).toBe(3);
      input.focus();
      expect(shown().length).toBe(4);
      expect(root.value).toBe("Close");
    });

    it("does not jump back when the items after the active one change", async () => {
      const { root, input, list, items } = mount();
      await flush();
      input.focus();
      root.value = "Open File";
      scrollIntoView.mockClear();
      list.append(createItem("More"));
      await flush();
      list.append(createItem("Even more"), items[3]);
      root.loading = true;
      items[2].remove();
      await flush();
      input.blur();
      list.append(createItem("Last"));
      await flush();
      input.focus();
      expect(scrollIntoView).not.toHaveBeenCalled();
      expect(root.value).toBe("Open File");
      items[0].remove();
      await flush();
      expect(scrollIntoView.mock.contexts).toEqual([items[1]]);
    });

    it("does not undo a manual scroll for changes that keep the visible items", async () => {
      const { root, input, list, type } = mount(
        `<hp-command><hp-command-input></hp-command-input><hp-command-list>${ITEMS}</hp-command-list>
         <hp-command-empty>None</hp-command-empty><footer>1 user</footer></hp-command>`,
      );
      await flush();
      input.focus();
      type("file");
      await flush();
      scrollIntoView.mockClear();
      root.querySelector("footer")!.firstChild!.nodeValue = "2 users";
      root.querySelector("hp-command-empty")!.textContent = "Nothing";
      list.append(createItem("Other")); // Filtered out
      await flush();
      root.loading = true;
      root.value = String(root.value);
      await flush();
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it("shows the active item after a focus that comes before the first frame", async () => {
      // The root connects before its items, like in a browser, which upgrades them in order.
      document.body.innerHTML = palette(`value="Close"`);
      const root = document.querySelector<HeadlessCommand>("hp-command")!;
      const list = root.querySelector("hp-command-list")!;
      const input = root.querySelector("input")!;
      input.focus();
      await flush();
      expect(scrollIntoView.mock.contexts).toEqual([list.lastElementChild]);

      input.blur();
      root.remove();
      document.body.append(root);
      scrollIntoView.mockClear();
      root.value = "New File";
      await flush();
      expect(scrollIntoView).not.toHaveBeenCalled();
      input.focus();
      expect(scrollIntoView.mock.contexts).toEqual([list.firstElementChild]);
    });

    it("shows it again if the items change between an early keystroke and the frame", async () => {
      const { input, list, items, press } = mount();
      input.focus();
      press("End");
      list.prepend(createItem("Remote"));
      scrollIntoView.mockClear();
      await flush();
      expect(scrollIntoView.mock.contexts).toEqual([items[3]]);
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

  it("is not affected by the use of a nested palette", async () => {
    const { root, highlights, visible } = mount(
      `<hp-command><hp-command-input></hp-command-input><hp-command-list>
        <hp-command-item>One</hp-command-item><hp-command-item>Two</hp-command-item>
        </hp-command-list><hp-command-empty>Outer empty</hp-command-empty>
        <hp-command id="inner"><hp-command-input></hp-command-input><hp-command-list>
        <hp-command-group label="Inner"><hp-command-item>Alpha</hp-command-item>
        <hp-command-item>Beta</hp-command-item><hp-command-item>Bet</hp-command-item>
        </hp-command-group></hp-command-list><hp-command-empty>Inner empty</hp-command-empty>
        </hp-command></hp-command>`,
    );
    await flush();
    const inner = document.querySelector<HeadlessCommand>("#inner")!;
    const outerVisible = visible().filter((value) => ["One", "Two"].includes(value));
    const expectOuterUnchanged = () => {
      expect([root.value, root.search]).toEqual(["One", ""]);
      expect(visible().filter((value) => ["One", "Two"].includes(value))).toEqual(outerVisible);
      // The region of the outer palette is its last child. happy-dom does not support :scope.
      expect(root.lastElementChild!.hasAttribute("data-hp-command-status")).toBe(true);
      expect(root.lastElementChild!.textContent).toBe("");
    };
    const selected: [EventTarget | null, string][] = [];
    root.addEventListener("hp-select", (e) =>
      selected.push([e.target, (e as CustomEvent).detail.value]),
    );
    const onOuterHighlight = vi.fn();
    root.addEventListener("hp-highlight", (e) => {
      if (e.target === root) onOuterHighlight();
    });
    const innerInput = inner.querySelector("input")!;
    const press = (key: string) =>
      innerInput.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    innerInput.value = "bet";
    innerInput.dispatchEvent(new Event("input", { bubbles: true }));
    expect(inner.value).toBe("Beta");
    expectOuterUnchanged();
    press("ArrowDown");
    expect(inner.value).toBe("Bet");
    expectOuterUnchanged();
    press("Enter");
    expect(selected).toEqual([[inner, "Bet"]]);
    expectOuterUnchanged();
    pointerMove(inner.querySelectorAll("hp-command-item")[1], 1, 1);
    expect(inner.value).toBe("Beta");
    expectOuterUnchanged();
    innerInput.value = "zzz";
    innerInput.dispatchEvent(new Event("input", { bubbles: true }));
    inner.querySelector("hp-command-list")!.append(createItem("Gamma"));
    await flush();
    expect(inner.lastElementChild!.textContent).toBe("Inner empty");
    expectOuterUnchanged();
    expect(onOuterHighlight).not.toHaveBeenCalled();
    expect(highlights.length).toBeGreaterThan(0);
  });

  describe("groups", () => {
    const setup = (attributes = "", groups = GROUPS) => {
      const mounted = mount(palette(attributes, groups));
      const all = [...mounted.root.querySelectorAll<HeadlessCommandGroup>("hp-command-group")];
      const headings = () =>
        all.map((group) => [...group.querySelectorAll("[data-hp-command-group-heading]")]);
      return { ...mounted, groups: all, headings };
    };

    it("are named by a heading that follows the label", async () => {
      const { groups, headings } = setup();
      const [group] = groups;
      const [heading] = headings()[0];
      expect(group.getAttribute("role")).toBe("group");
      expect(group.firstElementChild).toBe(heading);
      expect(heading.getAttribute("role")).toBe("presentation");
      expect(heading.id).not.toBe("");
      expect(group.getAttribute("aria-labelledby")).toBe(heading.id);
      expect(heading.textContent).toBe("Files");
      group.label = "Documents";
      await flush();
      expect(heading.textContent).toBe("Documents");
      group.setAttribute("label", "Papers");
      await flush();
      expect(heading.textContent).toBe("Papers");
      expect(headings()[0]).toEqual([heading]);
    });

    it("have no heading without a label", async () => {
      const { groups, headings } = setup(
        "",
        `<hp-command-group><hp-command-item>One</hp-command-item></hp-command-group>`,
      );
      expect(headings()).toEqual([[]]);
      expect(groups[0].hasAttribute("aria-labelledby")).toBe(false);
      groups[0].label = "Added";
      await flush();
      expect(headings()[0].length).toBe(1);
      groups[0].removeAttribute("label");
      await flush();
      expect(headings()).toEqual([[]]);
      expect(groups[0].hasAttribute("aria-labelledby")).toBe(false);
    });

    it("keep the ARIA name given by the consumer", () => {
      const { groups } = setup(
        "",
        `<hp-command-group label="A" aria-label="Mine"></hp-command-group>
         <hp-command-group label="B" aria-labelledby="title"></hp-command-group>`,
      );
      expect(groups[0].hasAttribute("aria-labelledby")).toBe(false);
      expect(groups[1].getAttribute("aria-labelledby")).toBe("title");
    });

    it("keep the heading first and restore it when it is removed", async () => {
      const { groups, headings } = setup();
      groups[0].prepend(createItem("First"));
      await flush();
      expect(groups[0].firstElementChild).toBe(headings()[0][0]);
      groups[0].innerHTML = "<hp-command-item>Only</hp-command-item>";
      await flush();
      expect(headings()[0].length).toBe(1);
      expect(groups[0].firstElementChild!.textContent).toBe("Files");
    });

    it("are hidden while none of their items is visible", () => {
      const { groups, type } = setup();
      const hidden = () => groups.map((group) => group.hasAttribute("data-hidden"));
      expect(hidden()).toEqual([false, false]);
      type("close");
      expect(hidden()).toEqual([true, false]);
      type("");
      expect(hidden()).toEqual([false, false]);
    });

    it("do not match the query with their heading", () => {
      const { type, visible } = setup(`filter="exact"`);
      type("window");
      expect(visible()).toEqual([]);
    });
  });

  it("hides the separators while there is a query", () => {
    const { root, type } = mount(palette("", GROUPS));
    const separator = root.querySelector("hp-command-separator")!;
    expect(separator.getAttribute("aria-hidden")).toBe("true");
    expect(separator.hasAttribute("data-hidden")).toBe(false);
    type("file");
    expect(separator.hasAttribute("data-hidden")).toBe(true);
    type("  ");
    expect(separator.hasAttribute("data-hidden")).toBe(false);
  });

  describe("messages", () => {
    const setup = (attributes = "", items = ITEMS) => {
      const mounted = mount(`<hp-command ${attributes}><hp-command-input></hp-command-input>
        <hp-command-list>${items}</hp-command-list>
        <hp-command-empty> No  results </hp-command-empty>
        <hp-command-loading>Loading</hp-command-loading></hp-command>`);
      const { root } = mounted;
      const empty = root.querySelector("hp-command-empty")!;
      const loading = root.querySelector("hp-command-loading")!;
      const statuses = () => [...root.querySelectorAll("[data-hp-command-status]")];
      const state = () => ({
        empty: !empty.hasAttribute("data-hidden"),
        loading: !loading.hasAttribute("data-hidden"),
        status: statuses()[0].textContent,
      });
      return { ...mounted, empty, loading, statuses, state };
    };

    it("shows the empty message only without visible items", () => {
      const { type, state } = setup();
      expect(state()).toEqual({ empty: false, loading: false, status: "" });
      type("zzz");
      expect(state()).toEqual({ empty: true, loading: false, status: "No results" });
      type("");
      expect(state()).toEqual({ empty: false, loading: false, status: "" });
    });

    it("shows the empty message in a palette without items until one is added", async () => {
      const { list, state } = setup("", "");
      expect(state()).toEqual({ empty: true, loading: false, status: "No results" });
      list.append(createItem("One"));
      await flush();
      expect(state()).toEqual({ empty: false, loading: false, status: "" });
    });

    it("shows the loading message instead of the empty one", () => {
      const { root, list, type, state } = setup("loading", "");
      expect(state()).toEqual({ empty: false, loading: true, status: "Loading" });
      expect(list.getAttribute("aria-busy")).toBe("true");
      type("zzz");
      expect(state().empty).toBe(false);
      root.loading = false;
      expect(state()).toEqual({ empty: true, loading: false, status: "No results" });
    });

    it("copies an edited message", async () => {
      const { empty, type, state } = setup();
      type("zzz");
      empty.firstChild!.nodeValue = "Nothing here";
      await flush();
      expect(state().status).toBe("Nothing here");
    });

    it("keeps one status region that is never moved", async () => {
      const { root, statuses } = setup();
      const [status] = statuses();
      expect(status.getAttribute("role")).toBe("status");
      expect(root.lastElementChild).toBe(status);
      const footer = document.createElement("footer");
      root.append(footer);
      await flush();
      expect(root.lastElementChild).toBe(footer);
      expect(statuses()).toEqual([status]);
      status.remove();
      await flush();
      expect(statuses().length).toBe(1);
      expect(root.lastElementChild).toBe(statuses()[0]);
    });
  });

  describe("dynamic items", () => {
    it("filters an added item by the current query", async () => {
      const { list, type } = mount();
      await flush();
      type("cl");
      const [match, other] = [createItem("Clone"), createItem("Undo")];
      list.append(match, other);
      await flush();
      expect(match.hasAttribute("data-hidden")).toBe(false);
      expect(match.getAttribute("role")).toBe("option");
      expect(other.hasAttribute("data-hidden")).toBe(true);
    });

    it("follows edits of the text, value and disabled of an item", async () => {
      const { root, items, type, visible, highlights } = mount();
      await flush();
      type("close");
      items[0].firstChild!.nodeValue = "Close all";
      await flush();
      expect(visible()).toEqual(["Close all", "Close"]);
      items[3].textContent = "Exit";
      await flush();
      expect(visible()).toEqual(["Close all"]);
      expect(root.value).toBe("Close all");
      expect(highlights).toEqual(["Close", "Close all"]);
      root.value = "all";
      items[0].setAttribute("value", "all");
      await flush();
      expect(root.value).toBe("all");
      items[0].toggleAttribute("disabled", true);
      await flush();
      expect(root.value).toBe("");
      expect(items[0].getAttribute("aria-disabled")).toBe("true");
      items[0].disabled = false;
      await flush();
      expect(root.value).toBe("all");
      expect(highlights).toEqual(["Close", "Close all", "", "all"]);
    });

    it("keeps the active item when one is added before it", async () => {
      const { root, list, highlights } = mount();
      await flush();
      list.prepend(createItem("Zero"));
      await flush();
      expect(root.value).toBe("New File");
      expect(highlights).toEqual([]);
      expect(scrollIntoView).not.toHaveBeenCalled();
    });

    it.each([
      ["removed", (item: HeadlessCommandItem) => item.remove()],
      ["disabled", (item: HeadlessCommandItem) => (item.disabled = true)],
    ])("activates the best remaining match when the active item is %s", async (_, lose) => {
      const { root, input, items, type, highlights } = mount(
        palette(
          "",
          `<hp-command-item>Reset</hp-command-item><hp-command-item>Settings</hp-command-item>
           <hp-command-item>Set</hp-command-item><hp-command-item>Other</hp-command-item>`,
        ),
      );
      await flush();
      input.focus();
      type("set");
      expect(root.value).toBe("Settings");
      highlights.length = 0;
      scrollIntoView.mockClear();
      lose(items[1]);
      await flush();
      expect(root.value).toBe("Set");
      expect(highlights).toEqual(["Set"]);
      expect(input.getAttribute("aria-activedescendant")).toBe(items[2].id);
      expect(document.getElementById(items[2].id)).toBe(items[2]);
      expect(scrollIntoView.mock.contexts).toEqual([items[2]]);
    });

    // Vue without keys and React with index keys reuse the nodes for other items.
    describe("in a reused node", () => {
      const reuse = (items: HeadlessCommandItem[]) => {
        items[0].firstChild!.nodeValue = "Reused";
      };

      it("reports the new value of the active item", async () => {
        const { root, items, highlights } = mount();
        await flush();
        reuse(items);
        await flush();
        items[0].value = "attribute";
        await flush();
        expect(root.value).toBe("attribute");
        expect(highlights).toEqual(["Reused", "attribute"]);
      });

      it("reports it once when a property is assigned too", async () => {
        const { root, items, highlights } = mount(palette("loading"));
        await flush();
        reuse(items);
        root.loading = false;
        expect(highlights).toEqual(["Reused"]);
        await flush();
        expect(highlights).toEqual(["Reused"]);
      });

      it("reports it once when the user navigates before the observer runs", async () => {
        const { items, press, highlights } = mount();
        await flush();
        reuse(items);
        press("Home");
        await flush();
        expect(highlights).toEqual(["Reused"]);
      });

      it("is silent when that value or another one is assigned", async () => {
        const { root, items, highlights } = mount();
        await flush();
        reuse(items);
        root.value = "Reused";
        await flush();
        expect(root.value).toBe("Reused");
        items[0].firstChild!.nodeValue = "Again";
        root.value = "Close";
        await flush();
        expect(root.value).toBe("Close");
        expect(highlights).toEqual([]);
      });

      it("is silent when it fulfills a pending value", async () => {
        const { root, items, highlights } = mount(palette(`value="Reused"`));
        await flush();
        reuse(items);
        await flush();
        expect(root.value).toBe("Reused");
        expect(highlights).toEqual([]);
      });
    });

    it("skips the items that the consumer hides", async () => {
      const { root, input, items, press, highlights, selections } = mount(
        `<hp-command><hp-command-input></hp-command-input><hp-command-list>${GROUPS}</hp-command-list>
         <hp-command-empty>None</hp-command-empty></hp-command>`,
      );
      await flush();
      const [files, view] = root.querySelectorAll<HTMLElement>("hp-command-group");
      const empty = root.querySelector("hp-command-empty")!;
      const status = () => root.querySelector("[data-hp-command-status]")!.textContent;
      items[0].hidden = true;
      press("Enter");
      items[0].click();
      expect(selections).toEqual([]);
      await flush();
      expect(root.value).toBe("Open File");
      expect(items[0].hasAttribute("data-hidden")).toBe(false);
      expect(files.hasAttribute("data-hidden")).toBe(false);
      press("ArrowUp");
      expect(root.value).toBe("Close");

      items[1].hidden = true;
      await flush();
      expect(files.hasAttribute("data-hidden")).toBe(true);
      view.hidden = true;
      await flush();
      expect(root.value).toBe("");
      expect(input.getAttribute("aria-expanded")).toBe("false");
      expect(empty.hasAttribute("data-hidden")).toBe(false);
      expect(status()).toBe("None");
      (empty as HTMLElement).hidden = true;
      await flush();
      expect(status()).toBe("");

      view.hidden = false;
      items[0].hidden = false;
      await flush();
      expect(root.value).toBe("New File");
      expect(files.hasAttribute("data-hidden")).toBe(false);
      expect(highlights).toEqual(["Open File", "Close", "", "New File"]);
    });

    it("keeps the box of a group whose items wait with `hidden=until-found`", async () => {
      const { root, items, press, type } = mount(palette("", GROUPS));
      await flush();
      const [files, view] = root.querySelectorAll<HTMLElement>("hp-command-group");
      // `data-hidden` is `display: none`, and find in page cannot reveal what is inside it.
      const hidden = () => [files, view].map((group) => group.hasAttribute("data-hidden"));
      files.setAttribute("hidden", "until-found");
      items[2].setAttribute("hidden", "until-found");
      await flush();
      expect(hidden()).toEqual([false, false]);
      // Nothing is shown until the browser reveals it, so the keyboard has nowhere to go.
      expect(root.value).toBe("");
      press("ArrowDown");
      expect(root.value).toBe("");

      type("close");
      expect(hidden()).toEqual([true, false]);
      type("");
      items[2].hidden = true;
      await flush();
      expect(hidden()).toEqual([false, true]);

      // The browser removes the attribute of the element that it reveals.
      files.removeAttribute("hidden");
      await flush();
      expect(hidden()).toEqual([false, true]);
      expect(root.value).toBe("New File");
    });

    it("does not mistake a hidden container of the palette for hidden items", () => {
      const { root } = mount(`<div hidden>${palette("hidden")}</div>`);
      expect(root.value).toBe("New File");
    });

    it("reports nothing active when the last item is removed", async () => {
      const { input, list, highlights } = mount();
      await flush();
      list.replaceChildren();
      await flush();
      expect(highlights).toEqual([""]);
      expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    });

    // The property syncs before the observer runs, which must not hide the change of the items.
    it.each([
      ["replaced", (items: HeadlessCommandItem[]) => items[0].remove()],
      ["disabled", (items: HeadlessCommandItem[]) => (items[0].disabled = true)],
    ])("reports items %s right before a property is assigned", async (_, change) => {
      const { root, items, highlights } = mount(palette("loading"));
      await flush();
      change(items);
      root.loading = false;
      await flush();
      expect(root.value).toBe("Open File");
      expect(highlights).toEqual(["Open File"]);
    });

    const setupFilterSwap = async () => {
      const mounted = mount(
        palette("", `<hp-command-item>One</hp-command-item><hp-command-item>Two</hp-command-item>`),
      );
      const footer = document.createElement("footer");
      footer.textContent = "Footer";
      mounted.root.append(footer);
      mounted.root.filter = () => true;
      mounted.type("x");
      await flush();
      expect(mounted.root.value).toBe("One");
      return { ...mounted, footer };
    };

    it("does not report the effect of a property assigned after an unrelated change", async () => {
      const { root, footer, highlights } = await setupFilterSwap();
      footer.firstChild!.nodeValue = "Edited";
      root.filter = (text) => text === "Two";
      await flush();
      expect(root.value).toBe("Two");
      footer.firstChild!.nodeValue = "Edited again";
      root.value = "One";
      root.search = "";
      footer.firstChild!.nodeValue = "And again";
      root.value = "Two";
      await flush();
      expect(root.value).toBe("Two");
      expect(highlights).toEqual([]);
    });

    it("reports once the removal of the active item right before a filter swap", async () => {
      const { root, items, highlights } = await setupFilterSwap();
      items[0].remove();
      root.filter = () => true;
      await flush();
      expect(root.value).toBe("Two");
      expect(highlights).toEqual(["Two"]);
    });

    // A framework render does this, and a controlled consumer would write the event back to `value`.
    it("stays silent when the value or the search is assigned along with new items", async () => {
      const { root, input, list, highlights } = mount();
      await flush();
      input.focus();
      const [a, b] = [createItem("A"), createItem("B")];
      list.replaceChildren(a, b);
      scrollIntoView.mockClear();
      root.value = "B";
      expect(scrollIntoView.mock.contexts).toEqual([b]);
      await flush();
      expect(root.value).toBe("B");
      list.replaceChildren(createItem("C"), createItem("D"));
      root.search = "d";
      await flush();
      expect(root.value).toBe("D");
      expect(highlights).toEqual([]);
    });

    it("stays silent when a filter swap hides the item that a removal activated", async () => {
      const { root, list, items, highlights } = await setupFilterSwap();
      list.append(createItem("Three"));
      items[0].remove();
      root.filter = (text) => text === "Three";
      await flush();
      expect(root.value).toBe("Three");
      expect(highlights).toEqual([]);
    });

    it("reports once that no item is left when a property is assigned too", async () => {
      const { root, list, highlights } = mount(palette("loading"));
      await flush();
      list.replaceChildren();
      root.loading = false;
      await flush();
      expect(highlights).toEqual([""]);
    });

    it("lets a highlight handler assign the property that is being assigned", async () => {
      const { root, list, items } = mount(palette("loading"));
      await flush();
      root.addEventListener("hp-highlight", () => {
        root.loading = true;
        root.value = "Close";
      });
      items[0].remove();
      root.loading = false;
      await flush();
      expect(root.loading).toBe(true);
      expect(list.getAttribute("aria-busy")).toBe("true");
      expect(root.value).toBe("Close");
    });

    it("does not loop inside a setter when a handler changes the items every time", async () => {
      const { root, items, highlights } = mount(palette("loading"));
      await flush();
      let changes = 0;
      root.addEventListener("hp-highlight", () => {
        // Limited, because the observer would go on for as long as the active item moves.
        if (changes++ < 2) root.querySelector("[data-state=active]")!.remove();
      });
      items[0].remove();
      root.loading = false;
      expect(highlights).toEqual(["Open File"]);
      await flush();
      await flush();
      expect(highlights).toEqual(["Open File", "Close", ""]);
    });

    it("stops observing while it is detached", async () => {
      const { root, items } = mount();
      await flush();
      root.remove();
      const sync = vi.spyOn(root as never, "_sync");
      items[0].firstChild!.nodeValue = "Edited";
      items[1].remove();
      await flush();
      expect(sync).not.toHaveBeenCalled();
    });

    it("does not sync again because of its own writes", async () => {
      const { root, items, type } = mount(`<hp-command><hp-command-input></hp-command-input>
        <hp-command-list>${GROUPS}</hp-command-list>
        <hp-command-empty>None</hp-command-empty></hp-command>`);
      await flush();
      await flush();
      const sync = vi.spyOn(root as never, "_sync");
      await flush();
      expect(sync).not.toHaveBeenCalled();
      items[0].textContent = "Changed";
      items[1].parentElement!.setAttribute("label", "Renamed");
      await flush();
      expect(sync).toHaveBeenCalledTimes(1);
      type("zzz");
      await flush();
      expect(sync).toHaveBeenCalledTimes(2);
    });
  });

  describe("pending value", () => {
    const setup = async () => {
      const mounted = mount(palette(`value="late"`));
      await flush();
      const addLate = async () => {
        mounted.list.append(createItem("Late", "late"));
        await flush();
      };
      return { ...mounted, addLate };
    };

    it("activates its item when it is added, without emitting", async () => {
      const { root, active, highlights, addLate } = await setup();
      expect(root.value).toBe("New File");
      expect(active()).toEqual(["New File"]);
      await addLate();
      expect(root.value).toBe("late");
      expect(highlights).toEqual([]);
    });

    it("also works when it is assigned later, and only once", async () => {
      const { root, items, press, addLate } = await setup();
      root.value = "other";
      await addLate();
      expect(root.value).toBe("New File");
      items[3].setAttribute("value", "other");
      await flush();
      expect(root.value).toBe("other");
      press("Home");
      items[1].setAttribute("value", "other");
      await flush();
      expect(root.value).toBe("New File");
    });

    it.each<[string, (mounted: ReturnType<typeof mount>) => void]>([
      ["typing", ({ type }) => type("e")],
      ["an arrow", ({ press }) => press("ArrowDown")],
      ["Home", ({ press }) => press("Home")],
      ["the pointer", ({ items }) => pointerMove(items[1], 1, 1)],
      ["the pointer on the active item", ({ items }) => pointerMove(items[0], 1, 1)],
    ])("is cancelled by %s", async (_, act) => {
      const mounted = await setup();
      act(mounted);
      const { value } = mounted.root;
      await mounted.addLate();
      expect(mounted.root.value).toBe(value);
      expect(value).not.toBe("late");
    });

    it("is cancelled by an arrow even without items", async () => {
      const { root, list, press } = mount(palette(`value="late"`, ""));
      await flush();
      press("ArrowDown");
      list.append(createItem("First"), createItem("Late", "late"));
      await flush();
      expect(root.value).toBe("First");
    });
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

  it("gives a clone its own generated ids", async () => {
    const { root } = mount(
      palette("", `${GROUPS}<hp-command-item id="mine">Mine</hp-command-item>`),
    );
    await flush();
    const clone = root.cloneNode(true) as HeadlessCommand;
    root.after(clone);
    await flush();
    const ids = (palette: HeadlessCommand) =>
      [...palette.querySelectorAll("[id]")].map((element) => element.id);
    expect(ids(clone).length).toBe(ids(root).length);
    expect(ids(clone).filter((id) => ids(root).includes(id))).toEqual(["mine"]);

    const input = clone.querySelector("input")!;
    const target = (element: Element, attribute: string) =>
      document.getElementById(element.getAttribute(attribute)!);
    expect(target(input, "aria-activedescendant")).toBe(clone.querySelector("hp-command-item"));
    expect(target(input, "aria-controls")).toBe(clone.querySelector("hp-command-list"));
    const group = clone.querySelector("hp-command-group")!;
    expect(target(group, "aria-labelledby")).toBe(group.firstElementChild);
    expect(clone.querySelectorAll("[data-hp-command-status]").length).toBe(1);
  });

  it("picks up what changed while it was detached and does not duplicate anything", async () => {
    const { root, items, press, highlights, selections } = mount(palette("", GROUPS));
    await flush();
    root.remove();
    items[0].remove();
    items[2].textContent = "Quit";
    await flush();
    document.body.append(root);
    expect(root.value).toBe("Open File");
    await flush();
    expect(highlights).toEqual([]);
    press("ArrowDown");
    press("Enter");
    expect(highlights).toEqual(["Quit"]);
    expect(selections).toEqual(["Quit"]);
    expect(root.querySelectorAll("input").length).toBe(1);
    expect(root.querySelectorAll("[data-hp-command-group-heading]").length).toBe(2);
    expect(root.querySelectorAll("[data-hp-command-status]").length).toBe(1);
    items[2].remove();
    await flush();
    expect(highlights).toEqual(["Quit", "Open File"]);
  });
});

describe("base.css", () => {
  it("hides the filtered and hidden parts even if the consumer sets their display", () => {
    const style = document.createElement("style");
    style.textContent = `${baseCss}
      #menu hp-command-item, #menu hp-command-group { display: flex; }`;
    document.head.append(style);
    const { items, type } = mount(`<div id="menu">${palette("", GROUPS)}</div>`);
    const group = items[0].parentElement!;
    const displays = () => [...items, group].map((element) => getComputedStyle(element).display);
    expect(displays()).toEqual(["flex", "flex", "flex", "flex"]);
    type("close");
    expect(displays()).toEqual(["none", "none", "flex", "none"]);
    type("");
    items[1].hidden = true;
    expect(displays()).toEqual(["flex", "none", "flex", "flex"]);
    group.hidden = true;
    expect(displays()).toEqual(["flex", "none", "flex", "none"]);
    style.remove();
  });

  it("leaves `hidden=until-found` to the browser, which reveals it from find in page", async () => {
    const style = document.createElement("style");
    style.textContent = `${baseCss}
      #menu hp-command-item, #menu hp-command-group { display: flex; }`;
    document.head.append(style);
    const { items, type } = mount(`<div id="menu">${palette("", GROUPS)}</div>`);
    const group = items[0].parentElement!;
    const displays = () => [...items, group].map((element) => getComputedStyle(element).display);
    items[1].setAttribute("hidden", "until-found");
    items[2].setAttribute("hidden", "until-found");
    group.setAttribute("hidden", "until-found");
    await flush();
    expect(displays()).toEqual(["flex", "flex", "flex", "flex"]);
    // The filter still takes away what does not match.
    type("close");
    expect(displays()).toEqual(["none", "none", "flex", "none"]);
    type("");
    items[1].hidden = true;
    expect(displays()).toEqual(["flex", "none", "flex", "flex"]);
    style.remove();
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
