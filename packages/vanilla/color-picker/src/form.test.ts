import { afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  entries,
  installFakeInternals,
  removeFakeInternals,
  savedState,
} from "../../utils/test/fake-internals.js";
import "../../fieldset/src/index.js";
import "./index.js";
import type { HeadlessColorPicker } from "./index.js";

beforeAll(installFakeInternals);
afterEach(() => (document.body.innerHTML = ""));

const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

const markup = (attrs = `name="x" value="#ff0000"`) => `
  <hp-color-picker ${attrs}>
    <hp-color-area></hp-color-area>
    <hp-color-slider channel="hue"></hp-color-slider>
    <hp-color-swatch id="preview"></hp-color-swatch>
    <hp-color-swatch id="green" selectable value="#00ff00"></hp-color-swatch>
    <hp-color-input></hp-color-input>
  </hp-color-picker>`;

const parts = () => {
  const one = <T extends Element>(selector: string) => document.querySelector(selector) as T;
  return {
    form: one<HTMLFormElement>("form"),
    other: one<HTMLFormElement>("#other"),
    picker: one<HeadlessColorPicker>("hp-color-picker"),
    saturation: one<HTMLInputElement>('input[data-channel="saturation"]'),
    hue: one<HTMLInputElement>("hp-color-slider input"),
    text: one<HTMLInputElement>("hp-color-input input"),
    preview: one<HTMLElement>("#preview"),
    green: one<HTMLElement>("#green"),
  };
};

async function mount(attrs?: string) {
  document.body.innerHTML = `<form>${markup(attrs)}</form><form id="other"></form>`;
  await settle();
  return parts();
}

function eventsOf(target: EventTarget) {
  const names: string[] = [];
  for (const name of ["hp-input", "hp-change"])
    target.addEventListener(name, () => names.push(name));
  return names;
}

const press = (target: Element, key: string) =>
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

/** Everything that shows the color of the picker. */
const shown = () => {
  const { picker, saturation, hue, text, preview, green } = parts();
  return {
    saturation: saturation.value,
    hue: hue.value,
    text: text.value,
    preview: preview.style.getPropertyValue("--hp-color-value"),
    host: picker.style.getPropertyValue("--hp-color-value"),
    green: green.getAttribute("aria-pressed"),
  };
};
const RED = {
  saturation: "100",
  hue: "0",
  text: "#ff0000",
  preview: "#ff0000",
  host: "#ff0000",
  green: "false",
};

describe("entry of hp-color-picker in the FormData of its form", () => {
  it("is name = value, with no element added to the picker", async () => {
    const { form, picker } = await mount();
    expect(entries(form)).toEqual([["x", "#ff0000"]]);
    expect(picker.children).toHaveLength(5);
    expect(picker.querySelector("input[type=hidden]")).toBeNull();
  });

  it("is black without a value, and does not exist without a name", async () => {
    expect(entries((await mount(`name="x"`)).form)).toEqual([["x", "#000000"]]);
    expect(entries((await mount(`value="#ff0000"`)).form)).toEqual([]);
  });

  it.each<[string, (elements: ReturnType<typeof parts>) => void]>([
    ["a swatch", ({ green }) => green.click()],
    [
      "the slider",
      ({ hue }) => {
        hue.value = "120";
        hue.dispatchEvent(new Event("input", { bubbles: true }));
      },
    ],
    [
      "the text",
      ({ text }) => {
        text.value = "#0f0";
        press(text, "Enter");
      },
    ],
    ["value", ({ picker }) => (picker.value = "#00ff00")],
    ["the attribute", ({ picker }) => picker.setAttribute("value", "#00ff00")],
    ["setChannels()", ({ picker }) => picker.setChannels({ h: 120 })],
  ])("follows %s at once", async (_, act) => {
    const elements = await mount();
    act(elements);
    expect(entries(elements.form)).toEqual([["x", "#00ff00"]]);
  });

  it("follows format, name and disabled at once", async () => {
    const { form, picker } = await mount();
    picker.format = "rgb";
    expect(entries(form)).toEqual([["x", "rgb(255 0 0)"]]);
    picker.format = "hsl";
    picker.name = "y";
    expect(entries(form)).toEqual([["y", "hsl(0 100% 50%)"]]);
    picker.disabled = true;
    expect(entries(form)).toEqual([]);
    picker.disabled = false;
    expect(entries(form)).toEqual([["y", "hsl(0 100% 50%)"]]);
  });

  it("is already there in the events of the user", async () => {
    const { form, picker, green } = await mount();
    const seen: unknown[] = [];
    for (const name of ["hp-input", "hp-change"]) {
      picker.addEventListener(name, () => seen.push(entries(form)));
    }
    green.click();
    expect(seen).toEqual([[["x", "#00ff00"]], [["x", "#00ff00"]]]);
  });

  it("uses the properties set before the picker is connected", async () => {
    const { other } = await mount();
    const picker = document.createElement("hp-color-picker") as HeadlessColorPicker;
    Object.assign(picker, { name: "late", value: "#0000ff" });
    other.append(picker);
    expect(entries(other)).toEqual([["late", "#0000ff"]]);
  });

  it("goes with the picker to another form, and to the one of form=id", async () => {
    const { form, other, picker } = await mount();
    picker.setAttribute("form", "other");
    expect([entries(form), entries(other)]).toEqual([[], [["x", "#ff0000"]]]);
    picker.removeAttribute("form");
    other.append(picker);
    expect([entries(form), entries(other)]).toEqual([[], [["x", "#ff0000"]]]);
  });

  it("is one for a clone in place of the original", async () => {
    const { form, picker } = await mount();
    picker.replaceWith(picker.cloneNode(true));
    await settle();
    expect(entries(form)).toEqual([["x", "#ff0000"]]);
  });

  it("is the one of each picker when they are nested", async () => {
    document.body.innerHTML = `
      <form><hp-color-picker name="out" value="#ff0000">
        <hp-color-picker name="in" value="#00ff00"></hp-color-picker>
      </hp-color-picker></form>`;
    expect(entries(parts().form)).toEqual([
      ["out", "#ff0000"],
      ["in", "#00ff00"],
    ]);
  });

  // happy-dom sends native controls in a FormData, and the picker only through the fake.
  it("has no other one from the native inputs, also with a name on the parts", async () => {
    document.body.innerHTML = `
      <form><hp-color-picker name="x">
        <hp-color-area name="area"></hp-color-area>
        <hp-color-slider name="slider"></hp-color-slider>
        <hp-color-input name="text"></hp-color-input>
      </hp-color-picker></form>`;
    await settle();
    const { form } = parts();
    expect(form.querySelectorAll("input")).toHaveLength(4);
    expect([...new FormData(form)]).toEqual([]);
  });

  it("is not sent without ElementInternals, and the picker still works", async () => {
    removeFakeInternals();
    try {
      const { picker, green } = await mount();
      green.click();
      expect(picker.value).toBe("#00ff00");
      expect(picker.form).toBeNull();
    } finally {
      installFakeInternals();
    }
  });
});

describe("reset of the form around hp-color-picker", () => {
  it("brings the color of the markup back to every part, with no event", async () => {
    const { form, picker, green } = await mount();
    green.click();
    expect(shown()).toEqual({
      saturation: "100",
      hue: "120",
      text: "#00ff00",
      preview: "#00ff00",
      host: "#00ff00",
      green: "true",
    });
    const events = eventsOf(picker);
    form.reset();
    expect(shown()).toEqual(RED);
    expect(entries(form)).toEqual([["x", "#ff0000"]]);
    // And the parts follow the next color.
    picker.value = "#0000ff";
    expect(shown()).toMatchObject({ hue: "240", text: "#0000ff" });
    expect(events).toEqual([]);
  });

  it("brings the hue of a gray back, which the text of the color does not have", async () => {
    const { form, picker, hue } = await mount(`name="x"`);
    picker.setChannels({ h: 120 });
    expect([picker.value, hue.value]).toEqual(["#000000", "120"]);
    form.reset();
    expect(hue.value).toBe("0");
  });

  it("brings the color of the first connection back after a move, in any format", async () => {
    const { other, picker } = await mount();
    picker.value = "#00ff00";
    picker.format = "rgb";
    other.append(picker);
    other.reset();
    expect(picker.value).toBe("rgb(255 0 0)");
  });

  it("ends the drag in course with no event, and the next move starts from there", async () => {
    const { form, picker, hue } = await mount();
    const track = hue.closest<HTMLElement>("[data-hp-color-slider-track]")!;
    track.getBoundingClientRect = () => new DOMRect(0, 0, 100, 10);
    const pointer = (target: EventTarget, type: string, clientX: number) =>
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, clientX }));
    picker.value = "#00ff00";

    pointer(track, "pointerdown", 50);
    form.reset();
    const events = eventsOf(picker);
    pointer(document, "pointerup", 50);
    expect([picker.value, events]).toEqual(["#ff0000", []]);

    pointer(track, "pointerdown", 50);
    form.reset();
    events.length = 0;
    pointer(document, "pointermove", 50);
    pointer(document, "pointerup", 50);
    expect([picker.value, events]).toEqual(["#00ffff", ["hp-input", "hp-change"]]);
  });

  it("drops the text that is not applied, also when the picker has form=id", async () => {
    const { other, picker, text } = await mount();
    picker.setAttribute("form", "other");
    for (const pending of ["#0000ff", "nope"]) {
      picker.value = "#00ff00";
      text.value = pending;
      press(text, "x");
      other.reset();
      expect(text.value).toBe("#ff0000");
    }
  });
});

describe("hp-color-picker restored by the browser", () => {
  it("gets its color back with the hue of a gray, with no event", async () => {
    const { picker } = await mount();
    picker.setChannels({ h: 120, s: 40, b: 0 });
    // Saved also while nothing is sent.
    picker.disabled = true;
    const channels = picker.channels;
    const state = savedState(picker)!;
    picker.value = "#ff0000";
    const events = eventsOf(picker);
    picker.formStateRestoreCallback(state);
    expect(picker.channels).toEqual(channels);
    expect(shown()).toMatchObject({ hue: "120", saturation: "40" });
    expect(events).toEqual([]);
  });

  it("gets the value itself when the browser fills the form in", async () => {
    const { picker } = await mount();
    picker.formStateRestoreCallback("#00ff00", "autocomplete");
    expect(picker.value).toBe("#00ff00");
  });
});

describe.each(["fieldset", "hp-fieldset"])("hp-color-picker in a disabled %s", (tag) => {
  async function mountIn(fieldsetAttrs = "", attrs?: string) {
    document.body.innerHTML = `<form><${tag} ${fieldsetAttrs}>${markup(attrs)}</${tag}></form>`;
    await settle();
    const fieldset = document.querySelector(tag) as HTMLElement & { disabled: boolean };
    const disable = async (disabled: boolean) => {
      fieldset.disabled = disabled;
      // The browser calls this. hp-fieldset has its own events.
      if (tag === "fieldset") parts().picker.formDisabledCallback();
      await settle();
    };
    return { ...parts(), disable };
  }

  const isBlocked = () => {
    const { picker, saturation, hue, text, green } = parts();
    const states = [
      picker.hasAttribute("data-disabled"),
      saturation.disabled,
      hue.disabled,
      text.disabled,
      green.getAttribute("aria-disabled") === "true",
      green.getAttribute("tabindex") === "-1",
    ];
    expect(new Set(states).size, String(states)).toBe(1);
    return states[0];
  };

  it("is disabled with it and enabled with it, and keeps its own disabled", async () => {
    const { form, picker, hue, green, disable } = await mountIn();
    expect(isBlocked()).toBe(false);
    await disable(true);
    expect(isBlocked()).toBe(true);
    expect(entries(form)).toEqual([]);
    expect([picker.disabled, picker.hasAttribute("disabled")]).toEqual([false, false]);

    const events = eventsOf(picker);
    green.click();
    press(green, "Enter");
    press(hue, "ArrowRight");
    const down = new PointerEvent("pointerdown", { bubbles: true, button: 0 });
    picker.querySelector("hp-color-area")!.dispatchEvent(down);
    expect(picker.querySelector("[data-dragging]")).toBeNull();
    expect([picker.value, events]).toEqual(["#ff0000", []]);

    // Code still can, and it is sent when the fieldset is enabled.
    picker.value = "#0000ff";
    await disable(false);
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "#0000ff"]]);
  });

  it("is disabled from the start, and stays so on its own", async () => {
    const { picker, disable } = await mountIn("disabled", `name="x" disabled`);
    expect(isBlocked()).toBe(true);
    await disable(false);
    expect(isBlocked()).toBe(true);
    await disable(true);
    picker.disabled = false;
    await settle();
    expect(isBlocked()).toBe(true);
    await disable(false);
    expect(isBlocked()).toBe(false);
  });

  it("is enabled when it is moved out", async () => {
    const { form, picker } = await mountIn("disabled");
    form.append(picker);
    await settle();
    expect(isBlocked()).toBe(false);
    expect(entries(form)).toEqual([["x", "#ff0000"]]);
  });
});

describe("a click that a label sends to hp-color-picker", () => {
  // The browser, and hp-label, click the element that the label is for.
  it("focuses the first control that can have the focus, and changes nothing", async () => {
    const { picker, saturation } = await mount();
    const events = eventsOf(picker);
    picker.click();
    expect(document.activeElement).toBe(saturation);
    expect([picker.value, events]).toEqual(["#ff0000", []]);
  });

  it("is not the one on a part, which moves no focus", async () => {
    const { preview } = await mount();
    preview.click();
    expect(document.activeElement).toBe(document.body);
  });

  it("focuses the input of the area that is in the tab order", async () => {
    const { picker, saturation } = await mount();
    press(saturation, "ArrowDown");
    (document.activeElement as HTMLElement).blur();
    picker.click();
    expect((document.activeElement as HTMLElement).dataset.channel).toBe("brightness");
  });

  it("leaves the focus where it is inside the picker, and does nothing when disabled", async () => {
    const { picker, text } = await mount();
    text.focus();
    picker.click();
    expect(document.activeElement).toBe(text);
    text.blur();
    // Not a part, so the picker does not disable it: the trigger of a popover, for example.
    picker.prepend(document.createElement("button"));
    picker.disabled = true;
    picker.click();
    expect(document.activeElement).toBe(document.body);
  });
});
