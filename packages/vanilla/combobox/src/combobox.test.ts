import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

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

    it("stays open on a click inside the content", () => {
      text.click();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("stays open on a click on the input", () => {
      input.click();
      expect(content.getAttribute("data-state")).toBe("open");
    });

    it("selects the option that is clicked", () => {
      (root.querySelector('[value="banana"]') as HTMLElement).click();
      expect(root.value).toBe("banana");
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a click outside it in the same shadow root", () => {
      sibling.click();
      expect(content.getAttribute("data-state")).toBe("closed");
    });

    it("closes on a click in the page", () => {
      inPage.click();
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  it("stays open on a click on an element in the content that its click handler removes", () => {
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
  // Focus opens the list, and keeps close() from opening it again.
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
  ])("is removed when the list closes with %s", (_how, close) => {
    open();
    key("ArrowDown");
    expectHighlight("banana");
    close();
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
