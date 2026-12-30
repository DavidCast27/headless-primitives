import { afterEach, describe, expect, it, vi } from "vitest";
import "./index.js";
import type { HeadlessColorPicker, HeadlessColorSwatch } from "./index.js";

function mount<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html;
  return document.body.firstElementChild as T;
}

const mountSwatch = (attributes = "") =>
  mount<HeadlessColorSwatch>(`<hp-color-swatch ${attributes}></hp-color-swatch>`);

function mountInPicker(pickerAttributes = "", swatchAttributes = "") {
  const picker = mount<HeadlessColorPicker>(
    `<hp-color-picker ${pickerAttributes}>
      <hp-color-swatch ${swatchAttributes}></hp-color-swatch>
    </hp-color-picker>`,
  );
  return { picker, swatch: picker.querySelector<HeadlessColorSwatch>("hp-color-swatch")! };
}

const attributesOf = (element: Element, ...names: string[]) =>
  names.map((name) => element.getAttribute(name));
const cssColor = (element: HTMLElement) => element.style.getPropertyValue("--hp-color-value");

function record(target: EventTarget) {
  const events: { type: string; target: EventTarget | null; detail: unknown }[] = [];
  for (const type of ["hp-input", "hp-change", "hp-select"]) {
    target.addEventListener(type, (event) =>
      events.push({ type, target: event.target, detail: (event as CustomEvent).detail }),
    );
  }
  return events;
}

const typesOf = (events: { type: string }[]) => events.map(({ type }) => type);

function press(target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-color-swatch", () => {
  describe("label", () => {
    it("is an image labelled with its color, updated with it", () => {
      const swatch = mountSwatch('value="#ff0000"');
      expect(attributesOf(swatch, "data-hp-component", "role", "aria-label")).toEqual([
        "color-swatch",
        "img",
        "#ff0000",
      ]);
      swatch.value = "#00ff00";
      expect(swatch.getAttribute("aria-label")).toBe("#00ff00");
    });

    it("follows the color and the format of the picker", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"');
      picker.format = "rgb";
      expect(swatch.getAttribute("aria-label")).toBe("rgb(255 0 0)");
      picker.value = "#00ff00";
      expect(swatch.getAttribute("aria-label")).toBe("rgb(0 255 0)");
    });

    it("never replaces a consumer label", () => {
      const swatch = mountSwatch('value="#ff0000" aria-label="Brand red"');
      swatch.value = "#00ff00";
      expect(swatch.getAttribute("aria-label")).toBe("Brand red");
    });

    it("writes no label when aria-labelledby is present", () => {
      const swatch = mountSwatch('value="#ff0000" aria-labelledby="name"');
      swatch.value = "#00ff00";
      expect(attributesOf(swatch, "aria-label", "aria-labelledby")).toEqual([null, "name"]);
    });

    it("lets a consumer label set later win", () => {
      const swatch = mountSwatch('value="#ff0000"');
      swatch.setAttribute("aria-label", "Brand");
      swatch.value = "#00ff00";
      expect(swatch.getAttribute("aria-label")).toBe("Brand");

      const other = mountSwatch('value="#ff0000"');
      other.setAttribute("aria-labelledby", "name");
      other.value = "#00ff00";
      expect(other.hasAttribute("aria-label")).toBe(false);
    });

    it("keeps updating its own label in a clone", () => {
      const clone = mountSwatch('value="#ff0000"').cloneNode(true) as HeadlessColorSwatch;
      document.body.append(clone);
      clone.value = "#00ff00";
      expect(clone.getAttribute("aria-label")).toBe("#00ff00");
    });
  });

  describe("value", () => {
    it("follows the picker without a value", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"');
      expect([swatch.value, cssColor(swatch)]).toEqual(["#ff0000", "#ff0000"]);
      picker.setChannels({ h: 120 });
      expect([swatch.value, cssColor(swatch)]).toEqual(["#00ff00", "#00ff00"]);
    });

    it("shows its own value instead of the color of the picker", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"', 'value="#0000ff80"');
      picker.value = "#00ff00";
      expect(picker.value).toBe("#00ff00");
      expect([swatch.value, cssColor(swatch)]).toEqual(["#0000ff80", "#0000ff80"]);
      expect(swatch.style.getPropertyValue("--hp-color-opaque")).toBe("#0000ff");
      expect(swatch.style.getPropertyValue("--hp-color-hue")).toBe("240");
      expect(swatch.style.getPropertyValue("--hp-color-saturation")).toBe("100");
      picker.setChannels({ s: 25 });
      expect(swatch.style.getPropertyValue("--hp-color-saturation")).toBe("100");
    });

    it("keeps an explicit value that equals the default color", () => {
      const { swatch } = mountInPicker('value="#ff0000"', 'value="#000000"');
      expect([swatch.value, cssColor(swatch)]).toEqual(["#000000", "#000000"]);
      swatch.value = "";
      expect(swatch.value).toBe("#ff0000");
      swatch.value = "#000000";
      expect([swatch.value, cssColor(swatch)]).toEqual(["#000000", "#000000"]);
    });

    it("returns to following the picker when the value is removed", () => {
      const { swatch } = mountInPicker('value="#ff0000"', 'value="#0000ff"');
      swatch.removeAttribute("value");
      expect([swatch.value, cssColor(swatch)]).toEqual(["#ff0000", "#ff0000"]);

      swatch.value = "#0000ff";
      swatch.value = null;
      expect([swatch.value, cssColor(swatch)]).toEqual(["#ff0000", "#ff0000"]);
    });

    it("keeps the previous color for an invalid value", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"', 'value="#0000ff"');
      swatch.value = "nope";
      expect(swatch.value).toBe("#0000ff");

      swatch.value = null;
      swatch.value = "nope";
      picker.value = "#00ff00";
      expect(swatch.value).toBe("#00ff00");
    });

    it("shows the default color alone without a value", () => {
      const swatch = mountSwatch();
      expect([swatch.value, cssColor(swatch)]).toEqual(["#000000", "#000000"]);
      swatch.value = "#ff0000";
      swatch.value = null;
      expect([swatch.value, cssColor(swatch)]).toEqual(["#000000", "#000000"]);
    });

    it("follows the next picker after moving", () => {
      const { swatch } = mountInPicker('value="#ff0000"');
      const next = document.createElement("hp-color-picker") as HeadlessColorPicker;
      next.value = "#00ff00";
      document.body.append(next);
      swatch.remove();
      expect(swatch.value).toBe("#000000");
      next.append(swatch);
      expect([swatch.value, cssColor(swatch)]).toEqual(["#00ff00", "#00ff00"]);
    });
  });

  describe("order of its attributes", () => {
    // hp-toolbar takes a tabindex that comes before `data-hp-component` as the author's
    const isComponentFirst = (swatch: Element) => {
      const names = swatch.getAttributeNames();
      return (
        names.includes("tabindex") && names.indexOf("data-hp-component") < names.indexOf("tabindex")
      );
    };

    it("writes data-hp-component before its tabindex", () => {
      const swatch = document.createElement("hp-color-swatch");
      swatch.setAttribute("selectable", "");
      document.body.append(swatch);
      expect(isComponentFirst(swatch)).toBe(true);
    });

    it("writes data-hp-component first when it is upgraded in the document", () => {
      // On upgrade, the attributes are reported before connectedCallback runs
      const swatch = document.createElement("hp-color-swatch") as HeadlessColorSwatch;
      const connected = vi.spyOn(swatch, "connectedCallback").mockImplementation(() => {});
      document.body.append(swatch);
      swatch.setAttribute("selectable", "");
      swatch.setAttribute("value", "#ff0000");
      connected.mockRestore();
      swatch.connectedCallback();
      expect(isComponentFirst(swatch)).toBe(true);
    });
  });

  describe("selectable in a picker", () => {
    it("is a button pressed while it matches the picker", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"', 'value="#00ff00" selectable');
      const state = () => attributesOf(swatch, "aria-pressed", "data-state");
      expect(attributesOf(swatch, "role", "tabindex")).toEqual(["button", "0"]);
      expect(state()).toEqual(["false", "off"]);
      picker.value = "#00ff00";
      expect(state()).toEqual(["true", "on"]);
      picker.setChannels({ a: 0.5 });
      expect(state()).toEqual(["false", "off"]);
      swatch.value = "#00ff0080";
      expect(state()).toEqual(["true", "on"]);
    });

    it("compares in hex whatever the format of the picker", () => {
      // Both are hsl(217 91% 60%).
      const { picker, swatch } = mountInPicker(
        'value="#3b82f6" format="hsl"',
        'value="#3c83f6" selectable',
      );
      expect(swatch.value).toBe(picker.value);
      expect(swatch.getAttribute("aria-pressed")).toBe("false");
    });

    it.each([
      ["click", (swatch: HTMLElement) => swatch.click()],
      ["Enter", (swatch: HTMLElement) => press(swatch, "Enter")],
      ["Space", (swatch: HTMLElement) => press(swatch, " ")],
    ])("selects its color with %s", (_name, activate) => {
      const { picker, swatch } = mountInPicker('value="#ff0000"', 'value="#00ff0080" selectable');
      const events = record(picker);
      activate(swatch);
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(events.every(({ target }) => target === picker)).toBe(true);
      expect(events[1].detail).toMatchObject({ value: "#00ff0080", format: "hex" });
      expect(picker.value).toBe("#00ff0080");
      expect(swatch.getAttribute("aria-pressed")).toBe("true");
    });

    it("emits nothing for the current color and keeps its precision", () => {
      const { picker, swatch } = mountInPicker("", 'value="#ff0000" selectable');
      picker.setChannels({ h: 0.05, s: 100, b: 99.95 });
      expect(swatch.getAttribute("aria-pressed")).toBe("true");
      const events = record(picker);
      swatch.click();
      expect(events).toEqual([]);
      expect(picker.channels).toMatchObject({ h: 0.05, b: 99.95 });
    });

    it("keeps the hue for grays, and hue and saturation for black", () => {
      const { picker, swatch } = mountInPicker("", 'value="#808080" selectable');
      picker.setChannels({ h: 217, s: 76, b: 96 });
      swatch.click();
      expect(picker.channels).toMatchObject({ h: 217, s: 0 });

      picker.setChannels({ s: 76, b: 96 });
      swatch.value = "#000000";
      swatch.click();
      expect(picker.channels).toMatchObject({ h: 217, s: 76, b: 0 });
    });

    it("has nothing to select without a value", () => {
      const { picker, swatch } = mountInPicker('value="#ff0000"', "selectable");
      const events = record(picker);
      swatch.click();
      press(swatch, "Enter");
      expect(events).toEqual([]);
      expect(picker.value).toBe("#ff0000");
    });
  });

  describe("keyboard", () => {
    it("prevents scrolling and ignores repeated keys", () => {
      const swatch = mountSwatch('value="#ff0000" selectable');
      const events = record(swatch);
      expect(press(swatch, " ").defaultPrevented).toBe(true);
      expect(press(swatch, " ", { repeat: true }).defaultPrevented).toBe(true);
      press(swatch, "Enter", { repeat: true });
      expect(typesOf(events)).toEqual(["hp-select"]);
    });

    it("leaves other keys alone, and every key when it is an image", () => {
      const swatch = mountSwatch('value="#ff0000" selectable');
      const events = record(swatch);
      expect(press(swatch, "a").defaultPrevented).toBe(false);
      swatch.selectable = false;
      expect(press(swatch, " ").defaultPrevented).toBe(false);
      swatch.click();
      expect(events).toEqual([]);
    });
  });

  it("is a plain button outside a picker", () => {
    const swatch = mountSwatch('value="#ff0000" selectable');
    const events = record(swatch);
    expect(attributesOf(swatch, "role", "tabindex", "aria-pressed", "data-state")).toEqual([
      "button",
      "0",
      null,
      null,
    ]);
    swatch.click();
    expect(events).toEqual([{ type: "hp-select", target: swatch, detail: { value: "#ff0000" } }]);
  });

  it("drops the pressed state when it leaves the picker", () => {
    const { swatch } = mountInPicker("", 'value="#ff0000" selectable');
    swatch.remove();
    document.body.append(swatch);
    expect(attributesOf(swatch, "aria-pressed", "data-state")).toEqual([null, null]);
  });

  describe("disabled", () => {
    it.each([
      ["itself", "", "disabled"],
      ["the picker", "disabled", ""],
    ])("does not activate when disabled by %s", (_name, pickerAttributes, swatchAttributes) => {
      const { picker, swatch } = mountInPicker(
        pickerAttributes,
        `value="#ff0000" selectable ${swatchAttributes}`,
      );
      const events = record(picker);
      expect(attributesOf(swatch, "aria-disabled", "tabindex")).toEqual(["true", "-1"]);
      swatch.click();
      press(swatch, "Enter");
      press(swatch, " ");
      expect(events).toEqual([]);

      picker.disabled = false;
      swatch.disabled = false;
      expect(attributesOf(swatch, "aria-disabled", "tabindex")).toEqual([null, "0"]);
      swatch.click();
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });
  });

  describe("turning selectable off", () => {
    it("restores the image and removes the button attributes", () => {
      const { swatch } = mountInPicker("", 'value="#ff0000" selectable disabled');
      swatch.removeAttribute("selectable");
      expect(swatch.selectable).toBe(false);
      expect(swatch.getAttribute("role")).toBe("img");
      expect(
        attributesOf(swatch, "tabindex", "aria-pressed", "data-state", "aria-disabled"),
      ).toEqual([null, null, null, null]);
    });

    it("leaves the tabindex of an image to the consumer", () => {
      const swatch = mountSwatch('value="#ff0000" tabindex="0"');
      swatch.value = "#00ff00";
      expect(swatch.getAttribute("tabindex")).toBe("0");
    });
  });
});
