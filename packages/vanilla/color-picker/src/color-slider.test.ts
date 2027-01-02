import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type {
  ColorChangeDetail,
  ColorChannel,
  HeadlessColorPicker,
  HeadlessColorSlider,
} from "./index.js";

const TRACK = "[data-hp-color-slider-track]";
const RECT = { x: 0, y: 0, left: 0, top: 0, right: 100, bottom: 10, width: 100, height: 10 };

function mount<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html;
  for (const track of document.querySelectorAll<HTMLElement>(TRACK)) {
    track.getBoundingClientRect = () => RECT as DOMRect;
  }
  return document.body.firstElementChild as T;
}

const mountSlider = (attributes = "") =>
  mount<HeadlessColorSlider>(`<hp-color-slider ${attributes}></hp-color-slider>`);

function mountInPicker(pickerAttributes = "", sliderAttributes = "") {
  const picker = mount<HeadlessColorPicker>(
    `<hp-color-picker ${pickerAttributes}>
      <hp-color-slider ${sliderAttributes}></hp-color-slider>
    </hp-color-picker>`,
  );
  return { picker, slider: picker.querySelector<HeadlessColorSlider>("hp-color-slider")! };
}

const trackOf = (slider: HTMLElement) => slider.querySelector<HTMLElement>(TRACK)!;
const rangeOf = (slider: HTMLElement) =>
  slider.querySelector<HTMLInputElement>("input[type=range][data-hp-color-range]")!;
const cssX = (slider: HTMLElement) => slider.style.getPropertyValue("--hp-color-x");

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

function press(slider: HTMLElement, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  rangeOf(slider).dispatchEvent(event);
  return event;
}

function pointer(target: EventTarget, type: string, x = 0, init: PointerEventInit = {}) {
  const event = new PointerEvent(type, {
    clientX: x,
    clientY: 5,
    pointerId: 1,
    button: 0,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(async () => {
  document.body.innerHTML = "";
  await nextTask();
});

describe("hp-color-slider", () => {
  describe("structure and semantics", () => {
    it("nests the range input in the thumb and the thumb in the track", () => {
      const slider = mountSlider();
      const thumb = trackOf(slider).querySelector("[data-hp-color-slider-thumb]")!;
      expect(rangeOf(slider).parentElement).toBe(thumb);
      expect(thumb.parentElement).toBe(trackOf(slider));
      expect(trackOf(slider).parentElement).toBe(slider);
      expect(slider.getAttribute("data-hp-component")).toBe("color-slider");
    });

    it.each([
      ["hue", "Hue", "360", "217", "217°"],
      ["saturation", "Saturation", "100", "76", "76%"],
      ["brightness", "Brightness", "100", "96", "96%"],
      ["alpha", "Alpha", "100", "50", "50%"],
    ])("exposes the %s channel", (channel, label, max, value, text) => {
      const slider = mountSlider(`channel="${channel}" value="#3b82f680"`);
      const range = rangeOf(slider);
      expect(slider.getAttribute("data-channel")).toBe(channel);
      expect(range.min).toBe("0");
      expect(range.max).toBe(max);
      expect(range.step).toBe("1");
      expect(range.value).toBe(value);
      expect(range.getAttribute("aria-label")).toBe(label);
      expect(range.getAttribute("aria-valuetext")).toBe(text);
    });

    it("lets label override the default name and restores it when removed", () => {
      const slider = mountSlider('label="Tono"');
      expect(rangeOf(slider).getAttribute("aria-label")).toBe("Tono");
      slider.removeAttribute("label");
      expect(rangeOf(slider).getAttribute("aria-label")).toBe("Hue");
    });

    it("defaults to hue, also for an unknown or removed channel", () => {
      const slider = mountSlider();
      expect(slider.channel).toBe("hue");
      slider.channel = "alpha";
      expect(rangeOf(slider).max).toBe("100");
      slider.channel = "toString" as ColorChannel;
      expect(slider.channel).toBe("hue");
      expect(slider.getAttribute("data-channel")).toBe("hue");
      expect(rangeOf(slider).max).toBe("360");

      slider.setAttribute("channel", "alpha");
      slider.removeAttribute("channel");
      expect(slider.channel).toBe("hue");
    });

    it("exposes the thumb position", () => {
      const slider = mountSlider('value="#00ffff"');
      expect(cssX(slider)).toBe("50%");
      slider.channel = "alpha";
      expect(cssX(slider)).toBe("100%");
    });

    it("finds its own range input next to inputs added by the page", () => {
      const slider = mountSlider();
      const own = rangeOf(slider);
      const foreign = document.createElement("input");
      trackOf(slider).prepend(foreign);

      slider.value = "#00ffff";
      expect(own.value).toBe("180");
      expect(foreign.value).toBe("");
      pointer(trackOf(slider), "pointerdown", 50);
      expect(document.activeElement).toBe(own);
    });

    it("builds missing parts when it syncs, not when it is pressed", () => {
      const slider = mountSlider();
      trackOf(slider).remove();
      pointer(slider, "pointerdown", 50);
      expect(slider.querySelector(TRACK)).toBeNull();

      slider.value = "#00ffff";
      expect(rangeOf(slider).value).toBe("180");
    });

    it("reuses its parts after reconnecting and works when cloned", () => {
      const slider = mountSlider();
      slider.remove();
      document.body.append(slider);
      expect(slider.querySelectorAll(TRACK)).toHaveLength(1);

      const clone = slider.cloneNode(true) as HeadlessColorSlider;
      document.body.append(clone);
      expect(clone.querySelectorAll(TRACK)).toHaveLength(1);
      const events = record(clone);
      press(clone, "ArrowRight");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });
  });

  describe("keyboard", () => {
    it.each([
      ["ArrowRight", false, 181],
      ["ArrowUp", false, 181],
      ["ArrowLeft", false, 179],
      ["ArrowDown", false, 179],
      ["ArrowRight", true, 190],
      ["ArrowUp", true, 190],
      ["ArrowLeft", true, 170],
      ["ArrowDown", true, 170],
      ["PageUp", false, 190],
      ["PageDown", false, 170],
      ["Home", false, 0],
      ["End", false, 360],
    ])("%s with shift %s moves hue 180 to %d", (key, shiftKey, expected) => {
      const slider = mountSlider('value="#00ffff"');
      const events = record(slider);
      const event = press(slider, key, { shiftKey });
      expect(event.defaultPrevented).toBe(true);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(events[1].detail.channels.h).toBe(expected);
      expect(rangeOf(slider).value).toBe(String(expected));
    });

    it.each(["ArrowRight", "PageUp", "End"])("emits nothing for %s at the maximum", (key) => {
      const slider = mountSlider('channel="alpha"');
      const events = record(slider);
      expect(press(slider, key).defaultPrevented).toBe(true);
      expect(events).toEqual([]);
    });

    it.each(["ArrowLeft", "PageDown", "Home"])("emits nothing for %s at the minimum", (key) => {
      const slider = mountSlider();
      const events = record(slider);
      expect(press(slider, key).defaultPrevented).toBe(true);
      expect(events).toEqual([]);
    });

    it("moves alpha in hundredths", () => {
      const slider = mountSlider('channel="alpha" value="rgb(0 0 0 / 0.5)"');
      const events = record(slider);
      press(slider, "ArrowRight");
      expect(events[0].detail.channels.a).toBe(0.51);
    });

    it("steps from the rounded value", () => {
      const { picker, slider } = mountInPicker();
      picker.setChannels({ h: 100.4 });
      press(slider, "ArrowRight");
      expect(picker.channels.h).toBe(101);
    });

    it("leaves other keys and browser shortcuts alone", () => {
      const slider = mountSlider('value="#00ffff"');
      const events = record(slider);
      expect(press(slider, "Tab").defaultPrevented).toBe(false);
      expect(press(slider, "ArrowLeft", { altKey: true }).defaultPrevented).toBe(false);
      expect(press(slider, "ArrowLeft", { metaKey: true }).defaultPrevented).toBe(false);
      expect(press(slider, "Home", { ctrlKey: true }).defaultPrevented).toBe(false);
      expect(events).toEqual([]);
    });

    it("emits when the hue moves on black", () => {
      const slider = mountSlider();
      const events = record(slider);
      press(slider, "ArrowRight");
      expect(events[0].type).toBe("hp-input");
      expect(events[0].detail.value).toBe("#000000");
      expect(events[0].detail.channels.h).toBe(1);
    });
  });

  describe("pointer", () => {
    it("changes on press and move, and commits on release", () => {
      const slider = mountSlider();
      const events = record(slider);
      const focus = vi.spyOn(rangeOf(slider), "focus");

      pointer(trackOf(slider), "pointerdown", 50);
      expect(document.activeElement).toBe(rangeOf(slider));
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(slider.hasAttribute("data-dragging")).toBe(true);
      expect(typesOf(events)).toEqual(["hp-input"]);
      expect(events[0].detail.channels.h).toBe(180);

      pointer(document, "pointermove", 75);
      expect(typesOf(events)).toEqual(["hp-input", "hp-input"]);
      expect(events[1].detail.channels.h).toBe(270);

      pointer(document, "pointerup", 75);
      expect(typesOf(events)).toEqual(["hp-input", "hp-input", "hp-change"]);
      expect(events[2].detail.channels.h).toBe(270);
      expect(slider.hasAttribute("data-dragging")).toBe(false);

      pointer(document, "pointermove", 10);
      expect(events).toHaveLength(3);
    });

    it("clamps positions outside the track", () => {
      const { picker, slider } = mountInPicker();
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(document, "pointermove", 500);
      expect(picker.channels.h).toBe(360);
      pointer(document, "pointermove", -500);
      expect(picker.channels.h).toBe(0);
    });

    it("ignores a track without size", () => {
      const { picker, slider } = mountInPicker('value="#00ffff"');
      trackOf(slider).getBoundingClientRect = () => ({ ...RECT, width: 0 }) as DOMRect;
      pointer(trackOf(slider), "pointerdown", 50);
      expect(picker.channels.h).toBe(180);
    });

    it("commits on pointercancel", () => {
      const slider = mountSlider();
      const events = record(slider);
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(document, "pointercancel");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(slider.hasAttribute("data-dragging")).toBe(false);
    });

    it("starts only with the primary button", () => {
      const slider = mountSlider();
      const events = record(slider);
      pointer(trackOf(slider), "pointerdown", 50, { button: 2 });
      pointer(document, "pointermove", 75);
      expect(events).toEqual([]);
      expect(slider.hasAttribute("data-dragging")).toBe(false);
    });

    it("ignores handled keys until the drag ends", () => {
      const slider = mountSlider();
      const events = record(slider);
      pointer(trackOf(slider), "pointerdown", 50);

      expect(press(slider, "ArrowRight").defaultPrevented).toBe(true);
      expect(typesOf(events)).toEqual(["hp-input"]);
      expect(rangeOf(slider).value).toBe("180");
      expect(slider.hasAttribute("data-dragging")).toBe(true);

      pointer(document, "pointermove", 75);
      pointer(document, "pointerup", 75);
      expect(typesOf(events)).toEqual(["hp-input", "hp-input", "hp-change"]);
      expect(events[2].detail.channels.h).toBe(270);
    });

    it("ignores a second pointer", () => {
      const { picker, slider } = mountInPicker();
      const events = record(picker);
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(trackOf(slider), "pointerdown", 10, { pointerId: 2 });
      pointer(document, "pointermove", 20, { pointerId: 2 });
      pointer(document, "pointerup", 20, { pointerId: 2 });
      expect(picker.channels.h).toBe(180);
      expect(slider.hasAttribute("data-dragging")).toBe(true);
      expect(typesOf(events)).toEqual(["hp-input"]);
    });
  });

  it("keeps the range on the color after a form reset", () => {
    const form = mount<HTMLFormElement>(
      '<form><hp-color-slider value="#00ffff"></hp-color-slider></form>',
    );
    const slider = form.querySelector<HeadlessColorSlider>("hp-color-slider")!;
    slider.value = "#0000ff";
    expect(rangeOf(slider).defaultValue).toBe("240");
    form.reset();
    expect(rangeOf(slider).value).toBe("240");
  });

  describe("pointer capture", () => {
    /** happy-dom records the capture but never rejects or loses it, so the tests decide. */
    function mountCapturing(setPointerCapture: (id: number) => void) {
      const slider = mountSlider();
      const track = trackOf(slider);
      track.setPointerCapture = setPointerCapture;
      return { slider, track, events: record(slider) };
    }

    it("captures the pointer on the track", () => {
      const capture = vi.fn();
      const { track } = mountCapturing(capture);
      pointer(track, "pointerdown", 50, { pointerId: 7 });
      expect(capture.mock.calls).toEqual([[7]]);
    });

    it("still drags when the capture throws", () => {
      const { track, events } = mountCapturing(() => {
        throw new DOMException("No active pointer", "NotFoundError");
      });
      pointer(track, "pointerdown", 50);
      pointer(document, "pointerup", 50);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });

    it("commits once when the capture is lost", () => {
      const { slider, track, events } = mountCapturing(vi.fn());
      pointer(track, "pointerdown", 50);
      pointer(track, "lostpointercapture", 0, { pointerId: 2 });
      expect(slider.hasAttribute("data-dragging")).toBe(true);
      // Touch captures the pointed element first, which loses it to the track.
      pointer(rangeOf(slider), "lostpointercapture");
      expect(slider.hasAttribute("data-dragging")).toBe(true);

      pointer(track, "lostpointercapture");
      expect(slider.hasAttribute("data-dragging")).toBe(false);
      pointer(document, "pointermove", 75);
      pointer(document, "pointerup", 75);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(events[1].detail.channels.h).toBe(180);
    });

    it("does not end twice when it is lost after the release", () => {
      const { track, events } = mountCapturing(vi.fn());
      pointer(track, "pointerdown", 50);
      pointer(track, "pointerup", 50);
      pointer(track, "lostpointercapture");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });
  });

  it("follows native changes made by assistive technology", () => {
    const slider = mountSlider('channel="alpha"');
    const events = record(slider);
    rangeOf(slider).value = "40";
    rangeOf(slider).dispatchEvent(new Event("input", { bubbles: true }));
    expect(typesOf(events)).toEqual(["hp-input"]);
    expect(events[0].detail.channels.a).toBe(0.4);
    rangeOf(slider).dispatchEvent(new Event("change", { bubbles: true }));
    expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
  });

  describe("disabled", () => {
    it.each([
      ["itself", "", "disabled"],
      ["its picker", "disabled", ""],
    ])("does nothing when disabled by %s", (_by, pickerAttributes, sliderAttributes) => {
      const { picker, slider } = mountInPicker(pickerAttributes, sliderAttributes);
      const events = record(picker);
      expect(rangeOf(slider).disabled).toBe(true);
      press(slider, "ArrowRight");
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(document, "pointermove", 75);
      expect(events).toEqual([]);
      expect(picker.channels.h).toBe(0);
      expect(slider.hasAttribute("data-dragging")).toBe(false);

      picker.disabled = false;
      slider.disabled = false;
      expect(rangeOf(slider).disabled).toBe(false);
    });

    it.each(["slider", "picker"] as const)(
      "commits and ends the drag when the %s becomes disabled",
      (which) => {
        const parts = mountInPicker();
        const { picker, slider } = parts;
        const events = record(picker);
        pointer(trackOf(slider), "pointerdown", 50);
        parts[which].disabled = true;
        expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
        expect(slider.hasAttribute("data-dragging")).toBe(false);

        parts[which].disabled = false;
        pointer(document, "pointermove", 75);
        pointer(document, "pointerup", 75);
        expect(events).toHaveLength(2);
        expect(picker.channels.h).toBe(180);

        pointer(trackOf(slider), "pointerdown", 25);
        expect(picker.channels.h).toBe(90);
      },
    );
  });

  describe("inside a picker", () => {
    it("emits once per action, from the picker", () => {
      const { picker, slider } = mountInPicker();
      const events = record(picker);
      press(slider, "ArrowRight");
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(document, "pointerup", 50);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change", "hp-input", "hp-change"]);
      expect(events.every(({ target }) => target === picker)).toBe(true);
    });

    it("ignores its own value until it leaves", () => {
      const { picker, slider } = mountInPicker('value="#ff0000"', 'value="#00ff00"');
      expect(picker.value).toBe("#ff0000");
      expect(slider.value).toBe("#ff0000");
      slider.value = "#0000ff";
      expect(picker.value).toBe("#ff0000");
      expect(rangeOf(slider).value).toBe("0");

      slider.remove();
      document.body.append(slider);
      expect(slider.value).toBe("#0000ff");
      expect(rangeOf(slider).value).toBe("240");
      expect(picker.value).toBe("#ff0000");
    });
  });

  describe("removal", () => {
    it("ends the drag without emitting", () => {
      const { picker, slider } = mountInPicker();
      const events = record(picker);
      pointer(trackOf(slider), "pointerdown", 50);
      slider.remove();
      expect(slider.hasAttribute("data-dragging")).toBe(false);
      pointer(document, "pointermove", 75);
      pointer(document, "pointerup", 75);
      picker.colorState.commitUserChange();
      expect(typesOf(events)).toEqual(["hp-input"]);
      expect(picker.channels.h).toBe(180);
    });

    it("ends the drag when a listener removes it on the first change", () => {
      const { picker, slider } = mountInPicker();
      picker.addEventListener("hp-input", () => slider.remove(), { once: true });
      pointer(trackOf(slider), "pointerdown", 50);
      picker.append(slider);
      const events = record(picker);
      pointer(document, "pointermove", 75);
      pointer(document, "pointerup", 75);
      expect(events).toEqual([]);
      expect(picker.channels.h).toBe(180);
    });

    it("forgets an uncommitted native change", () => {
      const { picker, slider } = mountInPicker();
      const events = record(picker);
      rangeOf(slider).value = "40";
      rangeOf(slider).dispatchEvent(new Event("input", { bubbles: true }));
      slider.remove();
      picker.colorState.commitUserChange();
      expect(typesOf(events)).toEqual(["hp-input"]);
    });

    it("does not cancel the gesture of another primitive when idle", () => {
      const { picker, slider } = mountInPicker();
      const other = document.createElement("hp-color-slider");
      picker.append(other);
      const events = record(picker);
      pointer(trackOf(slider), "pointerdown", 50);
      other.remove();
      pointer(document, "pointerup", 50);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });
  });

  describe("click after a drag", () => {
    const listener = vi.fn();
    const click = (target: Element) => target.dispatchEvent(new Event("click", { bubbles: true }));

    afterEach(() => {
      document.removeEventListener("click", listener);
      listener.mockClear();
    });

    function drag() {
      const slider = mountSlider();
      document.addEventListener("click", listener);
      pointer(trackOf(slider), "pointerdown", 50);
      pointer(document, "pointerup", 150);
      return slider;
    }

    it("hides from the page only the click that ends a drag outside the track", () => {
      drag();
      click(document.body);
      expect(listener).not.toHaveBeenCalled();
      click(document.body);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("lets a click on the track through", () => {
      click(trackOf(drag()));
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("lets a click in a later task through", async () => {
      drag();
      await nextTask();
      click(document.body);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("also hides it when the slider was disabled during the drag", () => {
      const slider = mountSlider();
      document.addEventListener("click", listener);
      pointer(trackOf(slider), "pointerdown", 50);
      slider.disabled = true;
      pointer(document, "pointerup", 150);
      click(document.body);
      expect(listener).not.toHaveBeenCalled();
    });
  });
});
