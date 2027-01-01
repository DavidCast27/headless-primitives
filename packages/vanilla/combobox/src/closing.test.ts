import { Layer } from "@headless-primitives/utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessCombobox } from "./combobox.js";

let combobox: HeadlessCombobox;
let input: HTMLInputElement;
let content: HTMLElement;
let inside: HTMLButtonElement;
let outside: HTMLButtonElement;
let events: string[];

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
/** A click closes the list one task later, after every handler of it. */
const afterClick = () => new Promise((resolve) => setTimeout(resolve));
const option = (value: string) => combobox.querySelector<HTMLElement>(`[value="${value}"]`)!;

function press(key: string, init: KeyboardEventInit = {}, target: Element = input) {
  const event = new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function type(text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

/** A press of a mouse on something that does not take the focus. */
function click(target: Element) {
  const init = { bubbles: true, cancelable: true, composed: true };
  target.dispatchEvent(new PointerEvent("pointerdown", init));
  target.dispatchEvent(new PointerEvent("pointerup", init));
  target.dispatchEvent(new MouseEvent("click", { ...init, detail: 1 }));
}

const markup = (id = "") => `
  <hp-combobox id="${id}">
    <hp-combobox-input></hp-combobox-input>
    <button type="button">Clear</button>
    <hp-combobox-content>
      <hp-combobox-option value="apple">Apple</hp-combobox-option>
      <hp-combobox-option value="banana">Banana</hp-combobox-option>
      <hp-combobox-option value="cherry" disabled>Cherry</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>`;

beforeEach(async () => {
  document.body.innerHTML = `${markup()}<button type="button" id="outside">Outside</button>`;
  combobox = document.querySelector("hp-combobox")!;
  // The root connects before hp-combobox-input has its input, and binds it in the next frame.
  await nextFrame();
  input = combobox.querySelector("input")!;
  content = combobox.querySelector("hp-combobox-content")!;
  inside = combobox.querySelector("button")!;
  outside = document.querySelector("#outside")!;
  events = [];
  for (const name of ["hp-open", "hp-change", "hp-close"]) {
    combobox.addEventListener(name, () => events.push(name));
  }
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("when the focus leaves", () => {
  it("closes and leaves the focus where it went", () => {
    input.focus();
    outside.focus();
    expect(combobox.open).toBe(false);
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(events).toEqual(["hp-open", "hp-close"]);
    expect(document.activeElement).toBe(outside);
  });

  it("removes the `open` attribute", async () => {
    input.focus();
    await combobox.updateComplete;
    expect(combobox.hasAttribute("open")).toBe(true);
    outside.focus();
    await combobox.updateComplete;
    expect(combobox.hasAttribute("open")).toBe(false);
  });

  it("stays open when the focus goes to another control of the combobox", () => {
    input.focus();
    inside.focus();
    expect(combobox.open).toBe(true);
    outside.focus();
    expect(combobox.open).toBe(false);
  });

  it("stays open when it never had the focus", () => {
    combobox.open = true;
    outside.focus();
    expect(combobox.open).toBe(true);
  });

  it("selects the option of a press that took the focus out of the input", () => {
    input.focus();
    input.blur();
    expect(combobox.open).toBe(true);
    click(option("banana"));
    expect(combobox.value).toBe("banana");
    expect(events).toEqual(["hp-open", "hp-change", "hp-close"]);
  });
});

it("reports hp-close after hp-change, also when a listener of hp-change moves the focus", () => {
  const order: string[] = [];
  const record = ({ type }: Event) => order.push(type);
  document.addEventListener("hp-change", record);
  document.addEventListener("hp-close", record);
  input.focus();
  combobox.addEventListener("hp-change", () => outside.focus());
  click(option("banana"));
  expect(order).toEqual(["hp-change", "hp-close"]);
  expect(combobox.open).toBe(false);
  expect(document.activeElement).toBe(outside);
  document.removeEventListener("hp-change", record);
  document.removeEventListener("hp-close", record);
});

describe("Tab", () => {
  it.each([{}, { shiftKey: true }, { altKey: true }])(
    "closes, and leaves the key to the browser, with %o",
    (init) => {
      input.focus();
      expect(press("Tab", init).defaultPrevented).toBe(false);
      expect(combobox.open).toBe(false);
      expect(combobox.value).toBeNull();
      expect(events).toEqual(["hp-open", "hp-close"]);
      expect(document.activeElement).toBe(input);
    },
  );

  it.each([
    ["ArrowDown", "banana"],
    ["Home", "apple"],
  ])("chooses the option that %s reached", (key, value) => {
    input.focus();
    press(key);
    press("Tab");
    expect(combobox.value).toBe(value);
    expect(combobox.open).toBe(false);
    expect(events).toEqual(["hp-open", "hp-change", "hp-close"]);
  });

  describe("when a listener moves the focus", () => {
    /** Chooses with `init`, and gives what the elements around the combobox hear of the key. */
    function chooseWithTab(init: KeyboardEventInit = {}) {
      const heard: string[] = [];
      const hear = ({ key }: KeyboardEvent) => heard.push(key);
      input.focus();
      press("ArrowDown");
      document.addEventListener("keydown", hear);
      const event = press("Tab", init);
      document.removeEventListener("keydown", hear);
      expect(combobox.value).toBe("banana");
      expect(events).toEqual(["hp-open", "hp-change", "hp-close"]);
      return { isCancelled: event.defaultPrevented, heard };
    }

    it.each([
      ["hp-change", {}],
      ["hp-change", { shiftKey: true }],
      ["hp-close", {}],
      ["hp-close", { shiftKey: true }],
    ])("in %s, nothing takes it further, with %o", (name, init) => {
      combobox.addEventListener(name, () => outside.focus());
      expect(chooseWithTab(init)).toEqual({ isCancelled: true, heard: [] });
      expect(document.activeElement).toBe(outside);
    });

    it("to another control of the combobox, nothing takes it further", () => {
      combobox.addEventListener("hp-close", () => inside.focus());
      expect(chooseWithTab()).toEqual({ isCancelled: true, heard: [] });
      expect(document.activeElement).toBe(inside);
    });

    it("in a shadow root, nothing takes it further", () => {
      const host = document.createElement("div");
      document.body.append(host);
      host.attachShadow({ mode: "open" }).append(combobox);
      combobox.addEventListener("hp-change", () => outside.focus());
      expect(chooseWithTab().isCancelled).toBe(true);
    });

    it.each([
      ["leaves it on no element", () => input.blur()],
      ["removes the combobox", () => combobox.remove()],
      ["does not move it", () => {}],
    ])("the key goes on when the listener %s", (_, act) => {
      combobox.addEventListener("hp-close", act);
      expect(chooseWithTab()).toEqual({ isCancelled: false, heard: ["Tab"] });
    });

    it("the key goes on in a shadow root when no listener moves it", () => {
      const host = document.createElement("div");
      document.body.append(host);
      host.attachShadow({ mode: "open" }).append(combobox);
      expect(chooseWithTab()).toEqual({ isCancelled: false, heard: ["Tab"] });
    });

    it("stops nothing after it removes the combobox, unless it moves it too", () => {
      combobox.addEventListener("hp-close", () => {
        combobox.remove();
        outside.focus();
      });
      expect(chooseWithTab().isCancelled).toBe(true);
    });
  });

  it("chooses no disabled option", () => {
    input.focus();
    press("End");
    press("Tab");
    expect(combobox.value).toBeNull();
    expect(combobox.open).toBe(false);
  });

  it("chooses nothing after the text changes", () => {
    input.focus();
    press("ArrowDown");
    type("a");
    press("Tab");
    expect(combobox.value).toBeNull();
    expect(combobox.open).toBe(false);
  });

  it("chooses nothing in a list that opened again", () => {
    input.focus();
    press("ArrowDown");
    press("Escape");
    press("ArrowDown");
    press("Tab");
    expect(combobox.value).toBeNull();
    expect(combobox.open).toBe(false);
  });

  it("chooses nothing that openCombobox() highlighted", () => {
    input.focus();
    combobox.close();
    combobox.openCombobox("first");
    press("Tab");
    expect(combobox.value).toBeNull();
  });

  it.each([{ ctrlKey: true }, { metaKey: true }])("does nothing with %o", (init) => {
    input.focus();
    press("ArrowDown");
    press("Tab", init);
    expect(combobox.open).toBe(true);
    expect(combobox.value).toBeNull();
  });

  it("does nothing when the page has cancelled it", () => {
    input.focus();
    press("ArrowDown");
    input.addEventListener("keydown", (event) => event.preventDefault(), { capture: true });
    press("Tab");
    expect(combobox.open).toBe(true);
    expect(combobox.value).toBeNull();
  });

  it("does nothing while the list is closed", () => {
    input.focus();
    press("ArrowDown");
    combobox.close();
    events.length = 0;
    press("Tab");
    expect(events).toEqual([]);
  });
});

describe("a press on a disabled option", () => {
  function isPressCancelled(target: Element, init: MouseEventInit = {}) {
    const event = new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      composed: true,
      ...init,
    });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  }

  it("does not take the focus from the input", () => {
    expect(isPressCancelled(option("cherry"))).toBe(true);
  });

  // `base.css` gives it `pointer-events: none`.
  it("does not take it when the press goes to what is behind the option", () => {
    option("cherry").getBoundingClientRect = () => new DOMRect(10, 100, 200, 20);
    expect(isPressCancelled(content, { clientX: 20, clientY: 110 })).toBe(true);
    expect(isPressCancelled(content, { clientX: 20, clientY: 90 })).toBe(false);
    expect(isPressCancelled(content, { clientX: 20, clientY: 130 })).toBe(false);
    expect(isPressCancelled(content, { clientX: 5, clientY: 110 })).toBe(false);
    expect(isPressCancelled(content, { clientX: 220, clientY: 110 })).toBe(false);
    // Something over the option.
    const header = document.createElement("div");
    content.append(header);
    expect(isPressCancelled(header, { clientX: 20, clientY: 110 })).toBe(false);
  });

  it("leaves alone a control inside it, and the rest of the list", () => {
    option("cherry").insertAdjacentHTML("beforeend", "<input>");
    expect(isPressCancelled(option("cherry").querySelector("input")!)).toBe(false);
    expect(isPressCancelled(option("banana"))).toBe(false);
    expect(isPressCancelled(content)).toBe(false);
  });
});

describe("a key that an input method uses", () => {
  const COMPOSING = [{ isComposing: true }, { keyCode: 229 }];
  const KEYS = ["Enter", "Escape", "ArrowDown", "ArrowUp", "Home", "End", "Tab"];

  it.each(COMPOSING.flatMap((init) => KEYS.map((key) => ({ key, init }))))(
    "does nothing: $key with $init",
    ({ key, init }) => {
      input.focus();
      type("a");
      press("ArrowDown");
      const highlighted = input.getAttribute("aria-activedescendant");
      expect(press(key, init).defaultPrevented).toBe(false);
      expect(combobox.open).toBe(true);
      expect(combobox.value).toBeNull();
      expect(input.getAttribute("aria-activedescendant")).toBe(highlighted);
      expect(events).toEqual(["hp-open"]);
    },
  );

  it("does not open the list", () => {
    input.focus();
    press("Escape");
    press("ArrowDown", { isComposing: true });
    expect(combobox.open).toBe(false);
  });

  it("is followed by keys that work", () => {
    input.focus();
    press("Enter", { isComposing: true });
    press("Enter");
    expect(combobox.value).toBe("apple");
  });
});

describe("disabled while it is open", () => {
  it.each([
    ["hp-combobox", () => (combobox.disabled = true)],
    ["the attribute of hp-combobox", () => combobox.setAttribute("disabled", "")],
    [
      "hp-combobox-input",
      () => ((combobox.querySelector("hp-combobox-input") as HeadlessCombobox).disabled = true),
    ],
  ])("closes with %s", async (_name, disable) => {
    input.focus();
    disable();
    expect(combobox.open).toBe(false);
    await combobox.updateComplete;
    await nextFrame();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("does not move the focus to the input that it disables", () => {
    inside.focus();
    combobox.open = true;
    combobox.disabled = true;
    expect(document.activeElement).toBe(inside);
  });

  it.each(["hp-combobox", "hp-combobox-input"])(
    "changes no value with a click on an option, with %s disabled",
    (name) => {
      const part = document.querySelector(name) as HeadlessCombobox;
      part.disabled = true;
      combobox.open = true;
      click(option("banana"));
      expect(combobox.value).toBeNull();
      expect(events).toEqual(["hp-open"]);
    },
  );

  it("stays open when the page writes `disabled` again", () => {
    combobox.disabled = true;
    combobox.open = true;
    combobox.disabled = true;
    expect(combobox.open).toBe(true);
  });

  it("still changes its value with select()", () => {
    combobox.disabled = true;
    combobox.select("banana");
    expect(combobox.value).toBe("banana");
  });
});

describe("a button outside", () => {
  it.each([
    ["openCombobox()", () => combobox.openCombobox()],
    ["toggle()", () => combobox.toggle()],
    ["open = true", () => (combobox.open = true)],
  ])("opens it with %s, and the next click outside closes it", async (_name, open) => {
    outside.addEventListener("click", open, { once: true });
    click(outside);
    await afterClick();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);

    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes it with toggle(), once", async () => {
    combobox.open = true;
    outside.addEventListener("click", () => combobox.toggle());
    click(outside);
    await afterClick();
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("closes it when it stops its click", async () => {
    combobox.open = true;
    outside.addEventListener("click", (event) => event.stopPropagation());
    click(outside);
    await afterClick();
    expect(combobox.open).toBe(false);
  });
});

describe("with other layers and moves", () => {
  it("closes with an Escape only the one that opened last", async () => {
    document.body.insertAdjacentHTML("beforeend", markup("other"));
    await nextFrame();
    const other = document.querySelector<HeadlessCombobox>("#other")!;
    other.open = true;
    combobox.open = true;
    press("Escape", {}, document.body);
    expect([combobox.open, other.open]).toEqual([false, true]);
    press("Escape", {}, document.body);
    expect(other.open).toBe(false);
  });

  it.each([
    ["", (panel: HTMLElement) => panel],
    [", in a shadow root", (panel: HTMLElement) => panel.attachShadow({ mode: "open" })],
  ])("reports hp-close before the layer around that a listener closes%s", (_, placeIn) => {
    const panel = document.createElement("div");
    document.body.append(panel);
    placeIn(panel).append(combobox);
    const around = new Layer({
      root: panel,
      content: () => panel,
      onClose: () => {},
    });
    around.open();
    input.focus();
    combobox.addEventListener("hp-change", () => {
      around.close();
      events.push("closed around");
    });
    click(option("banana"));
    expect(events).toEqual(["hp-open", "hp-change", "hp-close", "closed around"]);
    expect(combobox.open).toBe(false);
  });

  it("closes with an Escape when it opened before its content arrived", () => {
    content.remove();
    combobox.open = true;
    press("Escape", {}, document.body);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("leaves an Escape that something else used", () => {
    input.focus();
    input.addEventListener("keydown", (event) => event.preventDefault());
    press("Escape");
    expect(combobox.open).toBe(true);
  });

  it("stays open when it is moved, and closes as before", async () => {
    combobox.open = true;
    const place = document.createElement("div");
    document.body.append(place);
    place.append(combobox);
    await nextFrame();
    expect(combobox.open).toBe(true);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(events).toEqual(["hp-open"]);
    press("Escape", {}, document.body);
    expect(events).toEqual(["hp-open", "hp-close"]);
  });

  it("does not place its list while it is out of the document", async () => {
    combobox.open = true;
    combobox.remove();
    combobox.value = "apple";
    const read = vi.spyOn(combobox, "getBoundingClientRect");
    await nextFrame();
    await nextFrame();
    expect(read).not.toHaveBeenCalled();
    document.body.append(combobox);
    await nextFrame();
    expect(read).toHaveBeenCalled();
  });

  it("gives the focus back without a scroll when a resize closes it", () => {
    inside.focus();
    combobox.open = true;
    const focus = vi.spyOn(input, "focus");
    window.dispatchEvent(new Event("resize"));
    expect(combobox.open).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });
});

describe("what opens it", () => {
  const closeWithFocus = () => {
    input.focus();
    press("Escape");
    expect(document.activeElement).toBe(input);
    events.length = 0;
  };

  it("is a click on the input that has the focus", () => {
    closeWithFocus();
    click(input);
    expect(events).toEqual(["hp-open"]);
  });

  it("is the first press on the input, once", async () => {
    const init = { bubbles: true, composed: true };
    input.dispatchEvent(new PointerEvent("pointerdown", init));
    input.focus();
    input.dispatchEvent(new PointerEvent("pointerup", init));
    input.dispatchEvent(new MouseEvent("click", { ...init, detail: 1 }));
    await afterClick();
    expect(combobox.open).toBe(true);
    expect(events).toEqual(["hp-open"]);
  });

  it("is not a click on the input while the list is open: it stays open", async () => {
    input.focus();
    click(input);
    await afterClick();
    expect(events).toEqual(["hp-open"]);
  });

  // happy-dom does not send the click of a label, so the tests look at what stops it.
  describe("is not the click that a label around it would send after a choice", () => {
    function isClickCancelled(target: Element) {
      let isCancelled: boolean | undefined;
      const note = (event: Event) => (isCancelled = event.defaultPrevented);
      document.body.addEventListener("click", note, { once: true });
      input.focus();
      click(target);
      expect(combobox.value).toBe("banana");
      return isCancelled;
    }

    function wrapInLabel() {
      const label = document.createElement("label");
      document.body.append(label);
      label.append(combobox);
    }

    it("with a label", () => {
      wrapInLabel();
      expect(isClickCancelled(option("banana"))).toBe(true);
    });

    it("and without one, the click is left alone", () => {
      expect(isClickCancelled(option("banana"))).toBe(false);
    });

    // The browser does not send it from a control inside the label.
    it("and the click on a control inside the option is left alone", () => {
      wrapInLabel();
      option("banana").insertAdjacentHTML("beforeend", `<a href="#banana"><b>Link</b></a>`);
      expect(isClickCancelled(option("banana").querySelector("b")!)).toBe(false);
    });
  });

  it("is not a click on the input of a disabled one", () => {
    combobox.disabled = true;
    click(input);
    expect(combobox.open).toBe(false);
  });

  // The browser sends the same `focus` to the input when the window gets the focus back.
  describe("not the window that gets the focus back", () => {
    const leaveWindow = () => window.dispatchEvent(new FocusEvent("blur"));
    const focusInput = () => input.dispatchEvent(new FocusEvent("focus"));
    const comeBack = () => {
      window.dispatchEvent(new FocusEvent("focus"));
      focusInput();
    };

    it("with the list closed", () => {
      closeWithFocus();
      leaveWindow();
      comeBack();
      expect(events).toEqual([]);
    });

    it("with the list open, which stays open", () => {
      input.focus();
      leaveWindow();
      comeBack();
      expect(events).toEqual(["hp-open"]);
    });

    it("but the next focus of the user", async () => {
      closeWithFocus();
      leaveWindow();
      comeBack();
      await afterClick();
      outside.focus();
      input.focus();
      expect(events).toEqual(["hp-open"]);
    });

    it("but a focus that comes later, when the page moved the focus in the meantime", async () => {
      closeWithFocus();
      leaveWindow();
      outside.focus();
      window.dispatchEvent(new FocusEvent("focus"));
      await afterClick();
      input.focus();
      expect(events).toEqual(["hp-open"]);
    });

    it("but the user, when the focus was somewhere else", () => {
      outside.focus();
      leaveWindow();
      window.dispatchEvent(new FocusEvent("focus"));
      input.focus();
      expect(events).toEqual(["hp-open"]);
    });
  });

  describe("not a menu or a modal that gives the focus back", () => {
    it.each([
      [`role="menu"`, false],
      [`role="dialog" aria-modal="true"`, false],
      [`role="dialog"`, true],
    ])("from %s: %s", (attributes, opens) => {
      document.body.insertAdjacentHTML(
        "beforeend",
        `<div ${attributes}><button id="item">Item</button></div>`,
      );
      document.querySelector<HTMLElement>("#item")!.focus();
      input.focus();
      expect(combobox.open).toBe(opens);
    });

    // The browser moves the focus after every listener of the key.
    it("but Tab from a menu of the page", () => {
      document.body.insertAdjacentHTML("beforeend", `<div role="menu"><button>Item</button></div>`);
      const item = document.querySelector<HTMLElement>('[role="menu"] button')!;
      item.focus();
      press("Tab", {}, item);
      input.focus();
      expect(combobox.open).toBe(true);
    });

    it("with Tab, when the menu moves the focus in a listener of the key", () => {
      document.body.insertAdjacentHTML("beforeend", `<div role="menu"><button>Item</button></div>`);
      const item = document.querySelector<HTMLElement>('[role="menu"] button')!;
      item.focus();
      item.addEventListener("keydown", () => input.focus());
      press("Tab", {}, item);
      expect(events).toEqual([]);
    });

    // The browser sends the click of Enter after the listeners of the key.
    it("with Enter on an item", () => {
      document.body.insertAdjacentHTML("beforeend", `<div role="menu"><button>Item</button></div>`);
      const item = document.querySelector<HTMLElement>('[role="menu"] button')!;
      item.focus();
      press("Enter", {}, item);
      input.focus();
      expect(events).toEqual([]);
    });

    it("after a Tab that the menu cancelled", () => {
      document.body.insertAdjacentHTML("beforeend", `<div role="menu"><button>Item</button></div>`);
      const item = document.querySelector<HTMLElement>('[role="menu"] button')!;
      item.focus();
      item.addEventListener("keydown", (event) => event.preventDefault());
      press("Tab", {}, item);
      input.focus();
      expect(events).toEqual([]);
    });

    it("some time after a Tab", async () => {
      document.body.insertAdjacentHTML("beforeend", `<div role="menu"><button>Item</button></div>`);
      const item = document.querySelector<HTMLElement>('[role="menu"] button')!;
      item.focus();
      press("Tab", {}, item);
      await afterClick();
      input.focus();
      expect(events).toEqual([]);
    });

    it("from a native dialog", () => {
      document.body.insertAdjacentHTML("beforeend", `<dialog open><button>Item</button></dialog>`);
      const dialog = document.querySelector("dialog")!;
      dialog.querySelector("button")!.focus();
      dialog.removeAttribute("open");
      input.focus();
      expect(combobox.open).toBe(false);
    });

    it("but a control of the modal around the shadow root that it is in", () => {
      const modal = document.createElement("div");
      modal.setAttribute("aria-modal", "true");
      const host = document.createElement("div");
      document.body.append(modal);
      modal.append(outside, host);
      host.attachShadow({ mode: "open" }).append(combobox);
      outside.focus();
      input.focus();
      expect(combobox.open).toBe(true);
    });

    it("but a control beside it in the same modal", () => {
      const modal = document.createElement("div");
      modal.setAttribute("aria-modal", "true");
      document.body.append(modal);
      modal.append(outside, combobox);
      outside.focus();
      input.focus();
      expect(combobox.open).toBe(true);
    });
  });
});

describe("aria-activedescendant", () => {
  it.each([
    ["Escape", () => press("Escape")],
    ["a choice", () => press("Enter")],
    ["Tab", () => press("Tab")],
    ["the focus that leaves", () => outside.focus()],
    ["close()", () => combobox.close()],
    ["open = false", () => (combobox.open = false)],
  ])("is removed when the list closes with %s", (_name, close) => {
    input.focus();
    expect(input.getAttribute("aria-activedescendant")).toBe(option("apple").id);
    close();
    expect(combobox.open).toBe(false);
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("is not written while the list is closed", () => {
    press("End");
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("names the same option when the list opens again", () => {
    input.focus();
    press("ArrowDown");
    press("Escape");
    press("ArrowDown");
    expect(input.getAttribute("aria-activedescendant")).toBe(option("banana").id);
    expect(option("banana").hasAttribute("data-highlighted")).toBe(true);
  });
});
