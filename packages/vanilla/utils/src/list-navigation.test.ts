import { afterEach, describe, expect, it, vi } from "vitest";
import { ListNavigation, type ListOptions } from "./list-navigation.js";

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

afterEach(() => {
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const ITEMS = `
  <i id="a" tabindex="0">Alpha</i>
  <i id="b" tabindex="0">Beta</i>
  <i id="c" tabindex="0">Gamma</i>
  <i id="d" tabindex="0">Gold</i>`;

/** A list of the `<i>` elements of the page. `press()` gives the id that the key leads to. */
function setup(options: Partial<ListOptions> = {}, html = ITEMS) {
  document.body.innerHTML = `<div id="list">${html}</div>`;
  const root = $("#list");
  const navigation = new ListNavigation({
    root,
    items: () => Array.from(root.querySelectorAll<HTMLElement>("i")),
    orientation: () => "both",
    ...options,
  });
  const press = (
    key: string,
    from: string | null,
    { on = from, ...init }: KeyboardEventInit & { on?: string | null } = {},
  ) => {
    let next: HTMLElement | null | undefined;
    const listen = (event: KeyboardEvent) => {
      next = navigation.next(event, from ? $(from) : null);
    };
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
    root.addEventListener("keydown", listen, { once: true });
    (on ? $(on) : root).dispatchEvent(event);
    return next && next.id;
  };
  return { root, navigation, press };
}

describe("ListNavigation", () => {
  it.each([
    ["ArrowDown", "b", "c"],
    ["ArrowRight", "b", "c"],
    ["ArrowUp", "b", "a"],
    ["ArrowLeft", "b", "a"],
    ["ArrowDown", "d", "a"],
    ["ArrowUp", "a", "d"],
    ["Home", "c", "a"],
    ["End", "b", "d"],
  ])("%s on %s leads to %s", (key, from, to) => {
    expect(setup().press(key, `#${from}`)).toBe(to);
  });

  it("starts at one of the ends when there is no current item, or it is not in the list", () => {
    const { press, root } = setup({}, `${ITEMS}<b id="other" tabindex="0"></b>`);
    expect(press("ArrowDown", null)).toBe("a");
    expect(press("ArrowUp", null)).toBe("d");
    expect(press("ArrowDown", "#other")).toBe("a");
    expect(root.contains(document.activeElement)).toBe(false);
  });

  it("uses only the arrows of its orientation, which can change", () => {
    let orientation: "horizontal" | "vertical" = "horizontal";
    const { press } = setup({ orientation: () => orientation });
    expect(press("ArrowDown", "#a")).toBeUndefined();
    expect(press("ArrowUp", "#a")).toBeUndefined();
    expect(press("ArrowRight", "#a")).toBe("b");
    orientation = "vertical";
    expect(press("ArrowDown", "#a")).toBe("b");
    expect(press("ArrowRight", "#a")).toBeUndefined();
    expect(press("ArrowLeft", "#a")).toBeUndefined();
  });

  it("reverses only left and right from right to left", () => {
    const { press, root } = setup();
    root.style.direction = "rtl";
    expect(press("ArrowLeft", "#b")).toBe("c");
    expect(press("ArrowRight", "#b")).toBe("a");
    expect(press("ArrowDown", "#b")).toBe("c");
    expect(press("Home", "#b")).toBe("a");
  });

  it("can stop at the ends, and says that there is nowhere to go", () => {
    const { press } = setup({ wrap: () => false });
    expect(press("ArrowDown", "#d")).toBeNull();
    expect(press("ArrowUp", "#a")).toBeNull();
    expect(press("ArrowDown", "#c")).toBe("d");
    expect(press("ArrowUp", null)).toBe("d");
  });

  it.each([
    ["disabled", "disabled"],
    ["aria-disabled", "aria-disabled='true'"],
    ["hidden", "style='display: none' hidden"],
    ["inert", "inert"],
  ])("skips an item that is %s, and starts from it if it is the current one", (_, attribute) => {
    const { press } = setup(
      {},
      `<i id="a"></i><i id="b" ${attribute}></i><i id="c"></i><i id="d" ${attribute}></i>`,
    );
    expect(press("ArrowDown", "#a")).toBe("c");
    expect(press("ArrowUp", "#c")).toBe("a");
    expect(press("ArrowDown", "#b")).toBe("c");
    expect(press("End", "#a")).toBe("c");
  });

  it("reads the property of an item, which is ahead of its attribute", () => {
    const { press } = setup();
    Object.assign($("#b"), { disabled: true });
    expect(press("ArrowDown", "#a")).toBe("c");
  });

  it("reaches an element of ours that has `disabled`, if the component says so", () => {
    const items = () => Array.from(document.querySelectorAll<HTMLElement>("x-item"));
    const { press } = setup(
      { items, isDisabled: () => false },
      `<x-item id="a"></x-item><x-item id="b" disabled></x-item>`,
    );
    expect(press("ArrowDown", "#a")).toBe("b");
  });

  it("lets the component say which items are disabled", () => {
    const { press } = setup(
      { isDisabled: (item) => item.id === "c" },
      `<i id="a"></i><i id="b" aria-disabled="true"></i><i id="c"></i><i id="d"></i>`,
    );
    expect(press("ArrowDown", "#a")).toBe("b");
    expect(press("ArrowDown", "#b")).toBe("d");
  });

  it("works in a list that is inert or hidden as a whole", () => {
    const { press, root } = setup();
    root.inert = true;
    root.hidden = true;
    expect(press("ArrowDown", "#a")).toBe("b");
  });

  it("gives the same item if it is the only one, and null if there is none", () => {
    const { press } = setup({}, `<i id="a"></i><i id="b" disabled></i>`);
    expect(press("ArrowDown", "#a")).toBe("a");
    expect(press("Home", "#a")).toBe("a");
    $("#a").setAttribute("disabled", "");
    expect(press("ArrowDown", "#a")).toBeNull();
    expect(press("End", "#a")).toBeNull();
  });

  it.each([{ altKey: true }, { ctrlKey: true }, { metaKey: true }])(
    "leaves the keys with %o to the browser",
    (modifier) => {
      const { press } = setup({ typeahead: true });
      for (const key of ["ArrowDown", "ArrowLeft", "Home", "g"]) {
        expect(press(key, "#a", modifier)).toBeUndefined();
      }
    },
  );

  it("leaves the keys of an input method and the ones that it does not know", () => {
    const { press } = setup();
    expect(press("ArrowDown", "#a", { isComposing: true })).toBeUndefined();
    expect(press("ArrowDown", "#a", { keyCode: 229 })).toBeUndefined();
    for (const key of ["Enter", " ", "Tab", "Escape", "PageDown", "g"]) {
      expect(press(key, "#a")).toBeUndefined();
    }
  });

  describe("with something else inside an item", () => {
    const withInside = (html: string) => `<i id="a">${html}</i><i id="b"></i>`;

    it.each([
      `<input id="in">`,
      `<input id="in" type="range">`,
      `<input id="in" type="radio">`,
      `<textarea id="in"></textarea>`,
      `<select id="in"></select>`,
      `<p contenteditable><u id="in"></u></p>`,
    ])("leaves the keys to %s", (html) => {
      const { press } = setup({ typeahead: true }, withInside(html));
      for (const key of ["ArrowDown", "ArrowLeft", "Home", "b"]) {
        expect(press(key, "#a", { on: "#in" })).toBeUndefined();
      }
    });

    it.each([
      `<button id="in"></button>`,
      `<input id="in" type="checkbox">`,
      `<p contenteditable="false"><u id="in"></u></p>`,
    ])("moves from %s", (html) => {
      const { press } = setup({}, withInside(html));
      expect(press("ArrowDown", "#a", { on: "#in" })).toBe("b");
    });

    it("leaves the keys to a list of the same kind, also the ones that it does not use", () => {
      const { press } = setup({}, withInside(`<div><u id="in"></u></div>`));
      expect(press("ArrowDown", "#a", { on: "#in" })).toBeUndefined();
    });

    it("leaves the keys to a field in a shadow root", () => {
      const { navigation, root } = setup({}, withInside(`<span id="host"></span>`));
      const shadow = $("#host").attachShadow({ mode: "open" });
      shadow.innerHTML = "<input>";
      let next: unknown;
      root.addEventListener("keydown", (event) => (next = navigation.next(event, $("#a"))));
      const init = { key: "ArrowDown", bubbles: true, composed: true };
      shadow.querySelector("input")!.dispatchEvent(new KeyboardEvent("keydown", init));
      expect(next).toBeUndefined();
    });
  });

  it("moves with the keys of a field that is not in the current item, as in a combobox", () => {
    const { press } = setup({ orientation: () => "vertical" }, `<input id="in">${ITEMS}`);
    expect(press("ArrowDown", "#b", { on: "#in" })).toBe("c");
    expect(press("ArrowLeft", "#b", { on: "#in" })).toBeUndefined();
  });

  it("leaves a key that something has used, unless it shares the keys", () => {
    for (const sharesKeys of [false, true]) {
      const { press } = setup({ sharesKeys });
      $("#a").addEventListener("keydown", (event) => event.preventDefault());
      expect(press("ArrowDown", "#a")).toBe(sharesKeys ? "b" : undefined);
    }
  });

  describe("typing", () => {
    it("goes to the item that starts with the text, and skips the ones that cannot be used", () => {
      vi.useFakeTimers();
      const { press, navigation } = setup({ typeahead: true });
      expect(press("g", "#a")).toBe("c");
      expect(press("o", "#c")).toBe("d");
      navigation.reset();
      $("#c").hidden = true;
      $("#c").setAttribute("disabled", "");
      expect(press("g", "#a")).toBe("d");
    });

    it("cancels a letter that no item has", () => {
      expect(setup({ typeahead: true }).press("z", "#a")).toBeNull();
    });

    it("takes Space only after another letter, and until an arrow", () => {
      const { press } = setup(
        { typeahead: true },
        `<i id="a">New file</i><i id="b">New folder</i><i id="c">Newer</i>`,
      );
      expect(press(" ", "#a")).toBeUndefined();
      for (const key of "new") press(key, "#a");
      expect(press(" ", "#a")).toBe("a");
      expect(press("f", "#a")).toBe("a");
      press("ArrowDown", "#a");
      expect(press(" ", "#b")).toBeUndefined();
    });
  });

  it("does not look at the items after the one that it finds", () => {
    const { press } = setup({ isDisabled: (item) => (looked.push(item.id), false) });
    const looked: string[] = [];
    press("ArrowDown", "#a");
    expect(looked).toEqual(["b"]);
  });
});
