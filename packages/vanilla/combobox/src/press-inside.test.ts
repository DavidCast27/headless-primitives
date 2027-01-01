import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

// A press on the input opens the list, and the list may scroll the page before the button is
// released. The pointer is then over another element, and the browser sends the `click` to the
// closest element that contains both: one outside the combobox. happy-dom has no layout, so the
// tests send that click themselves.
describe("hp-combobox and a click whose press began inside it", () => {
  let combobox: HeadlessCombobox;
  let input: HTMLInputElement;
  let content: HTMLElement;
  let outside: HTMLButtonElement;
  let events: string[];

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  // A click closes the list one task later, after every handler of it.
  const task = () => new Promise((resolve) => setTimeout(resolve));
  const pressOn = (target: Element) =>
    target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));
  // `detail` counts the clicks of the pointer. It is 0 for a click from the keyboard or from code.
  const clickOn = (target: Element, detail = 1) =>
    target.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail }));
  // What a browser does with a press on the input: it takes focus, which opens the list.
  const pressInput = () => {
    pressOn(input);
    input.focus();
  };

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-combobox>
        <hp-combobox-input></hp-combobox-input>
        <hp-combobox-content>
          <button id="more">More</button>
          <hp-combobox-option value="apple">Apple</hp-combobox-option>
          <hp-combobox-option value="banana">Banana</hp-combobox-option>
        </hp-combobox-content>
      </hp-combobox>
      <button id="outside">Outside</button>`;
    combobox = document.querySelector("hp-combobox")!;
    content = combobox.querySelector("hp-combobox-content")!;
    outside = document.querySelector("#outside")!;
    // The root connects before hp-combobox-input has its input, and binds it in the next frame.
    await nextFrame();
    input = combobox.querySelector("input")!;
    events = [];
    for (const name of ["hp-open", "hp-close", "hp-change"]) {
      combobox.addEventListener(name, () => events.push(name));
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // happy-dom keeps the listeners of a combobox that is removed while it is open
    combobox.open = false;
    document.body.replaceChildren();
  });

  it("stays open when the press that opened it is released outside the combobox", async () => {
    pressInput();
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it("stays open, and selects nothing, when a press on an option is released outside", async () => {
    pressInput();
    clickOn(input);
    pressOn(combobox.querySelector('[value="banana"]')!);
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it("stays open when a press on a control in the content is released outside", async () => {
    pressInput();
    clickOn(input);
    pressOn(content.querySelector("#more")!);
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(true);
  });

  it("stays open when the press began in a combobox in a shadow root", async () => {
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).append(combobox);
    document.body.append(host);
    pressInput();
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(true);
  });

  it("closes on a press and a click outside", async () => {
    pressInput();
    clickOn(input);
    pressOn(outside);
    clickOn(outside);
    await task();
    expect(combobox.open).toBe(false);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes on a click whose press began outside, wherever it is released", async () => {
    input.focus();
    pressOn(outside);
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(false);
  });

  // A label, for example, sends a second click to its control.
  it("ignores a click of the pointer with no press of its own", async () => {
    pressInput();
    clickOn(input);
    clickOn(outside);
    await task();
    expect(combobox.open).toBe(true);
  });

  // The browser sends no click after a press that ends in a drag or that it cancels.
  describe("after a press inside that had no click", () => {
    beforeEach(() => {
      pressInput();
    });

    it("closes on the next press and click outside", async () => {
      pressOn(outside);
      clickOn(outside);
      await task();
      expect(combobox.open).toBe(false);
    });

    it("closes on a click from the keyboard on a button outside", async () => {
      clickOn(outside, 0);
      await task();
      expect(combobox.open).toBe(false);
    });

    it("closes on a click from code outside", async () => {
      outside.click();
      await task();
      expect(combobox.open).toBe(false);
    });
  });

  // The page may stop the event before it reaches the document.
  it("stays open when a listener of the page stops the press on the input", async () => {
    input.addEventListener("pointerdown", (event) => event.stopPropagation());
    pressInput();
    clickOn(document.body);
    await task();
    expect(combobox.open).toBe(true);
  });

  it("leaves no press listener on the document when it is removed", () => {
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    combobox.remove();
    document.body.prepend(combobox);
    const added = add.mock.calls.filter(([type]) => type === "pointerdown");
    expect(added).toHaveLength(1);
    expect(remove.mock.calls).toContainEqual(added[0]);
  });

  // A popover, for example, closes on the click that the combobox ignores, before or after the
  // combobox gets it.
  describe("when the same click closes what contains it", () => {
    let panel: HTMLElement;

    beforeEach(() => {
      panel = document.createElement("div");
      panel.dataset.state = "open";
      document.body.append(panel);
    });

    const closePanel = () => {
      panel.dataset.state = "closed";
    };

    it.each([
      ["before", true],
      ["after", false],
    ])("closes with a panel that closes %s it gets the click", async (_name, capture) => {
      panel.append(combobox);
      pressInput();
      document.addEventListener("click", closePanel, { capture, once: true });
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(false);
      expect(input.getAttribute("aria-expanded")).toBe("false");
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("closes with a panel around the shadow root that it is in", async () => {
      const host = document.createElement("div");
      host.attachShadow({ mode: "open" }).append(combobox);
      panel.append(host);
      pressInput();
      document.addEventListener("click", closePanel, { once: true });
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(false);
    });

    // A panel of the page has no data-state, only styles. The test answers for the browser.
    it("closes when its input is no longer visible", async () => {
      panel.append(combobox);
      pressInput();
      input.checkVisibility = () => false;
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(false);
    });

    // hp-context-menu-trigger and hp-hover-card have that state while their content is visible.
    it("stays open in an element that was already closed at the press", async () => {
      closePanel();
      panel.append(combobox);
      pressInput();
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    });

    it("closes with a panel inside an element that was already closed at the press", async () => {
      const card = document.createElement("div");
      card.dataset.state = "closed";
      document.body.append(card);
      card.append(panel);
      panel.append(combobox);
      pressInput();
      document.addEventListener("click", closePanel, { once: true });
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(false);
    });

    it("stays open when the page writes data-state on the combobox itself", async () => {
      pressInput();
      combobox.dataset.state = "closed";
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(true);
    });

    it("stays open when it left the panel before the click", async () => {
      panel.append(combobox);
      pressInput();
      document.body.prepend(combobox);
      document.addEventListener("click", closePanel, { once: true });
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(true);
    });

    it("stays open in a panel that stays open", async () => {
      panel.append(combobox);
      pressInput();
      input.checkVisibility = () => true;
      clickOn(document.body);
      await task();
      expect(combobox.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    });
  });
});
