import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type {
  ColorChangeDetail,
  HeadlessColorArea,
  HeadlessColorPicker,
  HeadlessColorSlider,
} from "./index.js";

const THUMB = "[data-hp-color-area-thumb]";
const RECT = { x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 };
/** A color away from every limit, so each key can move in both directions. */
const START = { s: 50, b: 60 };

function mockRect(element: HTMLElement) {
  element.getBoundingClientRect = () => RECT as DOMRect;
}

function mount<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html;
  document.querySelectorAll<HTMLElement>("hp-color-area").forEach(mockRect);
  return document.body.firstElementChild as T;
}

const mountArea = (attributes = "") =>
  mount<HeadlessColorArea>(`<hp-color-area ${attributes}></hp-color-area>`);

function mountInPicker(pickerAttributes = "", areaAttributes = "") {
  const picker = mount<HeadlessColorPicker>(
    `<hp-color-picker ${pickerAttributes}>
      <hp-color-area ${areaAttributes}></hp-color-area>
      <hp-color-slider></hp-color-slider>
    </hp-color-picker>`,
  );
  picker.setChannels(START);
  return {
    picker,
    area: picker.querySelector<HeadlessColorArea>("hp-color-area")!,
    slider: picker.querySelector<HeadlessColorSlider>("hp-color-slider")!,
  };
}

const inputOf = (area: HTMLElement, channel: "saturation" | "brightness") =>
  area.querySelector<HTMLInputElement>(
    `input[type=range][data-hp-color-range][data-channel="${channel}"]`,
  )!;
const saturationOf = (area: HTMLElement) => inputOf(area, "saturation");
const brightnessOf = (area: HTMLElement) => inputOf(area, "brightness");
const tabOrder = (area: HTMLElement) =>
  [saturationOf(area), brightnessOf(area)].map((input) => input.getAttribute("tabindex"));
const cssPosition = (area: HTMLElement) =>
  ["--hp-color-x", "--hp-color-y"].map((name) => area.style.getPropertyValue(name));

function record(target: EventTarget) {
  const events: { type: string; target: EventTarget | null; detail: ColorChangeDetail }[] = [];
  for (const type of ["hp-input", "hp-change"]) {
    target.addEventListener(type, (event) =>
      events.push({ type, target: event.target, detail: (event as CustomEvent).detail }),
    );
  }
  return events;
}

const typesOf = (events: { type: string }[]) => events.map(({ type }) => type);

function press(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  input.dispatchEvent(event);
  return event;
}

function pointer(target: EventTarget, type: string, x = 0, y = 0) {
  target.dispatchEvent(
    new PointerEvent(type, {
      clientX: x,
      clientY: y,
      pointerId: 1,
      button: 0,
      bubbles: true,
      cancelable: true,
    }),
  );
}

function changeNatively(input: HTMLInputElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(async () => {
  document.body.innerHTML = "";
  await nextTask();
});

describe("hp-color-area", () => {
  describe("structure and semantics", () => {
    it("nests both range inputs in the thumb", () => {
      const area = mountArea();
      const thumb = area.querySelector(THUMB)!;
      expect(area.getAttribute("data-hp-component")).toBe("color-area");
      expect(thumb.parentElement).toBe(area);
      expect(saturationOf(area).parentElement).toBe(thumb);
      expect(brightnessOf(area).parentElement).toBe(thumb);
    });

    it("exposes each channel on its input", () => {
      const { area } = mountInPicker();
      for (const [input, label, value] of [
        [saturationOf(area), "Saturation", "50"],
        [brightnessOf(area), "Brightness", "60"],
      ] as const) {
        expect([input.min, input.max, input.step, input.value]).toEqual(["0", "100", "1", value]);
        expect(input.getAttribute("aria-label")).toBe(label);
        expect(input.getAttribute("aria-valuetext")).toBe("Saturation 50%, Brightness 60%");
      }
      expect(brightnessOf(area).getAttribute("aria-orientation")).toBe("vertical");
      expect(saturationOf(area).hasAttribute("aria-orientation")).toBe(false);
    });

    it("uses custom labels and restores the defaults when removed", () => {
      const { area } = mountInPicker("", 'saturation-label="Croma" brightness-label="Brillo"');
      expect([area.saturationLabel, area.brightnessLabel]).toEqual(["Croma", "Brillo"]);
      expect(saturationOf(area).getAttribute("aria-label")).toBe("Croma");
      expect(brightnessOf(area).getAttribute("aria-label")).toBe("Brillo");
      expect(saturationOf(area).getAttribute("aria-valuetext")).toBe("Croma 50%, Brillo 60%");

      area.removeAttribute("saturation-label");
      area.removeAttribute("brightness-label");
      expect([area.saturationLabel, area.brightnessLabel]).toEqual(["Saturation", "Brightness"]);
      expect(brightnessOf(area).getAttribute("aria-valuetext")).toBe(
        "Saturation 50%, Brightness 60%",
      );
    });

    it("exposes the thumb position with brightness growing upwards", () => {
      const { picker, area } = mountInPicker();
      picker.setChannels({ s: 25, b: 90 });
      expect(cssPosition(area)).toEqual(["25%", "10%"]);
    });

    it("reuses its parts after reconnecting and works when cloned", () => {
      const area = mountArea();
      area.remove();
      document.body.append(area);
      expect(area.querySelectorAll(THUMB)).toHaveLength(1);

      const clone = area.cloneNode(true) as HeadlessColorArea;
      document.body.append(clone);
      expect(clone.querySelectorAll("input")).toHaveLength(2);
      const events = record(clone);
      press(saturationOf(clone), "ArrowRight");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });
  });

  describe("pointer", () => {
    it("changes saturation and brightness, and commits on release", () => {
      const area = mountArea();
      const events = record(area);
      const focus = vi.spyOn(saturationOf(area), "focus");

      pointer(area, "pointerdown", 25, 10);
      expect(document.activeElement).toBe(saturationOf(area));
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(area.hasAttribute("data-dragging")).toBe(true);
      expect(events[0].detail.channels).toMatchObject({ s: 25, b: 90 });

      pointer(document, "pointerup", 25, 10);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(area.hasAttribute("data-dragging")).toBe(false);
    });

    it("clamps positions outside the area", () => {
      const { picker, area } = mountInPicker();
      pointer(area, "pointerdown", 50, 50);
      pointer(document, "pointermove", 500, -500);
      expect(picker.channels).toMatchObject({ s: 100, b: 100 });
      pointer(document, "pointermove", -500, 500);
      expect(picker.channels).toMatchObject({ s: 0, b: 0 });
    });

    it("keeps the hue and takes saturation from x after passing through black", () => {
      const { picker, area } = mountInPicker();
      picker.setChannels({ h: 217 });
      pointer(area, "pointerdown", 40, 10);
      pointer(document, "pointermove", 40, 100);
      expect(picker.channels).toMatchObject({ h: 217, b: 0 });
      pointer(document, "pointermove", 40, 10);
      expect(picker.channels).toMatchObject({ h: 217, s: 40, b: 90 });
    });

    it("focuses the input that is in the tab order", () => {
      const { area } = mountInPicker();
      press(saturationOf(area), "ArrowUp");
      saturationOf(area).blur();
      brightnessOf(area).blur();
      pointer(area, "pointerdown", 50, 50);
      expect(document.activeElement).toBe(brightnessOf(area));
    });
  });

  describe("keyboard", () => {
    it.each([
      ["ArrowRight", false, 51, 60],
      ["ArrowLeft", false, 49, 60],
      ["ArrowUp", false, 50, 61],
      ["ArrowDown", false, 50, 59],
      ["ArrowRight", true, 60, 60],
      ["ArrowLeft", true, 40, 60],
      ["ArrowUp", true, 50, 70],
      ["ArrowDown", true, 50, 50],
      ["Home", false, 40, 60],
      ["End", false, 60, 60],
      ["PageUp", false, 50, 70],
      ["PageDown", false, 50, 50],
    ])("%s with shift %s moves to s %d, b %d", (key, shiftKey, s, b) => {
      const { picker, area } = mountInPicker();
      const events = record(picker);
      expect(press(saturationOf(area), key, { shiftKey }).defaultPrevented).toBe(true);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(picker.channels).toMatchObject({ s, b });
    });

    it("steps from the rounded value", () => {
      const { picker, area } = mountInPicker();
      picker.setChannels({ s: 50.4 });
      press(saturationOf(area), "ArrowRight");
      expect(picker.channels.s).toBe(51);
    });

    it("leaves other keys and browser shortcuts alone", () => {
      const { picker, area } = mountInPicker();
      const events = record(picker);
      expect(press(saturationOf(area), "Tab").defaultPrevented).toBe(false);
      expect(press(saturationOf(area), "ArrowUp", { altKey: true }).defaultPrevented).toBe(false);
      expect(events).toEqual([]);
      expect(tabOrder(area)).toEqual(["0", "-1"]);
    });

    it("moves focus and the tab order to the input of the changed channel", () => {
      const { area } = mountInPicker();
      expect(tabOrder(area)).toEqual(["0", "-1"]);
      saturationOf(area).focus();

      let tabOrderOnFocus: (string | null)[] = [];
      brightnessOf(area).addEventListener("focus", () => (tabOrderOnFocus = tabOrder(area)));
      const focus = vi.spyOn(brightnessOf(area), "focus");
      press(saturationOf(area), "ArrowUp");
      expect(document.activeElement).toBe(brightnessOf(area));
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(tabOrderOnFocus).toEqual(["-1", "0"]);
      expect(tabOrder(area)).toEqual(["-1", "0"]);

      press(brightnessOf(area), "Home");
      expect(document.activeElement).toBe(saturationOf(area));
      expect(tabOrder(area)).toEqual(["0", "-1"]);
    });

    it("makes an input focused by other means the active one", () => {
      const { area } = mountInPicker();
      brightnessOf(area).focus();
      expect(tabOrder(area)).toEqual(["-1", "0"]);
      saturationOf(area).focus();
      expect(tabOrder(area)).toEqual(["0", "-1"]);
    });

    it("moves focus even when the value is at its limit", () => {
      const { picker, area } = mountInPicker();
      picker.setChannels({ b: 100 });
      const events = record(picker);
      press(saturationOf(area), "ArrowUp");
      expect(document.activeElement).toBe(brightnessOf(area));
      expect(events).toEqual([]);
    });

    it("keeps the tab order through color updates and re-syncs", () => {
      const { picker, area } = mountInPicker();
      press(saturationOf(area), "ArrowUp");
      picker.setChannels({ h: 10, s: 20 });
      area.disabled = true;
      expect(tabOrder(area)).toEqual(["-1", "0"]);
      area.disabled = false;
      area.remove();
      picker.append(area);
      expect(tabOrder(area)).toEqual(["-1", "0"]);
    });

    it("does not switch inputs for a key pressed during a drag", () => {
      const { picker, area } = mountInPicker();
      pointer(area, "pointerdown", 50, 40);
      expect(press(saturationOf(area), "ArrowUp").defaultPrevented).toBe(true);
      expect(picker.channels.b).toBe(60);
      expect(document.activeElement).toBe(saturationOf(area));
      expect(tabOrder(area)).toEqual(["0", "-1"]);
    });
  });

  describe("native changes made by assistive technology", () => {
    it("changes only brightness and makes that input the active one", () => {
      const { picker, area } = mountInPicker();
      const events = record(picker);
      changeNatively(brightnessOf(area), "30");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(picker.channels).toMatchObject({ s: 50, b: 30 });
      expect(tabOrder(area)).toEqual(["-1", "0"]);
    });

    it("changes only saturation and makes that input the active one", () => {
      const { picker, area } = mountInPicker();
      press(saturationOf(area), "ArrowUp");
      changeNatively(saturationOf(area), "30");
      expect(picker.channels).toMatchObject({ s: 30, b: 61 });
      expect(tabOrder(area)).toEqual(["0", "-1"]);
    });
  });

  it("does nothing when disabled", () => {
    const { picker, area } = mountInPicker("", "disabled");
    const events = record(picker);
    expect(area.hasAttribute("data-disabled")).toBe(true);
    expect(saturationOf(area).disabled).toBe(true);
    expect(brightnessOf(area).disabled).toBe(true);
    press(saturationOf(area), "ArrowUp");
    changeNatively(brightnessOf(area), "30");
    pointer(area, "pointerdown", 10, 10);
    expect(events).toEqual([]);
    expect(picker.channels).toMatchObject(START);
    expect(area.hasAttribute("data-dragging")).toBe(false);
    expect(tabOrder(area)).toEqual(["0", "-1"]);
  });

  it("emits once per action, from the picker", () => {
    const { picker, area } = mountInPicker();
    const events = record(picker);
    press(saturationOf(area), "ArrowRight");
    pointer(area, "pointerdown", 10, 10);
    pointer(document, "pointerup", 10, 10);
    expect(typesOf(events)).toEqual(["hp-input", "hp-change", "hp-input", "hp-change"]);
    expect(events.every(({ target }) => target === picker)).toBe(true);
  });

  it("stays in sync with a hue slider in the same picker", () => {
    const { picker, area, slider } = mountInPicker();
    const hue = slider.querySelector("input")!;
    changeNatively(hue, "120");
    expect(area.style.getPropertyValue("--hp-color-hue")).toBe("120");

    press(saturationOf(area), "End");
    expect(picker.channels).toMatchObject({ h: 120, s: 60 });
    expect(hue.value).toBe("120");
    expect(slider.style.getPropertyValue("--hp-color-value")).toBe(
      area.style.getPropertyValue("--hp-color-value"),
    );
  });
});
