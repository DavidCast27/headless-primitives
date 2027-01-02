import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type { HeadlessPinInput } from "./pin-input.js";

describe("HpPinInput", () => {
  let el: HeadlessPinInput;

  beforeEach(() => {
    el = document.createElement("hp-pin-input") as HeadlessPinInput;
    document.body.appendChild(el);
  });

  afterEach(() => {
    el.remove();
  });

  // ── Identity ──────────────────────────────────────────────────────────────

  it('sets data-hp-component="pin-input"', () => {
    expect(el.getAttribute("data-hp-component")).toBe("pin-input");
  });

  it('sets role="group"', () => {
    expect(el.getAttribute("role")).toBe("group");
  });

  it('sets data-state="incomplete" by default', () => {
    expect(el.getAttribute("data-state")).toBe("incomplete");
  });

  it('sets data-type="numeric" by default', () => {
    expect(el.getAttribute("data-type")).toBe("numeric");
  });

  it('sets aria-disabled="false" by default', () => {
    expect(el.getAttribute("aria-disabled")).toBe("false");
  });

  // ── Slot creation ─────────────────────────────────────────────────────────

  it("creates 4 input slots by default", () => {
    const inputs = el.querySelectorAll("input");
    expect(inputs.length).toBe(4);
  });

  it("creates the correct number of slots for a custom length", () => {
    const el2 = document.createElement("hp-pin-input") as HeadlessPinInput;
    el2.setAttribute("length", "6");
    document.body.appendChild(el2);
    expect(el2.querySelectorAll("input").length).toBe(6);
    el2.remove();
  });

  it("sets data-hp-pin-slot index on each input", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input[data-hp-pin-slot]");
    expect(inputs.length).toBe(4);
    inputs.forEach((input, i) => {
      expect(input.getAttribute("data-hp-pin-slot")).toBe(String(i));
    });
  });

  it("sets inputmode=numeric on slots when type is numeric", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.inputMode).toBe("numeric");
    });
  });

  it("sets inputmode=text on slots when type is alphanumeric", () => {
    el.type = "alphanumeric";
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.inputMode).toBe("text");
    });
  });

  it("sets placeholder on each slot", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.placeholder).toBe("○");
    });
  });

  it("uses custom placeholder when set", () => {
    el.placeholder = "_";
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.placeholder).toBe("_");
    });
  });

  // ── Value ─────────────────────────────────────────────────────────────────

  it("returns empty string as value when no slots filled", () => {
    expect(el.value).toBe("");
  });

  it("returns combined value of all filled slots", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs[0].value = "1";
    inputs[1].value = "2";
    inputs[2].value = "3";
    inputs[3].value = "4";
    expect(el.value).toBe("1234");
  });

  // ── data-state ────────────────────────────────────────────────────────────

  it('sets data-state="complete" when all slots filled via input event', () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      input.value = "1";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(el.getAttribute("data-state")).toBe("complete");
  });

  it('data-state remains "incomplete" when not all slots are filled', () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs[0].value = "1";
    inputs[0].dispatchEvent(new Event("input", { bubbles: true }));
    expect(el.getAttribute("data-state")).toBe("incomplete");
  });

  // ── Events ────────────────────────────────────────────────────────────────

  it("emits hp-change when a slot receives input", () => {
    let detail: unknown = null;
    el.addEventListener("hp-change", (e: Event) => {
      detail = (e as CustomEvent).detail;
    });
    const input = el.querySelector<HTMLInputElement>("input")!;
    input.value = "5";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(detail).toBeDefined();
    expect((detail as { value: string }).value).toBe("5");
  });

  it("emits hp-complete when all slots are filled", () => {
    let completeDetail: unknown = null;
    el.addEventListener("hp-complete", (e: Event) => {
      completeDetail = (e as CustomEvent).detail;
    });
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      input.value = "1";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(completeDetail).toBeDefined();
    expect((completeDetail as { value: string }).value).toBe("1111");
  });

  it("does not emit hp-complete when slots are only partially filled", () => {
    let fired = false;
    el.addEventListener("hp-complete", () => {
      fired = true;
    });
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs[0].value = "1";
    inputs[0].dispatchEvent(new Event("input", { bubbles: true }));
    expect(fired).toBe(false);
  });

  // ── Keyboard — Backspace ──────────────────────────────────────────────────

  it("clears the current slot on Backspace when it has a value", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs[1].value = "3";
    inputs[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
    expect(inputs[1].value).toBe("");
  });

  it("clears the previous slot and moves focus back on Backspace from empty slot", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs[1].value = "7";
    // inputs[2] is empty; press Backspace on it
    inputs[2].dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true }));
    expect(inputs[1].value).toBe("");
  });

  // ── Keyboard — Arrow navigation ───────────────────────────────────────────

  it("moves focus left on ArrowLeft", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    let focused: Element | null = null;
    inputs[0].addEventListener("focus", () => {
      focused = inputs[0];
    });
    inputs[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    expect(focused).toBe(inputs[0]);
  });

  it("moves focus right on ArrowRight", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    let focused: Element | null = null;
    inputs[1].addEventListener("focus", () => {
      focused = inputs[1];
    });
    inputs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    expect(focused).toBe(inputs[1]);
  });

  it("moves focus to first slot on Home", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    let focused: Element | null = null;
    inputs[0].addEventListener("focus", () => {
      focused = inputs[0];
    });
    inputs[3].dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    expect(focused).toBe(inputs[0]);
  });

  it("moves focus to last slot on End", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    let focused: Element | null = null;
    inputs[3].addEventListener("focus", () => {
      focused = inputs[3];
    });
    inputs[0].dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    expect(focused).toBe(inputs[3]);
  });

  // ── Paste ─────────────────────────────────────────────────────────────────

  it("distributes pasted text across slots starting from focused slot", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    const clipboardData = {
      getData: (_type: string) => "1234",
    };
    inputs[0].dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        clipboardData: clipboardData as unknown as DataTransfer,
      }),
    );
    expect(inputs[0].value).toBe("1");
    expect(inputs[1].value).toBe("2");
    expect(inputs[2].value).toBe("3");
    expect(inputs[3].value).toBe("4");
  });

  it("filters non-numeric chars from paste in numeric mode", () => {
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    const clipboardData = { getData: (_type: string) => "1a2b" };
    inputs[0].dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        clipboardData: clipboardData as unknown as DataTransfer,
      }),
    );
    expect(inputs[0].value).toBe("1");
    expect(inputs[1].value).toBe("2");
    expect(inputs[2].value).toBe("");
  });

  // ── Disabled ──────────────────────────────────────────────────────────────

  it('sets aria-disabled="true" and disables inputs when disabled=true', () => {
    el.disabled = true;
    expect(el.getAttribute("aria-disabled")).toBe("true");
    const inputs = el.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.disabled).toBe(true);
    });
  });

  it("reflects disabled attribute from DOM", () => {
    const el2 = document.createElement("hp-pin-input") as HeadlessPinInput;
    el2.setAttribute("disabled", "");
    document.body.appendChild(el2);
    expect(el2.getAttribute("aria-disabled")).toBe("true");
    const inputs = el2.querySelectorAll<HTMLInputElement>("input");
    inputs.forEach((input) => {
      expect(input.disabled).toBe(true);
    });
    el2.remove();
  });

  // ── Type validation ───────────────────────────────────────────────────────

  it("accepts alphanumeric type", () => {
    el.type = "alphanumeric";
    expect(el.type).toBe("alphanumeric");
    expect(el.getAttribute("data-type")).toBe("alphanumeric");
  });

  it("falls back to numeric for invalid type", () => {
    // @ts-ignore
    el.type = "invalid";
    expect(el.type).toBe("numeric");
  });

  // ── Input value filtering ─────────────────────────────────────────────────

  it("strips non-numeric characters from input in numeric mode", () => {
    const input = el.querySelector<HTMLInputElement>("input")!;
    input.value = "a";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("");
  });

  it("allows alphanumeric characters in alphanumeric mode", () => {
    el.type = "alphanumeric";
    const input = el.querySelector<HTMLInputElement>("input")!;
    input.value = "A";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(input.value).toBe("A");
  });

  // ── Length change ─────────────────────────────────────────────────────────

  it("rebuilds slots when length attribute changes", () => {
    el.setAttribute("length", "6");
    expect(el.querySelectorAll("input").length).toBe(6);
  });

  it("rebuilds slots when length property changes", () => {
    el.length = 3;
    expect(el.querySelectorAll("input").length).toBe(3);
  });
});

describe("HpPinInput moved or cloned", () => {
  let origin: HTMLElement;
  let target: HTMLElement;
  let pin: HeadlessPinInput;

  /** Connects the elements after their children exist, as a browser does and happy-dom does not. */
  const setMarkup = (parent: Element, html: string) => {
    const template = document.createElement("template");
    template.innerHTML = html;
    parent.replaceChildren(template.content.cloneNode(true));
  };

  /** happy-dom runs no callbacks for `append()` alone when the element is in the document. */
  const move = (element: Element, parent: Element) => {
    element.remove();
    parent.append(element);
  };

  beforeEach(() => {
    setMarkup(document.body, `<div><hp-pin-input length="4"></hp-pin-input></div><div></div>`);
    [origin, target] = Array.from(document.body.children) as HTMLElement[];
    pin = origin.querySelector("hp-pin-input")!;
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  const slots = (root: Element) =>
    Array.from(root.querySelectorAll<HTMLInputElement>("[data-hp-pin-slot]"));

  const type = (root: Element, index: number, text: string) => {
    for (const [i, char] of Array.from(text).entries()) {
      const slot = slots(root)[index + i];
      slot.value = char;
      slot.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  it("keeps its boxes and its value when it is moved", () => {
    type(pin, 0, "12");
    const before = slots(pin);
    move(pin, target);
    expect(slots(pin)).toEqual(before);
    expect(pin.value).toBe("12");
    type(pin, 2, "34");
    expect(pin.value).toBe("1234");
    expect(pin.getAttribute("data-state")).toBe("complete");
  });

  it("emits once for each character after it is removed and added again", () => {
    for (let i = 0; i < 3; i++) {
      pin.remove();
      target.append(pin);
    }
    const values: string[] = [];
    pin.addEventListener("hp-change", (e) => values.push((e as CustomEvent).detail.value));
    type(pin, 0, "12");
    expect(values).toEqual(["1", "12"]);
    expect(slots(pin)).toHaveLength(4);
  });

  it("keeps the properties that differ from its attributes when it is moved", () => {
    pin.length = 6;
    pin.type = "alphanumeric";
    type(pin, 0, "ab");
    move(pin, target);
    expect(pin.length).toBe(6);
    expect(pin.type).toBe("alphanumeric");
    expect(pin.value).toBe("ab");
  });

  it("applies a length that changed while it was removed", () => {
    pin.remove();
    pin.length = 3;
    target.append(pin);
    expect(slots(pin)).toHaveLength(3);
  });

  it.each([
    ["4px", 4],
    ["6px", 6],
    ["1e1", 1],
  ])("reads the length attribute %s as %i, in the document or out of it", (text, length) => {
    const connected = document.createElement("hp-pin-input") as HeadlessPinInput;
    target.append(connected);
    connected.setAttribute("length", text);
    pin.remove();
    pin.setAttribute("length", text);
    target.append(pin);
    for (const each of [connected, pin]) {
      expect(each.length).toBe(length);
      expect(slots(each)).toHaveLength(length);
    }
  });

  it.each([
    ["4px", 4],
    ["1e1", 1],
    ["abc", 4],
  ])("reads the length attribute %s as %i each time that it is written", (text, length) => {
    const expectLength = () => {
      expect(pin.length).toBe(length);
      expect(slots(pin)).toHaveLength(length);
    };
    pin.setAttribute("length", text);
    pin.setAttribute("length", text);
    expectLength();
    pin.remove();
    pin.setAttribute("length", text);
    pin.setAttribute("length", text);
    target.append(pin);
    expectLength();
  });

  it("builds its boxes again when they were deleted", () => {
    pin.replaceChildren();
    move(pin, target);
    expect(slots(pin)).toHaveLength(4);
    type(pin, 0, "1");
    expect(pin.value).toBe("1");
  });

  it.each<[string, () => void]>([
    ["cloneNode", () => target.append(pin.cloneNode(true))],
    ["innerHTML", () => setMarkup(target, pin.outerHTML)],
  ])("starts empty, with one set of boxes, in a copy made with %s", (_, copy) => {
    type(pin, 0, "1234");
    copy();
    const copied = target.querySelector<HeadlessPinInput>("hp-pin-input")!;
    expect(slots(copied)).toHaveLength(4);
    expect(copied.value).toBe("");
    expect(copied.getAttribute("data-state")).toBe("incomplete");
    type(copied, 0, "98");
    expect(copied.value).toBe("98");
    expect(pin.value).toBe("1234");
  });

  it("can be reached with Tab in a copy of one whose boxes a toolbar took out of the tab order", () => {
    for (const slot of slots(pin)) slot.setAttribute("tabindex", "-1");
    target.append(pin.cloneNode(true));
    expect(slots(target).some((slot) => slot.hasAttribute("tabindex"))).toBe(false);
    move(pin, target);
    expect(slots(pin).every((slot) => slot.getAttribute("tabindex") === "-1")).toBe(true);
  });

  it("keeps the attributes that the author wrote on a box in a copy", () => {
    slots(pin)[0].name = "first";
    target.append(pin.cloneNode(true));
    expect(slots(target)[0].name).toBe("first");
  });

  it("keeps the inputs that the author wrote", () => {
    const own = document.createElement("input");
    own.value = "mine";
    pin.prepend(own);
    type(pin, 0, "12");
    move(pin, target);
    expect(pin.contains(own)).toBe(true);
    expect(own.value).toBe("mine");
    expect(pin.value).toBe("12");
  });
});

describe("a click on a box of hp-pin-input", () => {
  let pin: HeadlessPinInput;
  let box: HTMLInputElement;
  const selection = () => [box.selectionStart, box.selectionEnd];

  beforeEach(() => {
    pin = document.createElement("hp-pin-input") as HeadlessPinInput;
    document.body.replaceChildren(pin);
    box = pin.querySelectorAll("input")[1];
    box.value = "7";
    box.focus();
    // Where a press can leave the caret.
    box.setSelectionRange(1, 1);
  });
  afterEach(() => document.body.replaceChildren());

  it.each(["text", "password"])("selects its text, with type=%s", (type) => {
    box.type = type;
    box.setSelectionRange(1, 1);
    box.click();
    expect(selection()).toEqual([0, 1]);
  });

  it("keeps the selection when the main button goes up", () => {
    const release = (target: HTMLElement, button = 0) => {
      const event = new MouseEvent("mouseup", { button, bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(release(box)).toBe(true);
    expect(release(box, 2)).toBe(false);
    expect(release(pin.querySelector("input")!)).toBe(false);
    expect(release(pin)).toBe(false);
  });

  it("selects nothing in a box without the focus, or in another input", () => {
    pin.querySelector("input")!.focus();
    box.setSelectionRange(1, 1);
    box.click();
    expect(selection()).toEqual([1, 1]);

    box = document.createElement("input");
    box.value = "mine";
    pin.append(box);
    box.focus();
    box.setSelectionRange(2, 2);
    box.click();
    expect(selection()).toEqual([2, 2]);
  });
});

// As an SMS or a password manager can do.
describe("a code that is written into one box of hp-pin-input", () => {
  function write(index: number, text: string, before = "", init: InputEventInit = {}) {
    const pin = document.createElement("hp-pin-input") as HeadlessPinInput;
    document.body.replaceChildren(pin);
    const boxes = Array.from(pin.querySelectorAll("input"));
    Array.from(before).forEach((character, position) => (boxes[position].value = character));
    const events: string[] = [];
    for (const name of ["hp-change", "hp-complete"]) {
      pin.addEventListener(name, (e) => events.push(`${name}:${(e as CustomEvent).detail.value}`));
    }
    boxes[index].value = text;
    boxes[index].dispatchEvent(new InputEvent("input", { bubbles: true, ...init }));
    const values = boxes.map((box) => box.value || "_").join("");
    return { values, events, focused: boxes.indexOf(document.activeElement as HTMLInputElement) };
  }
  afterEach(() => document.body.replaceChildren());

  it.each([
    ["all of it", 0, "1234", "1234", 3],
    ["one with other characters", 0, "G-12 34", "1234", 3],
    ["a longer one", 0, "123456", "1234", 3],
    ["a shorter one", 0, "123", "123_", 3],
    ["one from another box", 1, "123", "_123", 3],
  ])("is spread as a paste: %s", (_, index, text, values, focused) => {
    const code = values.replaceAll("_", "");
    const events = [`hp-change:${code}`];
    if (code.length === 4) events.push(`hp-complete:${code}`);
    expect(write(index, text)).toEqual({ values, events, focused });
  });

  it("is not one when a character replaces another, or in a composition", () => {
    expect(write(1, "29", "123").values).toBe("193_");
    expect(write(0, "1234", "", { isComposing: true }).values).toBe("4___");
  });
});

describe("properties that a framework clears", () => {
  let pin: HeadlessPinInput;
  const changes: string[] = [];
  const slots = () => Array.from(pin.querySelectorAll<HTMLInputElement>("[data-hp-pin-slot]"));
  const fill = (text: string) =>
    Array.from(text).forEach((character, index) => {
      slots()[index].value = character;
      slots()[index].dispatchEvent(new Event("input", { bubbles: true }));
    });

  beforeEach(() => {
    pin = document.createElement("hp-pin-input") as HeadlessPinInput;
    document.body.append(pin);
    changes.length = 0;
    for (const name of ["hp-change", "hp-complete"]) {
      pin.addEventListener(name, () => changes.push(name));
    }
  });
  afterEach(() => pin.remove());

  // Vue clears a number with 0.
  it.each([null, undefined, "", NaN, Infinity, "wrong", 0, -2])(
    "has 4 boxes again with length = %j",
    (empty) => {
      pin.length = 6;
      Object.assign(pin, { length: empty });
      expect(pin.length).toBe(4);
      expect(slots()).toHaveLength(4);
    },
  );

  it("has 4 boxes again when the attribute is removed", () => {
    pin.setAttribute("length", "6");
    expect(slots()).toHaveLength(6);
    pin.removeAttribute("length");
    expect(pin.length).toBe(4);
    expect(slots()).toHaveLength(4);
  });

  it("keeps the boxes that stay, with their characters, and emits nothing", () => {
    fill("1234");
    const before = slots();
    changes.length = 0;
    pin.length = 6;
    expect(slots().slice(0, 4)).toEqual(before);
    expect(pin.value).toBe("1234");
    expect(pin.getAttribute("data-state")).toBe("incomplete");
    expect(slots().map((slot) => slot.getAttribute("aria-label"))[5]).toBe("Digit 6");

    pin.length = 3;
    expect(slots()).toEqual(before.slice(0, 3));
    expect(pin.value).toBe("123");
    expect(pin.getAttribute("data-state")).toBe("complete");
    expect(changes).toEqual([]);
  });

  it("works with the new boxes, and emits once for a character in an old one", () => {
    pin.length = 5;
    fill("12345");
    expect(pin.value).toBe("12345");
    expect(changes).toEqual([...Array(5).fill("hp-change"), "hp-complete"]);
  });

  it("empties the boxes of a copy that gets another length", () => {
    fill("12");
    const copy = pin.cloneNode(true) as HeadlessPinInput;
    copy.length = 5;
    document.body.append(copy);
    expect(copy.querySelectorAll("[data-hp-pin-slot]")).toHaveLength(5);
    expect(copy.value).toBe("");
    copy.remove();
  });

  it("uses a length that is assigned before it is connected, and not its attribute", () => {
    const early = document.createElement("hp-pin-input") as HeadlessPinInput;
    early.setAttribute("length", "4");
    early.length = 6;
    document.body.append(early);
    expect(early.querySelectorAll("[data-hp-pin-slot]")).toHaveLength(6);
    early.remove();
  });

  it.each([null, undefined])("has its placeholder again with placeholder = %j", (empty) => {
    pin.placeholder = "-";
    Object.assign(pin, { placeholder: empty });
    expect(slots()[0].placeholder).toBe("○");
    expect(pin.hasAttribute("placeholder")).toBe(false);
  });

  it("tells an empty placeholder from one that Vue clears", () => {
    pin.placeholder = "";
    expect(slots()[0].placeholder).toBe("");
    pin.removeAttribute("placeholder");
    expect(slots()[0].placeholder).toBe("○");
  });

  it.each([7, 0])("accepts the number %d as its placeholder", (number) => {
    Object.assign(pin, { placeholder: number });
    expect(slots()[0].placeholder).toBe(String(number));
    document.body.append(pin);
    expect(slots()[0].placeholder).toBe(String(number));
  });
});
