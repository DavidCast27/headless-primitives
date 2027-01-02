import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessSlider } from "./slider.js";

beforeAll(installFakeInternals);
afterEach(() => (document.body.innerHTML = ""));

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const markup = (attrs = `name="x" value="40"`) => `<hp-slider ${attrs}></hp-slider>`;

const parts = () => {
  const one = <T extends Element>(selector: string) => document.querySelector(selector) as T;
  const track = one<HTMLElement>("[data-hp-slider-track]");
  // happy-dom has no layout. With this track, `clientX` is the value.
  track.getBoundingClientRect = () => new DOMRect(0, 0, 100, 10);
  return {
    form: one<HTMLFormElement>("form"),
    other: one<HTMLFormElement>("#other"),
    slider: one<HeadlessSlider>("hp-slider"),
    thumb: one<HTMLElement>("[data-hp-slider-thumb]"),
    track,
  };
};

async function mount(attrs?: string) {
  document.body.innerHTML = `<form>${markup(attrs)}</form><form id="other"></form>`;
  await settle();
  return parts();
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

const pointer = (target: EventTarget, type: string, clientX: number) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX }));

function eventsOf(slider: HeadlessSlider) {
  const events: string[] = [];
  for (const name of ["hp-input", "hp-change"]) {
    slider.addEventListener(name, (event) =>
      events.push(`${name}:${(event as CustomEvent<{ value: number }>).detail.value}`),
    );
  }
  return events;
}

describe("entry of hp-slider in the FormData of its form", () => {
  it("is name = value, with no element added for it", async () => {
    const { form, slider } = await mount();
    expect(entries(form)).toEqual([["x", "40"]]);
    expect(slider.querySelector("input")).toBeNull();
    expect(slider.children).toHaveLength(1);
  });

  it("is the value that the thumb shows when there is none", async () => {
    expect(entries((await mount(`name="x"`)).form)).toEqual([["x", "0"]]);
    const { form, thumb } = await mount(`name="x" min="10" max="20"`);
    expect(entries(form)).toEqual([["x", "10"]]);
    expect(thumb.getAttribute("aria-valuenow")).toBe("10");
  });

  it("does not exist without a name", async () => {
    expect(entries((await mount(`value="40"`)).form)).toEqual([]);
  });

  it.each<[string, string, (elements: ReturnType<typeof parts>) => void]>([
    ["a key", "41", ({ thumb }) => press(thumb, "ArrowRight")],
    ["a press", "70", ({ track }) => pointer(track, "pointerdown", 70)],
    ["value", "70", ({ slider }) => (slider.value = 70)],
    ["the attribute", "70", ({ slider }) => slider.setAttribute("value", "70")],
    ["a value that is cleared", "0", ({ slider }) => (slider.value = null as never)],
    ["a decimal", "0.1", ({ slider }) => (slider.value = 0.1)],
    ["min", "60", ({ slider }) => (slider.min = 60)],
    ["max", "20", ({ slider }) => (slider.max = 20)],
  ])("follows %s at once", async (_, value, act) => {
    const elements = await mount();
    act(elements);
    expect(entries(elements.form)).toEqual([["x", value]]);
  });

  it("gets back a value that the range left out", async () => {
    const { form, slider } = await mount(`name="x" value="150"`);
    expect(entries(form)).toEqual([["x", "100"]]);
    slider.max = 200;
    expect(entries(form)).toEqual([["x", "150"]]);
  });

  it("follows name and disabled at once", async () => {
    const { form, slider } = await mount();
    slider.name = "y";
    expect(entries(form)).toEqual([["y", "40"]]);
    slider.disabled = true;
    expect(entries(form)).toEqual([]);
    slider.disabled = false;
    expect(entries(form)).toEqual([["y", "40"]]);
  });

  it("is already there in the events of the user", async () => {
    const { form, slider, thumb } = await mount();
    const seen: unknown[] = [];
    for (const name of ["hp-input", "hp-change"]) {
      slider.addEventListener(name, () => seen.push(entries(form)));
    }
    press(thumb, "ArrowRight");
    expect(seen).toEqual([[["x", "41"]], [["x", "41"]]]);
  });

  it("uses the properties set before the slider is connected", async () => {
    const { other } = await mount();
    const slider = document.createElement("hp-slider") as HeadlessSlider;
    Object.assign(slider, { name: "late", value: 150, max: 200 });
    other.append(slider);
    expect(entries(other)).toEqual([["late", "150"]]);
  });

  it("goes with the slider to another form, and to the one of form=id", async () => {
    const { form, other, slider } = await mount();
    slider.setAttribute("form", "other");
    expect([entries(form), entries(other)]).toEqual([[], [["x", "40"]]]);
    slider.removeAttribute("form");
    other.append(slider);
    expect([entries(form), entries(other)]).toEqual([[], [["x", "40"]]]);
  });

  it("is one for a clone in place of the original", async () => {
    const { form, slider } = await mount();
    slider.replaceWith(slider.cloneNode(true));
    await settle();
    expect(entries(form)).toEqual([["x", "40"]]);
  });

  it("is not sent without ElementInternals, and the slider still works", async () => {
    removeFakeInternals();
    try {
      const { slider, thumb } = await mount();
      press(thumb, "ArrowRight");
      expect(slider.value).toBe(41);
      expect(slider.form).toBeNull();
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-slider", () => {
  it.each([
    ["the value", `name="x" value="40" show-value`, 40],
    ["no value", `name="x" min="10" show-value`, 10],
  ])("brings back %s of the markup, with no event", async (_, attrs, value) => {
    const { form, slider, thumb } = await mount(attrs);
    press(thumb, "End");
    const events = eventsOf(slider);
    form.reset();
    expect(slider.value).toBe(value);
    expect(thumb.getAttribute("aria-valuenow")).toBe(String(value));
    expect(slider.querySelector("output")!.textContent).toBe(String(value));
    expect(entries(form)).toEqual([["x", String(value)]]);
    expect(events).toEqual([]);
  });

  it("brings back the value of the first connection after a move, inside the range", async () => {
    const { slider, other } = await mount(`name="x" value="150" max="200"`);
    slider.value = 10;
    slider.max = 100;
    other.append(slider);
    other.reset();
    expect(slider.value).toBe(100);
    slider.max = 200;
    expect(slider.value).toBe(150);
  });

  // A range that arrives after the connection must not cut it.
  it("brings back what was asked for, and not what the range left of it", async () => {
    const { form, slider } = await mount(`name="x" value="150"`);
    slider.max = 200;
    slider.value = 10;
    form.reset();
    expect(slider.value).toBe(150);
  });
});

describe("reset of the form during a drag of hp-slider", () => {
  async function resetInDrag() {
    const elements = await mount();
    pointer(elements.track, "pointerdown", 70);
    const events = eventsOf(elements.slider);
    elements.form.reset();
    expect([elements.slider.value, events]).toEqual([40, []]);
    return { ...elements, events };
  }

  it("goes on with the next move, as a native range does", async () => {
    const { form, slider, events } = await resetInDrag();
    pointer(document, "pointermove", 80);
    expect(entries(form)).toEqual([["x", "80"]]);
    pointer(document, "pointerup", 80);
    expect(slider.value).toBe(80);
    expect(events).toEqual(["hp-input:80", "hp-change:80"]);
  });

  it.each<[string, (elements: ReturnType<typeof parts>) => void]>([
    ["a release", () => pointer(document, "pointerup", 70)],
    ["a cancel", () => pointer(document, "pointercancel", 70)],
    ["a lost capture", ({ thumb }) => pointer(thumb, "lostpointercapture", 70)],
    ["a disable", ({ slider }) => (slider.disabled = true)],
    [
      "a move to the same value",
      () => {
        pointer(document, "pointermove", 40);
        pointer(document, "pointerup", 40);
      },
    ],
  ])("emits nothing with %s and no change", async (_, end) => {
    const { events, ...elements } = await resetInDrag();
    end(elements);
    pointer(document, "pointermove", 90);
    expect([elements.slider.value, events]).toEqual([40, []]);

    // And the next drag reports its change.
    elements.slider.disabled = false;
    pointer(elements.track, "pointerdown", 20);
    pointer(document, "pointerup", 20);
    expect(events).toEqual(["hp-input:20", "hp-change:20"]);
  });

  it("reports the value of a move after it when the slider is disabled", async () => {
    const { slider, events } = await resetInDrag();
    pointer(document, "pointermove", 80);
    slider.disabled = true;
    expect(events).toEqual(["hp-input:80", "hp-change:80"]);
  });

  it("keeps what was asked for when the range cuts it", async () => {
    const { form, slider, track } = await mount(`name="x" value="150"`);
    pointer(track, "pointerdown", 70);
    form.reset();
    pointer(document, "pointerup", 70);
    slider.max = 200;
    expect(slider.value).toBe(150);
  });
});

it("a drag of hp-slider goes on when disabled is set to false again", async () => {
  const { slider, track } = await mount();
  const events = eventsOf(slider);
  pointer(track, "pointerdown", 60);
  slider.disabled = false;
  pointer(document, "pointermove", 70);
  pointer(document, "pointerup", 70);
  expect(events).toEqual(["hp-input:60", "hp-input:70", "hp-change:70"]);
});

describe("hp-slider restored by the browser", () => {
  it.each([70, 150, -Infinity])("gets %j back, with no event", async (value) => {
    const { slider } = await mount();
    slider.value = value;
    // Saved also while nothing is sent.
    slider.disabled = true;
    const state = savedState(slider)!;
    const before = slider.value;
    slider.value = 10;
    const events = eventsOf(slider);
    slider.formStateRestoreCallback(state);
    expect(slider.value).toBe(before);
    slider.max = 200;
    slider.min = -100;
    expect(slider.value).toBe(Math.max(-100, value));
    expect(events).toEqual([]);
  });
});

describe.each(["fieldset", "hp-fieldset"])("hp-slider in a disabled %s", (tag) => {
  async function mountIn(fieldsetAttrs = "", attrs?: string) {
    document.body.innerHTML = `<form><${tag} ${fieldsetAttrs}>${markup(attrs)}</${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const disable = (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") parts().slider.formDisabledCallback();
    };
    return { ...parts(), disable };
  }

  const isBlocked = () => {
    const { slider, thumb } = parts();
    const states = [
      slider.getAttribute("aria-disabled") === "true",
      slider.hasAttribute("data-disabled"),
      thumb.getAttribute("tabindex") === "-1",
    ];
    expect(new Set(states).size, String(states)).toBe(1);
    return states[0];
  };

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, slider, track, thumb, disable } = await mountIn();
    expect(isBlocked()).toBe(false);
    disable(true);
    expect(isBlocked()).toBe(true);
    expect(entries(form)).toEqual([]);
    expect([slider.disabled, slider.hasAttribute("disabled")]).toEqual([false, false]);

    const events = eventsOf(slider);
    // Not cancelled: the key keeps what it does in the page.
    expect(press(thumb, "ArrowRight")).toBe(true);
    pointer(track, "pointerdown", 70);
    pointer(document, "pointermove", 80);
    pointer(document, "pointerup", 80);
    expect([slider.value, events]).toEqual([40, []]);

    // Code still can, and it is sent when the fieldset is enabled.
    slider.value = 50;
    disable(false);
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "50"]]);
  });

  it("is disabled from the start, and stays so on its own", async () => {
    const { slider, disable } = await mountIn("disabled", `name="x" disabled`);
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(true);
    disable(true);
    slider.disabled = false;
    expect(isBlocked()).toBe(true);
    disable(false);
    expect(isBlocked()).toBe(false);
  });

  it("ends the drag in course and commits its value, once", async () => {
    const { slider, track, disable } = await mountIn();
    const events = eventsOf(slider);
    pointer(track, "pointerdown", 60);
    pointer(document, "pointermove", 70);
    disable(true);
    expect(isBlocked()).toBe(true);
    disable(false);
    pointer(document, "pointermove", 80);
    pointer(document, "pointerup", 80);
    expect(slider.value).toBe(70);
    expect(events).toEqual(["hp-input:60", "hp-input:70", "hp-change:70"]);
  });

  it("is enabled when it is moved out", async () => {
    const { form, slider } = await mountIn("disabled");
    form.append(slider);
    await settle();
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "40"]]);
  });
});

it("hp-slider stays enabled in the first legend of a disabled hp-fieldset", async () => {
  document.body.innerHTML = `
    <form><hp-fieldset disabled>
      <hp-fieldset-legend>${markup()}</hp-fieldset-legend>
    </hp-fieldset></form>`;
  await settle();
  const { form, slider, thumb } = parts();
  expect(slider.hasAttribute("aria-disabled")).toBe(false);
  expect(thumb.getAttribute("tabindex")).toBe("0");
  expect(entries(form)).toEqual([["x", "40"]]);
});

describe("a click that a label sends to hp-slider", () => {
  // The browser, and hp-label, click the element that the label is for.
  it("focuses the thumb, and changes nothing", async () => {
    const { slider, thumb } = await mount();
    const events = eventsOf(slider);
    slider.click();
    expect(document.activeElement).toBe(thumb);
    expect([slider.value, events]).toEqual([40, []]);
  });

  it("is not the one on a part, and does nothing while it is disabled", async () => {
    const { slider, track } = await mount();
    track.click();
    expect(document.activeElement).toBe(document.body);
    slider.disabled = true;
    slider.click();
    expect(document.activeElement).toBe(document.body);
  });
});
