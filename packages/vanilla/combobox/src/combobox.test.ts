import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

// A click outside closes the list one task later, after every handler of it.
const task = () => new Promise((resolve) => setTimeout(resolve));

describe("HpCombobox", () => {
  let root: HeadlessCombobox;

  function createBasic() {
    const el = document.createElement("hp-combobox");
    el.innerHTML = `
      <hp-combobox-input></hp-combobox-input>
      <hp-combobox-content>
        <hp-combobox-option value="apple">Apple</hp-combobox-option>
        <hp-combobox-option value="banana">Banana</hp-combobox-option>
        <hp-combobox-option value="cherry">Cherry</hp-combobox-option>
      </hp-combobox-content>
    `;
    return el as HeadlessCombobox;
  }

  beforeEach(() => {
    root = createBasic();
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it("inicializa data-hp-component", () => {
    expect(root.getAttribute("data-hp-component")).toBe("combobox");
  });

  it("configura ARIA en el input y el contenido", () => {
    const input = root
      .querySelector("hp-combobox-input")
      ?.querySelector("input") as HTMLInputElement;
    const content = root.querySelector("hp-combobox-content");

    expect(input.getAttribute("role")).toBe("combobox");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(content?.getAttribute("role")).toBe("listbox");
    expect(content?.getAttribute("data-state")).toBe("closed");
  });

  it("abre y filtra opciones al escribir", () => {
    const input = root
      .querySelector("hp-combobox-input")
      ?.querySelector("input") as HTMLInputElement;
    input.focus();
    input.value = "ba";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    const content = root.querySelector("hp-combobox-content");
    const options = Array.from(root.querySelectorAll("hp-combobox-option"));

    expect(content?.getAttribute("data-state")).toBe("open");
    expect(options[0].getAttribute("data-state")).toBe("hidden");
    expect(options[1].getAttribute("data-state")).toBe("visible");
    expect(options[2].getAttribute("data-state")).toBe("hidden");
  });

  it("mantiene el binding de input después del ciclo de raf", async () => {
    const el = createBasic();
    document.body.appendChild(el);
    await new Promise((resolve) => requestAnimationFrame(resolve));

    const input = el.querySelector("hp-combobox-input")?.querySelector("input") as HTMLInputElement;
    input.focus();
    input.value = "app";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    const content = el.querySelector("hp-combobox-content");
    expect(content?.getAttribute("data-state")).toBe("open");
    el.remove();
  });

  it("selecciona un item con click y actualiza el valor", () => {
    const input = root
      .querySelector("hp-combobox-input")
      ?.querySelector("input") as HTMLInputElement;
    input.focus();
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));

    const option = root.querySelector("hp-combobox-option[value=banana]") as HTMLElement;
    option.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(root.value).toBe("banana");
    expect(input.value).toBe("Banana");
  });

  describe("in a shadow root", () => {
    let shadow: ShadowRoot;
    let content: HTMLElement;
    let input: HTMLInputElement;
    let text: HTMLElement;
    let sibling: HTMLButtonElement;
    let inPage: HTMLButtonElement;
    let restore: () => void;

    // A browser retargets an event that crosses a shadow root: a listener on the document
    // sees the host as `target`, and the clicked element only in composedPath(). happy-dom
    // leaves `target` alone, so the tests retarget it.
    function retarget(type: string) {
      const listener = (event: Event) => {
        const target = event.target as Node;
        if (!shadow.contains(target)) return;
        Object.defineProperty(event, "target", {
          get: () => (shadow.contains(event.currentTarget as Node) ? target : shadow.host),
        });
      };
      document.addEventListener(type, listener, { capture: true });
      return () => document.removeEventListener(type, listener, { capture: true });
    }

    beforeEach(() => {
      const host = document.createElement("div");
      shadow = host.attachShadow({ mode: "open" });
      content = root.querySelector("hp-combobox-content")!;
      input = root.querySelector("input")!;
      text = document.createElement("p");
      content.prepend(text);
      sibling = document.createElement("button");
      inPage = document.createElement("button");
      shadow.append(root, sibling);
      document.body.append(host, inPage);
      restore = retarget("click");
      root.openCombobox();
    });

    afterEach(() => {
      restore();
      shadow.host.remove();
      inPage.remove();
    });

    it("stays open on a click inside the content", async () => {
      text.click();
      await task();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("stays open on a click on the input", async () => {
      input.click();
      await task();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("selects the option that is clicked", () => {
      (root.querySelector('[value="banana"]') as HTMLElement).click();
      expect(root.value).toBe("banana");
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a click outside it in the same shadow root", async () => {
      sibling.click();
      await task();
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a click in the page", async () => {
      inPage.click();
      await task();
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  it("stays open on a click on an element in the content that its click handler removes", async () => {
    // A browser fixes the path of an event when it is dispatched. happy-dom builds
    // it when it is asked for, which is too late once a listener detached the target.
    function click(target: HTMLElement) {
      const event = new MouseEvent("click", { bubbles: true, composed: true });
      const path: EventTarget[] = [];
      for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
      event.composedPath = () => path;
      target.dispatchEvent(event);
    }
    const content = root.querySelector("hp-combobox-content")!;
    const button = document.createElement("button");
    button.addEventListener("click", () => button.remove());
    content.prepend(button);
    root.openCombobox();
    click(button);
    await task();
    expect(button.isConnected).toBe(false);
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("clear() deja el valor en null", () => {
    (root as any).select("apple");
    expect(root.value).toBe("apple");
    (root as any).clear();
    expect(root.value).toBeNull();
  });
});

describe("data-highlighted", () => {
  let combobox: any;
  let input: HTMLInputElement;

  const key = (name: string) =>
    input.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  // Focus opens the list.
  const open = () => input.focus();
  const option = (value: string) => combobox.querySelector(`[value="${value}"]`) as HTMLElement;
  const highlighted = () => Array.from(combobox.querySelectorAll("[data-highlighted]"));
  // Only the option that aria-activedescendant names has it.
  const expectHighlight = (value: string) => {
    expect(highlighted()).toEqual([option(value)]);
    expect(input.getAttribute("aria-activedescendant")).toBe(option(value).id);
  };

  beforeEach(async () => {
    combobox = document.createElement("hp-combobox");
    combobox.innerHTML = `
      <hp-combobox-input></hp-combobox-input>
      <hp-combobox-content>
        <hp-combobox-option value="apple">Apple</hp-combobox-option>
        <hp-combobox-option value="banana">Banana</hp-combobox-option>
        <hp-combobox-option value="cherry">Cherry</hp-combobox-option>
      </hp-combobox-content>`;
    document.body.appendChild(combobox);
    // The combobox adds the input in a microtask.
    await Promise.resolve();
    input = combobox.querySelector("input");
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("is on no option before the list opens", () => {
    expect(highlighted()).toEqual([]);
  });

  it("is on the option that is highlighted when the list opens", () => {
    open();
    expect(combobox.open).toBe(true);
    expectHighlight("apple");
  });

  it("follows the arrow keys, Home and End", () => {
    open();
    key("ArrowDown");
    expectHighlight("banana");
    key("End");
    expectHighlight("cherry");
    key("ArrowUp");
    expectHighlight("banana");
    key("Home");
    expectHighlight("apple");
  });

  it("is on the option by the time hp-highlight is reported", () => {
    const seen: boolean[] = [];
    combobox.addEventListener("hp-highlight", (e: CustomEvent) => {
      seen.push(e.detail.item.hasAttribute("data-highlighted") && highlighted().length === 1);
    });
    open();
    key("ArrowDown");
    expect(seen).toEqual([true, true]);
  });

  it("goes to the option that takes the place when the text filters the list", () => {
    open();
    key("ArrowDown");
    expectHighlight("banana");
    type("rr");
    expectHighlight("cherry");
    type("");
    expectHighlight("apple");
  });

  it("is on no option when the text matches none", () => {
    open();
    type("zzz");
    expect(highlighted()).toEqual([]);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("keeps aria-selected on the selected option when the highlight is on another one", () => {
    open();
    key("ArrowDown");
    key("Enter");
    expect(combobox.value).toBe("banana");
    // The text of the selection filters the list: show every option again.
    type("");
    key("End");
    expectHighlight("cherry");
    expect(option("banana").getAttribute("aria-selected")).toBe("true");
    expect(option("cherry").getAttribute("aria-selected")).toBe("false");
  });

  it.each([
    ["Escape", () => key("Escape")],
    ["a selection with Enter", () => key("Enter")],
    ["a click on an option", () => option("cherry").click()],
    ["a click outside", () => document.body.click()],
    ["close()", () => combobox.close()],
    ["open set to false", () => (combobox.open = false)],
  ])("is removed when the list closes with %s", async (_how, close) => {
    open();
    key("ArrowDown");
    expectHighlight("banana");
    close();
    await task();
    expect(combobox.open).toBe(false);
    expect(highlighted()).toEqual([]);
  });

  it("is not set by Home or End while the list is closed", () => {
    key("End");
    expect(combobox.open).toBe(false);
    expect(highlighted()).toEqual([]);
  });

  it("is back on one option when the list opens again", () => {
    open();
    key("ArrowDown");
    key("Escape");
    key("ArrowDown");
    expect(combobox.open).toBe(true);
    expectHighlight("banana");
  });

  it("leaves an option that was removed the next time the list is read", () => {
    open();
    const removed = option("apple");
    removed.remove();
    type("");
    expect(removed.hasAttribute("data-highlighted")).toBe(false);
    expectHighlight("banana");
  });
});

describe("properties changed after connection", () => {
  it("updates the native input and the options", async () => {
    document.body.innerHTML = `
      <hp-combobox>
        <hp-combobox-input></hp-combobox-input>
        <hp-combobox-content><hp-combobox-option value="a">A</hp-combobox-option></hp-combobox-content>
      </hp-combobox>`;
    const combobox = document.querySelector("hp-combobox") as any;
    const control = document.querySelector("hp-combobox-input") as any;
    const option = document.querySelector("hp-combobox-option") as any;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    const input = combobox.querySelector("input") as HTMLInputElement;
    combobox.placeholder = "Search";
    combobox.disabled = true;
    option.disabled = true;
    expect(input.placeholder).toBe("Search");
    expect(input.disabled).toBe(true);
    expect(option.getAttribute("aria-disabled")).toBe("true");
    combobox.disabled = false;
    expect(input.disabled).toBe(false);
    control.disabled = true;
    combobox.placeholder = "Again";
    expect(input.disabled).toBe(true);
  });

  it.each([null, undefined])("%s clears the placeholder", async (empty) => {
    document.body.innerHTML = `<hp-combobox placeholder="Search"><hp-combobox-input></hp-combobox-input></hp-combobox>`;
    await new Promise(requestAnimationFrame);
    (document.querySelector("hp-combobox") as any).placeholder = empty;
    expect(document.querySelector("input")!.placeholder).toBe("");
  });
});

describe("closing and focus", () => {
  let combobox: HeadlessCombobox;
  let input: HTMLInputElement;
  let content: HTMLElement;
  let inside: HTMLButtonElement;
  let outside: HTMLButtonElement;
  let events: string[];

  const option = (value: string) => combobox.querySelector(`[value="${value}"]`) as HTMLElement;
  const key = (target: EventTarget, name: string) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  // Opens the list from code, with focus where the test left it.
  const openFromCode = () => {
    combobox.open = true;
    events.length = 0;
  };
  const expectClosed = () => {
    expect(combobox.open).toBe(false);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(input.getAttribute("aria-expanded")).toBe("false");
  };

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-combobox>
        <hp-combobox-input></hp-combobox-input>
        <button type="button">Clear</button>
        <hp-combobox-content>
          <hp-combobox-option value="apple">Apple</hp-combobox-option>
          <hp-combobox-option value="banana">Banana</hp-combobox-option>
        </hp-combobox-content>
      </hp-combobox>
      <button type="button" id="outside">Outside</button>`;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    combobox = document.querySelector("hp-combobox") as HeadlessCombobox;
    input = combobox.querySelector("input")!;
    content = combobox.querySelector("hp-combobox-content")!;
    inside = combobox.querySelector("button")!;
    outside = document.querySelector("#outside")!;
    events = [];
    for (const type of ["hp-open", "hp-close", "hp-change"]) {
      combobox.addEventListener(type, () => events.push(type));
    }
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  describe("close()", () => {
    it("closes the list and leaves focus on a control outside the combobox", () => {
      outside.focus();
      openFromCode();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(outside);
    });

    it("closes the list and leaves the page without focus when nothing had it", () => {
      openFromCode();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(document.body);
    });

    it("closes the list and keeps focus in the input", () => {
      input.focus();
      events.length = 0;
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("returns focus to the input from a control inside the combobox", () => {
      inside.focus();
      openFromCode();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("has focus in the input by the time hp-close is reported", () => {
      inside.focus();
      openFromCode();
      let active: Element | null = null;
      combobox.addEventListener("hp-close", () => (active = document.activeElement));
      combobox.close();
      expect(active).toBe(input);
    });

    it("leaves focus where a listener of hp-close sends it", () => {
      inside.focus();
      openFromCode();
      combobox.addEventListener("hp-close", () => outside.focus());
      combobox.close();
      expectClosed();
      expect(document.activeElement).toBe(outside);
    });

    it("does nothing to a closed list with focus outside the combobox", () => {
      outside.focus();
      combobox.close();
      expectClosed();
      expect(events).toEqual([]);
      expect(document.activeElement).toBe(outside);
    });

    it("keeps a closed list closed when it returns focus to the input", () => {
      inside.focus();
      combobox.close();
      expectClosed();
      expect(events).toEqual([]);
      expect(document.activeElement).toBe(input);
    });

    it("reports hp-close once when it is called twice", () => {
      outside.focus();
      openFromCode();
      combobox.close();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
    });

    it("still closes the list, and opens it on the next focus, when the input fails to take focus", () => {
      inside.focus();
      openFromCode();
      const focus = vi.spyOn(input, "focus").mockImplementation(() => {
        throw new Error("no focus");
      });
      expect(() => combobox.close()).toThrow("no focus");
      expectClosed();
      expect(events).toEqual(["hp-close"]);

      focus.mockRestore();
      input.focus();
      expect(combobox.open).toBe(true);
    });

    it("leaves focus on a control beside the combobox in a shadow root", () => {
      const host = document.createElement("div");
      const shadow = host.attachShadow({ mode: "open" });
      const sibling = document.createElement("button");
      shadow.append(combobox, sibling);
      document.body.append(host);
      sibling.focus();
      openFromCode();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(shadow.activeElement).toBe(sibling);
    });

    it("returns focus to the input from a control inside the combobox in a shadow root", () => {
      const host = document.createElement("div");
      const shadow = host.attachShadow({ mode: "open" });
      shadow.append(combobox);
      document.body.append(host);
      inside.focus();
      openFromCode();
      combobox.close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(shadow.activeElement).toBe(input);
    });
  });

  describe("the keys and the pointer", () => {
    it("Escape in the input closes the list and keeps focus there", () => {
      input.focus();
      events.length = 0;
      key(input, "Escape");
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("Escape closes the list and leaves focus on a control outside the combobox", () => {
      outside.focus();
      openFromCode();
      key(outside, "Escape");
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(outside);
    });

    it("Escape returns focus to the input from a control inside the combobox", () => {
      inside.focus();
      openFromCode();
      key(inside, "Escape");
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("Enter selects, closes the list and keeps focus in the input", () => {
      input.focus();
      events.length = 0;
      key(input, "Enter");
      expectClosed();
      expect(combobox.value).toBe("apple");
      expect(events).toEqual(["hp-change", "hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("a click on an option closes the list and returns focus to the input", () => {
      input.focus();
      events.length = 0;
      // The press on an option takes focus out of the input.
      input.blur();
      option("banana").click();
      expectClosed();
      expect(combobox.value).toBe("banana");
      expect(events).toEqual(["hp-change", "hp-close"]);
      expect(document.activeElement).toBe(input);
    });

    it("a click on an option leaves focus where a listener of hp-change sends it", () => {
      input.focus();
      combobox.addEventListener("hp-change", () => outside.focus());
      option("banana").click();
      expectClosed();
      expect(document.activeElement).toBe(outside);
    });

    it("a click on an option returns focus to the input from where a listener of hp-change put it in the combobox", () => {
      input.focus();
      combobox.addEventListener("hp-change", () => inside.focus());
      option("banana").click();
      expectClosed();
      expect(document.activeElement).toBe(input);
    });

    it("a click on an option still selects it and closes the list when the input fails to take focus", () => {
      input.focus();
      events.length = 0;
      input.blur();
      const focus = vi.spyOn(input, "focus").mockImplementation(() => {
        throw new Error("no focus");
      });
      // happy-dom throws what a listener throws; a browser reports it and goes on.
      expect(() => option("banana").click()).toThrow("no focus");
      expect(combobox.value).toBe("banana");
      expectClosed();
      expect(events).toEqual(["hp-change", "hp-close"]);

      focus.mockRestore();
      input.focus();
      expect(combobox.open).toBe(true);
    });

    it("a click outside closes the list and leaves focus where the click put it", () => {
      input.focus();
      events.length = 0;
      outside.focus();
      outside.click();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(outside);
    });

    it("a resize closes the list and leaves focus on a control outside the combobox", () => {
      outside.focus();
      openFromCode();
      window.dispatchEvent(new Event("resize"));
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(outside);
    });
  });

  describe("from code", () => {
    it.each([
      ["open = false", () => (combobox.open = false)],
      ["toggle()", () => combobox.toggle()],
    ])("%s closes the list and moves focus nowhere", (_how, close) => {
      inside.focus();
      openFromCode();
      close();
      expectClosed();
      expect(events).toEqual(["hp-close"]);
      expect(document.activeElement).toBe(inside);
    });

    it("select() closes the list and leaves focus on a control outside the combobox", () => {
      outside.focus();
      openFromCode();
      combobox.select("banana");
      expectClosed();
      expect(combobox.value).toBe("banana");
      expect(events).toEqual(["hp-change", "hp-close"]);
      expect(document.activeElement).toBe(outside);
    });

    it("select() on a closed list leaves focus on a control outside the combobox", () => {
      outside.focus();
      combobox.select("banana");
      expectClosed();
      expect(events).toEqual(["hp-change"]);
      expect(document.activeElement).toBe(outside);
    });

    it("select() after input.focus() ends with focus in the input and the list closed", () => {
      outside.focus();
      input.focus();
      combobox.select("banana");
      expectClosed();
      expect(events).toEqual(["hp-open", "hp-change", "hp-close"]);
      expect(document.activeElement).toBe(input);
    });
  });

  describe("focus on the input opens the list", () => {
    it("after close() left focus outside the combobox", () => {
      outside.focus();
      openFromCode();
      combobox.close();
      input.focus();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-close", "hp-open"]);
    });

    it("after close() returned focus to the input and focus left it", () => {
      inside.focus();
      openFromCode();
      combobox.close();
      outside.focus();
      input.focus();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-close", "hp-open"]);
    });

    it("after a selection with the pointer and focus left it", () => {
      input.focus();
      option("banana").click();
      events.length = 0;
      outside.focus();
      input.focus();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    });
  });
});

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

describe("position loop", () => {
  let root: HeadlessCombobox;
  let input: HTMLInputElement;

  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  /** How many times one frame looks for the place of the field: once for each loop. */
  async function countLoops() {
    await nextFrame();
    await nextFrame();
    const measure = vi.spyOn(input, "getClientRects");
    await nextFrame();
    const count = measure.mock.calls.length;
    measure.mockRestore();
    return count;
  }

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-combobox>
        <hp-combobox-input><input type="text"></hp-combobox-input>
        <hp-combobox-content>
          <hp-combobox-option value="apple">Apple</hp-combobox-option>
          <hp-combobox-option value="banana">Banana</hp-combobox-option>
        </hp-combobox-content>
      </hp-combobox>
      <div></div>`;
    root = document.body.querySelector("hp-combobox")!;
    input = root.querySelector("input")!;
    await nextFrame();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("is one, whatever the user types and however many times it opens", async () => {
    expect(await countLoops()).toBe(0);
    root.open = true;
    expect(await countLoops()).toBe(1);
    for (const text of ["a", "ap", "app", "ap", "a", ""]) type(text);
    root.open = true;
    root.value = "banana";
    expect(await countLoops()).toBe(1);
    root.open = false;
    expect(await countLoops()).toBe(0);
  });

  it("ends when it is removed while open, and goes on where it is put back", async () => {
    root.open = true;
    type("a");
    root.remove();
    expect(await countLoops()).toBe(0);
    document.body.querySelector("div")!.append(root);
    expect(root.open).toBe(true);
    expect(await countLoops()).toBe(1);
  });
});

// happy-dom has no layout: the sizes are given here. A browser checks the rest.
describe("place of the list", () => {
  const ROW = 50;
  const LABELS = ["Apple", "Apricot", "Banana", "Cherry"];
  let box: HTMLElement;
  let combobox: HeadlessCombobox;
  let control: HTMLElement;
  let input: HTMLInputElement;
  let content: HTMLElement;

  /** The field, and the input with the padding of the field around it. */
  function setField(field: DOMRect) {
    for (const element of [combobox, control]) element.getBoundingClientRect = () => field;
    input.getBoundingClientRect = () =>
      new DOMRect(field.x + 17, field.y + 9, field.width - 34, field.height - 18);
  }

  /** Opens it in a window of 1000 x 700. Each option is 50px high. */
  function open(field: DOMRect, { listWidth = field.width } = {}) {
    setField(field);
    const height = () => ROW * content.querySelectorAll('[data-state="visible"]').length;
    content.getBoundingClientRect = () => {
      const { x, y } = combobox.getBoundingClientRect();
      const [left, top] = [content.style.left, content.style.top].map((v) => parseFloat(v) || 0);
      return new DOMRect(x + left!, y + top!, listWidth, height());
    };
    Object.defineProperty(content, "offsetWidth", { value: listWidth, configurable: true });
    Object.defineProperty(content, "offsetHeight", { get: height, configurable: true });
    combobox.open = true;
  }

  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const press = (key: string) =>
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  const place = () => {
    const { left, top } = content.style;
    return { left, top, side: content.dataset.side, align: content.dataset.align };
  };

  beforeEach(async () => {
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    const options = LABELS.map((l) => `<hp-combobox-option value="${l}">${l}</hp-combobox-option>`);
    document.body.innerHTML = `
      <div>
        <hp-combobox>
          <hp-combobox-input><input type="text"></hp-combobox-input>
          <hp-combobox-content>${options.join("")}</hp-combobox-content>
        </hp-combobox>
      </div>`;
    box = document.body.querySelector("div")!;
    combobox = box.querySelector("hp-combobox")!;
    control = box.querySelector("hp-combobox-input")!;
    input = box.querySelector("input")!;
    content = box.querySelector("hp-combobox-content")!;
    await nextFrame();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("is 6px below the field and level with it, with its margins", () => {
    content.style.margin = "5px 0 0 7px";
    open(new DOMRect(100, 100, 220, 40));
    expect(place()).toEqual({ left: "7px", top: "51px", side: "bottom", align: "start" });
  });

  it("is next to an input that is alone", () => {
    control.replaceWith(input);
    open(new DOMRect(100, 100, 220, 40));
    // The input is at 117, 109, and is 22px high.
    expect(place()).toMatchObject({ left: "17px", top: "37px" });
  });

  it("does not cover an input that is higher than the element around it", () => {
    open(new DOMRect(100, 100, 220, 40));
    input.getBoundingClientRect = () => new DOMRect(100, 90, 220, 60);
    combobox.open = true;
    expect(place()).toMatchObject({ left: "0px", top: "56px" });
  });

  it("writes no width, and leaves the one of the page", () => {
    content.style.minWidth = "400px";
    open(new DOMRect(100, 100, 220, 40));
    expect(content.style.minWidth).toBe("400px");
    combobox.open = false;
    expect(content.style.minWidth).toBe("400px");
    content.style.minWidth = "";
    combobox.open = true;
    expect(content.style.minWidth).toBe("");
  });

  it("is above when only that side has room", () => {
    content.style.marginBottom = "9px";
    open(new DOMRect(100, 600, 220, 40));
    expect(place()).toEqual({ left: "0px", top: "-215px", side: "top", align: "start" });
  });

  it("says where it is only while it is open", () => {
    open(new DOMRect(100, 100, 220, 40));
    combobox.open = false;
    expect(content.hasAttribute("data-side")).toBe(false);
    expect(content.hasAttribute("data-align")).toBe(false);
  });

  it("stays below when no side has room", () => {
    vi.stubGlobal("innerHeight", 300);
    open(new DOMRect(100, 150, 220, 40));
    expect(place()).toMatchObject({ top: "46px", side: "bottom" });
  });

  it("is above also when the window cuts its field by more than the height of the list", () => {
    open(new DOMRect(-250, 600, 400, 40));
    expect(place()).toMatchObject({ left: "0px", top: "-206px", side: "top" });
  });

  it.each(["auto", "hidden"])(
    "stays below when a container with overflow %s cuts it above",
    (overflow) => {
      box.style.overflowY = overflow;
      box.getBoundingClientRect = () => new DOMRect(0, 500, 1000, 200);
      open(new DOMRect(100, 600, 220, 40));
      expect(place()).toMatchObject({ top: "46px", side: "bottom" });
    },
  );

  // The text of the option filters the list, which still fades out.
  it.each<[string, () => void]>([
    ["Enter", () => press("Enter")],
    ["Tab", () => press("Tab")],
    ["a click", () => content.querySelector<HTMLElement>("hp-combobox-option")!.click()],
  ])("stays 6px above the field when %s chooses an option", (_way, choose) => {
    open(new DOMRect(100, 600, 220, 40));
    press("ArrowDown");
    expect(place()).toMatchObject({ top: "-206px", side: "top" });
    choose();
    expect(combobox.open).toBe(false);
    expect(content.offsetHeight).toBe(ROW);
    expect(place()).toEqual({ left: "0px", top: "-56px", side: undefined, align: undefined });
  });

  it("looks for room with the size that the user sees inside a scaled ancestor", () => {
    // At half of its size, the list is 100px high. There are 124px below.
    Object.defineProperty(combobox, "offsetWidth", { value: 220 });
    open(new DOMRect(100, 550, 110, 20));
    expect(place().side).toBe("bottom");
  });

  it("does not take the rounding of a width for a scale", () => {
    // `offsetWidth` is an integer. There are 200.2px below, and the list is 200px high.
    Object.defineProperty(combobox, "offsetWidth", { value: 220 });
    open(new DOMRect(100, 453.8, 220.4, 40));
    expect(place().side).toBe("bottom");
  });

  it("shows the highlighted option again when it opens again", () => {
    open(new DOMRect(100, 100, 220, 40));
    combobox.openCombobox("last");
    combobox.open = false;
    const scroll = vi.spyOn(content.lastElementChild!, "scrollIntoView");
    const onHighlight = vi.fn();
    combobox.addEventListener("hp-highlight", onHighlight);
    combobox.open = true;
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(onHighlight).not.toHaveBeenCalled();
  });

  describe("while the user types", () => {
    it("has the size of the options that match before it chooses a side", () => {
      setField(new DOMRect(100, 600, 220, 40));
      type("ban");
      open(new DOMRect(100, 600, 220, 40));
      expect(place()).toMatchObject({ top: "46px", side: "bottom" });
    });

    it("stays above when the options that are left fit below", () => {
      open(new DOMRect(100, 600, 220, 40));
      type("ban");
      expect(place()).toMatchObject({ top: "-56px", side: "top" });
      type("nothing");
      type("ban");
      expect(place()).toMatchObject({ top: "-56px", side: "top" });
      type("");
      expect(place()).toMatchObject({ top: "-206px", side: "top" });
    });

    it("goes above when more options no longer fit below, and stays there", () => {
      type("ban");
      open(new DOMRect(100, 600, 220, 40));
      type("");
      expect(place()).toMatchObject({ side: "top" });
      type("ban");
      expect(place()).toMatchObject({ side: "top" });
    });

    it("chooses again when it opens again", () => {
      open(new DOMRect(100, 600, 220, 40));
      type("ban");
      combobox.open = false;
      combobox.open = true;
      expect(place()).toMatchObject({ side: "bottom" });
    });

    it("goes below when it no longer fits above", () => {
      open(new DOMRect(100, 600, 220, 40));
      setField(new DOMRect(100, 100, 220, 40));
      type("ap");
      expect(place()).toMatchObject({ top: "46px", side: "bottom" });
    });
  });

  it("moves to the left when it is wider than its field and does not fit", () => {
    open(new DOMRect(850, 100, 140, 40), { listWidth: 400 });
    expect(place().left).toBe("-250px");
  });

  it.each([
    ["the left", -40],
    ["the right", 900],
  ])("goes with a field that %s edge of the window cuts", (_edge, x) => {
    open(new DOMRect(x, 100, 220, 40));
    expect(place().left).toBe("0px");
  });

  describe("wider than its field, in a container at the right of the window", () => {
    const field = new DOMRect(780, 100, 200, 40);
    const cut = (overflow: string) => {
      box.style.overflowX = overflow;
      box.getBoundingClientRect = () => new DOMRect(760, 0, 240, 700);
    };

    it.each(["auto", "hidden"])("moves to the start of one with overflow %s", (overflow) => {
      cut(overflow);
      open(field, { listWidth: 400 });
      expect(place()).toMatchObject({ left: "-20px", top: "46px", side: "bottom" });
    });

    it("does not scroll the container to the side when the highlight moves", () => {
      cut("auto");
      for (const option of content.children) {
        option.scrollIntoView = () => box.scrollTo({ left: box.scrollLeft + 1 });
      }
      open(field, { listWidth: 400 });
      combobox.openCombobox("last");
      expect(box.scrollLeft).toBe(0);
    });

    it("moves past one that does not cut it", () => {
      cut("hidden");
      combobox.style.position = "fixed";
      open(field, { listWidth: 400 });
      expect(place().left).toBe("-180px");
      combobox.open = false;
      box.style.transform = "translate(0px, 0px)";
      combobox.open = true;
      expect(place().left).toBe("-20px");
    });
  });

  // The text of the list wraps by the room that it has to its right.
  describe("moved before its text got shorter", () => {
    let isShort: boolean;

    beforeEach(() => {
      isShort = false;
      const width = () => (isShort && parseFloat(content.style.left) === 0 ? 140 : 245);
      open(new DOMRect(860, 100, 140, 40));
      combobox.open = false;
      const rect = content.getBoundingClientRect;
      content.getBoundingClientRect = () => {
        const { x, y, height } = rect();
        return new DOMRect(x, y, width(), height);
      };
      Object.defineProperty(content, "offsetWidth", { get: width });
      combobox.open = true;
      expect(place().left).toBe("-105px");
      isShort = true;
    });

    it("has the place of the new text with the next key", () => {
      type("a");
      expect(place().left).toBe("0px");
    });

    it.each<[string, () => void]>([
      ["options", () => content.append(document.createElement("hp-combobox-option"))],
      ["text", () => (content.querySelector("hp-combobox-option")!.firstChild!.nodeValue = "B")],
    ])("has it when the page changes the %s while it is open", async (_name, change) => {
      change();
      await task();
      expect(place().left).toBe("0px");
    });
  });
});
