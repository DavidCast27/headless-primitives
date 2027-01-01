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

  beforeEach(() => {
    combobox = document.createElement("hp-combobox");
    combobox.innerHTML = `
      <hp-combobox-input></hp-combobox-input>
      <hp-combobox-content>
        <hp-combobox-option value="apple">Apple</hp-combobox-option>
        <hp-combobox-option value="banana">Banana</hp-combobox-option>
        <hp-combobox-option value="cherry">Cherry</hp-combobox-option>
      </hp-combobox-content>`;
    document.body.appendChild(combobox);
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
