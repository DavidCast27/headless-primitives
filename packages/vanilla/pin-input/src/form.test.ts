import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessPinInput } from "./pin-input.js";

beforeAll(installFakeInternals);
afterEach(() => document.body.replaceChildren());

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const markup = (attrs = `name="x"`) => `<hp-pin-input ${attrs}></hp-pin-input>`;

const parts = () => ({
  form: document.querySelector("form")!,
  other: document.querySelector<HTMLFormElement>("#other")!,
  pin: document.querySelector<HeadlessPinInput>("hp-pin-input")!,
  boxes: Array.from(document.querySelectorAll<HTMLInputElement>("[data-hp-pin-slot]")),
});

async function mount(attrs?: string) {
  document.body.innerHTML = `<form>${markup(attrs)}</form><form id="other"></form>`;
  await settle();
  return parts();
}

const press = (box: Element, key: string) =>
  box.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

/** Types one character in each box. A space leaves the box as it is. */
function type(boxes: HTMLInputElement[], text: string) {
  for (const [index, character] of Array.from(text).entries()) {
    if (character === " ") continue;
    boxes[index].value = character;
    boxes[index].dispatchEvent(new Event("input", { bubbles: true }));
  }
}

const paste = (box: Element, text: string) =>
  box.dispatchEvent(
    new ClipboardEvent("paste", {
      bubbles: true,
      clipboardData: { getData: () => text } as unknown as DataTransfer,
    }),
  );

function eventsOf(pin: HeadlessPinInput) {
  const events: string[] = [];
  for (const name of ["hp-change", "hp-complete"]) {
    pin.addEventListener(name, (event) =>
      events.push(`${name}:${(event as CustomEvent<{ value: string }>).detail.value}`),
    );
  }
  return events;
}

describe("entry of hp-pin-input in the FormData of its form", () => {
  it("is name = value, and the boxes have no name", async () => {
    const { form, pin, boxes } = await mount();
    type(boxes, "1234");
    expect(entries(form)).toEqual([["x", "1234"]]);
    expect(boxes.some((box) => box.hasAttribute("name"))).toBe(false);
    expect(pin.children).toHaveLength(4);
  });

  it("is what is written, also when it is empty or not complete", async () => {
    const { form, boxes } = await mount();
    expect(entries(form)).toEqual([["x", ""]]);
    type(boxes, "1 3");
    expect(entries(form)).toEqual([["x", "13"]]);
  });

  it("does not exist without a name", async () => {
    const { form, boxes } = await mount("");
    type(boxes, "12");
    expect(entries(form)).toEqual([]);
  });

  it.each<[string, string, (elements: ReturnType<typeof parts>) => void]>([
    ["a character", "923", ({ boxes }) => type(boxes, "9")],
    ["a character that is not accepted", "23", ({ boxes }) => type(boxes, "a")],
    ["Backspace", "13", ({ boxes }) => press(boxes[1], "Backspace")],
    ["Backspace in an empty box", "12", ({ boxes }) => press(boxes[3], "Backspace")],
    ["a paste", "1789", ({ boxes }) => paste(boxes[1], "7-8-9-0")],
    ["clear()", "", ({ pin }) => pin.clear()],
    ["a shorter length", "12", ({ pin }) => (pin.length = 2)],
    ["a longer length", "123", ({ pin }) => (pin.length = 6)],
  ])("follows %s at once", async (_, value, act) => {
    const elements = await mount();
    type(elements.boxes, "123");
    act(elements);
    expect(entries(elements.form)).toEqual([["x", value]]);
    expect(elements.pin.value).toBe(value);
  });

  it("follows name and disabled at once", async () => {
    const { form, pin, boxes } = await mount();
    type(boxes, "12");
    pin.name = "y";
    expect(entries(form)).toEqual([["y", "12"]]);
    pin.disabled = true;
    expect(entries(form)).toEqual([]);
    pin.disabled = false;
    expect(entries(form)).toEqual([["y", "12"]]);
  });

  it("is already there in the events of the user, and when the focus moves", async () => {
    const { form, pin, boxes } = await mount(`name="x" length="2"`);
    const seen: string[] = [];
    const record = (event: Event) => seen.push(`${event.type} ${entries(form)[0][1]}`);
    for (const name of ["hp-change", "hp-complete", "focusin"]) pin.addEventListener(name, record);

    type(boxes, "12");
    expect(seen).toEqual(["hp-change 1", "focusin 1", "hp-change 12", "hp-complete 12"]);

    seen.length = 0;
    press(boxes[1], "Backspace");
    press(boxes[1], "Backspace");
    expect(seen).toEqual(["hp-change 1", "focusin ", "hp-change "]);

    seen.length = 0;
    paste(boxes[0], "34");
    expect(seen).toEqual(["focusin 34", "hp-change 34", "hp-complete 34"]);
  });

  // The listener runs before the component knows what it writes.
  it.each<[string, string, (elements: ReturnType<typeof parts>) => void]>([
    ["a character", "ABX", ({ boxes }) => type(boxes, "  x")],
    ["Backspace", "A", ({ boxes }) => press(boxes[1], "Backspace")],
    ["Backspace in an empty box", "A", ({ boxes }) => press(boxes[2], "Backspace")],
    ["a paste", "AXYZ", ({ boxes }) => paste(boxes[1], "xyz")],
  ])("has what a listener of hp-change writes after %s", async (_, value, act) => {
    const elements = await mount(`name="x" type="alphanumeric"`);
    const { form, pin, boxes } = elements;
    type(boxes, "ab");
    pin.addEventListener("hp-change", () => {
      for (const box of boxes) box.value = box.value.toUpperCase();
    });
    act(elements);
    expect([pin.value, entries(form)]).toEqual([value, [["x", value]]]);
  });

  it.each([
    ["hp-change", (boxes: HTMLInputElement[]) => type(boxes, "1230")],
    ["hp-change", (boxes: HTMLInputElement[]) => paste(boxes[0], "1230")],
    ["hp-complete", (boxes: HTMLInputElement[]) => type(boxes, "1230")],
    ["hp-complete", (boxes: HTMLInputElement[]) => paste(boxes[0], "1230")],
  ])("is not complete after a listener of %s empties a box", async (name, write) => {
    const { form, pin, boxes } = await mount();
    pin.addEventListener(name, () => {
      if (boxes[3].value === "0") boxes[3].value = "";
    });
    write(boxes);
    expect(pin.getAttribute("data-state")).toBe("incomplete");
    expect(entries(form)).toEqual([["x", "123"]]);
  });

  it("has what a listener of hp-change writes after clear()", async () => {
    const { form, pin, boxes } = await mount();
    pin.addEventListener("hp-change", () => (boxes[0].value = "1"));
    pin.clear();
    expect(entries(form)).toEqual([["x", "1"]]);
  });

  it("goes with the component to another form, with its boxes", async () => {
    const { form, other, pin, boxes } = await mount();
    type(boxes, "12");
    other.append(pin);
    expect([entries(form), entries(other)]).toEqual([[], [["x", "12"]]]);
  });

  it("is one, and empty, for a clone in place of the original", async () => {
    const { form, pin, boxes } = await mount();
    type(boxes, "12");
    pin.replaceWith(pin.cloneNode(true));
    await settle();
    expect(entries(form)).toEqual([["x", ""]]);
  });

  it("is not sent without ElementInternals, and the component still works", async () => {
    removeFakeInternals();
    try {
      const { pin, boxes } = await mount();
      type(boxes, "1234");
      expect(pin.value).toBe("1234");
      expect(pin.getAttribute("data-state")).toBe("complete");
      expect(pin.form).toBeNull();
    } finally {
      installFakeInternals();
    }
  });
});

describe("form of the boxes of hp-pin-input", () => {
  const formsOf = (boxes: Element[]) => new Set(boxes.map((box) => box.getAttribute("form")));

  // Enter in a box submits the form of the box, and the reset of that form empties it.
  it("is the one of the component, also of the boxes that arrive later", async () => {
    const { pin, other, boxes } = await mount(`name="x" form="other"`);
    type(boxes, "12");
    expect(entries(other)).toEqual([["x", "12"]]);
    pin.length = 6;
    expect(formsOf(parts().boxes)).toEqual(new Set(["other"]));
  });

  it("follows the attribute", async () => {
    const { pin, boxes } = await mount();
    expect(formsOf(boxes)).toEqual(new Set([null]));
    pin.setAttribute("form", "other");
    await settle();
    expect(formsOf(boxes)).toEqual(new Set(["other"]));
    pin.removeAttribute("form");
    await settle();
    expect(formsOf(boxes)).toEqual(new Set([null]));
  });
});

it("a form that the author wrote on a box of hp-pin-input stays, also in a copy", async () => {
  const { form, pin, boxes } = await mount();
  boxes[0].setAttribute("form", "mine");
  const formsOf = (element: Element) =>
    Array.from(element.querySelectorAll("input"), (box) => box.getAttribute("form"));
  type(boxes, "1");
  expect(formsOf(pin)).toEqual(["mine", null, null, null]);

  pin.setAttribute("form", "other");
  await settle();
  expect(formsOf(pin)).toEqual(["mine", "other", "other", "other"]);
  // The copy has the attributes that the component wrote, and it is for another form.
  const copy = pin.cloneNode(true) as HeadlessPinInput;
  copy.removeAttribute("form");
  form.append(copy);
  expect(formsOf(copy)).toEqual(["mine", null, null, null]);
});

describe("reset of the form around hp-pin-input", () => {
  it("empties the boxes, with no event and with the focus where it was", async () => {
    const { form, pin, boxes } = await mount();
    type(boxes, "1234");
    boxes[2].focus();
    const events = eventsOf(pin);
    form.reset();
    expect(boxes.map((box) => box.value)).toEqual(["", "", "", ""]);
    expect(pin.getAttribute("data-state")).toBe("incomplete");
    expect(entries(form)).toEqual([["x", ""]]);
    expect(document.activeElement).toBe(boxes[2]);
    expect(events).toEqual([]);
  });

  // The browser puts the one of its attribute back in a box.
  it("leaves no value of the markup of a box, as when it connects", async () => {
    const { form, pin, boxes } = await mount();
    boxes[0].setAttribute("value", "7");
    form.reset();
    expect(pin.value).toBe("");
  });
});

describe("hp-pin-input restored by the browser", () => {
  const restored = (pin: HeadlessPinInput, state: string | null) => {
    const events = eventsOf(pin);
    pin.formStateRestoreCallback(state);
    expect(events).toEqual([]);
    return Array.from(pin.querySelectorAll("input"), (box) => box.value);
  };

  it.each([
    ["1234", "complete"],
    [" 2 4", "incomplete"],
    ["", "incomplete"],
  ])("gets %j back, each character in its box, with no event", async (text, state) => {
    const { form, pin, boxes } = await mount();
    type(boxes, text);
    // Saved also while nothing is sent.
    pin.disabled = true;
    const saved = savedState(pin)!;
    pin.disabled = false;
    const before = boxes.map((box) => box.value);
    type(boxes, "9999");
    expect(restored(pin, saved)).toEqual(before);
    expect(pin.getAttribute("data-state")).toBe(state);
    expect(entries(form)).toEqual([["x", before.join("")]]);
  });

  it("takes only what fits, if the page changed", async () => {
    const { pin } = await mount();
    expect(restored(pin, "1a34567")).toEqual(["1", "", "3", "4"]);
  });

  it("is empty after a code that was not saved", async () => {
    const { pin, boxes } = await mount();
    type(boxes, "12");
    expect(restored(pin, null)).toEqual(["", "", "", ""]);
  });

  // The browser does not save these two when they are native.
  it.each([
    ["type", "password"],
    ["autocomplete", "off"],
  ])("does not get back a code whose boxes have %s=%s", async (attribute, value) => {
    const { form, boxes } = await mount();
    for (const box of boxes) box.setAttribute(attribute, value);
    type(boxes, "1234");
    expect(savedState(parts().pin)).toBeNull();
    expect(entries(form)).toEqual([["x", "1234"]]);
  });
});

describe.each(["fieldset", "hp-fieldset"])("hp-pin-input in a disabled %s", (tag) => {
  async function mountIn(fieldsetAttrs = "", attrs?: string) {
    document.body.innerHTML = `<form><${tag} ${fieldsetAttrs}>${markup(attrs)}</${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") parts().pin.formDisabledCallback();
    };
    return { ...parts(), disable };
  }

  const isBlocked = () => {
    const { pin, boxes } = parts();
    const states = [
      pin.getAttribute("aria-disabled") === "true",
      ...boxes.map((box) => box.disabled),
    ];
    expect(new Set(states).size, String(states)).toBe(1);
    return states[0];
  };

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, pin, boxes, disable } = await mountIn();
    type(boxes, "12");
    expect(isBlocked()).toBe(false);
    disable(true);
    expect(isBlocked()).toBe(true);
    expect(entries(form)).toEqual([]);
    expect([pin.disabled, pin.hasAttribute("disabled")]).toEqual([false, false]);

    const events = eventsOf(pin);
    // Not cancelled: the key keeps what it does in the page.
    expect(press(boxes[1], "Backspace")).toBe(true);
    expect(paste(boxes[1], "34")).toBe(true);
    expect([pin.value, events]).toEqual(["12", []]);

    // A box that arrives meanwhile is disabled too, and all of them are enabled with it.
    pin.length = 5;
    expect(isBlocked()).toBe(true);
    await settle();
    disable(false);
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "12"]]);
  });

  it("is disabled from the start, and stays so on its own", async () => {
    const { pin, disable } = await mountIn("disabled", `name="x" disabled`);
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(true);
    disable(true);
    pin.disabled = false;
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(false);
  });

  it("is enabled when it is moved out", async () => {
    const { form, pin } = await mountIn("disabled");
    form.append(pin);
    await settle();
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", ""]]);
  });
});

it("hp-pin-input stays enabled in the first legend of a disabled hp-fieldset", async () => {
  document.body.innerHTML = `
    <form><hp-fieldset disabled>
      <hp-fieldset-legend>${markup()}</hp-fieldset-legend>
    </hp-fieldset></form>`;
  await settle();
  const { form, pin, boxes } = parts();
  expect(pin.getAttribute("aria-disabled")).toBe("false");
  expect(boxes.some((box) => box.disabled)).toBe(false);
  expect(entries(form)).toEqual([["x", ""]]);
});

describe("a click that a label sends to hp-pin-input", () => {
  // The browser, and hp-label, click the element that the label is for.
  it("focuses the first box, and changes nothing", async () => {
    const { pin, boxes } = await mount();
    type(boxes, "12");
    const events = eventsOf(pin);
    // A press on a label takes the focus out of the boxes first.
    (document.activeElement as HTMLElement).blur();
    pin.click();
    expect(document.activeElement).toBe(boxes[0]);
    expect([pin.value, events]).toEqual(["12", []]);
  });

  // An hp-label around it also sends the click on a box.
  it("leaves the focus in the box that has it", async () => {
    const { pin, boxes } = await mount();
    boxes[2].focus();
    pin.click();
    expect(document.activeElement).toBe(boxes[2]);
  });

  it("does nothing before it connects", () => {
    const pin = document.createElement("hp-pin-input");
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => errors.push(event.error);
    window.addEventListener("error", onError);
    try {
      expect(() => pin.click()).not.toThrow();
    } finally {
      window.removeEventListener("error", onError);
    }
    expect(errors).toEqual([]);
  });

  it("is not the one on a box, and does nothing while it is disabled", async () => {
    const { pin, boxes } = await mount();
    boxes[2].click();
    expect(document.activeElement).not.toBe(boxes[0]);
    pin.disabled = true;
    pin.click();
    expect(document.activeElement).not.toBe(boxes[0]);
  });
});
