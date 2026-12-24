import { customElement } from "@headless-primitives/utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ColorElement } from "./color-element.js";
import "./index.js";
import type { ColorChangeDetail, ColorFormat, HeadlessColorPicker } from "./index.js";

/** Smallest possible primitive: exposes the protected base API and counts syncs. */
@customElement("test-color-probe")
class ColorProbe extends ColorElement {
  syncs = 0;
  get currentOwner() {
    return this.owner;
  }
  get effectivelyDisabled() {
    return this.isDisabled;
  }
  protected _sync() {
    this.syncs++;
    this.syncHost();
  }
}

function mount<T extends HTMLElement>(html: string): T {
  document.body.innerHTML = html;
  return document.body.firstElementChild as T;
}

const mountPicker = (attributes = "", children = "") =>
  mount<HeadlessColorPicker>(`<hp-color-picker ${attributes}>${children}</hp-color-picker>`);

const probeIn = (root: ParentNode) => root.querySelector<ColorProbe>("test-color-probe")!;

function record(target: EventTarget) {
  const events: { type: string; target: EventTarget | null; detail: ColorChangeDetail }[] = [];
  for (const type of ["hp-input", "hp-change"]) {
    target.addEventListener(type, (event) =>
      events.push({ type, target: event.target, detail: (event as CustomEvent).detail }),
    );
  }
  return events;
}

/** happy-dom runs no lifecycle callbacks on a direct move between parents; browsers do. */
function moveTo(parent: HTMLElement, element: HTMLElement) {
  element.remove();
  parent.append(element);
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-color-picker", () => {
  describe("value and format", () => {
    it("has defaults", () => {
      const picker = mountPicker();
      expect(picker.value).toBe("#000000");
      expect(picker.format).toBe("hex");
      expect(picker.disabled).toBe(false);
      expect(picker.getAttribute("data-hp-component")).toBe("color-picker");
    });

    it("reads the value attribute before connecting and when it changes later", () => {
      const picker = document.createElement("hp-color-picker") as HeadlessColorPicker;
      picker.setAttribute("value", "#ff0000");
      document.body.append(picker);
      expect(picker.value).toBe("#ff0000");
      expect(picker.style.getPropertyValue("--hp-color-value")).toBe("#ff0000");

      picker.setAttribute("value", "rgb(0 255 0)");
      expect(picker.value).toBe("#00ff00");
      expect(picker.style.getPropertyValue("--hp-color-value")).toBe("#00ff00");
    });

    it("keeps the previous color for an invalid or removed value", () => {
      const picker = mountPicker('value="#ff0000"');
      picker.value = "nope";
      expect(picker.value).toBe("#ff0000");
      picker.removeAttribute("value");
      expect(picker.value).toBe("#ff0000");
    });

    it("serializes in the chosen format and falls back to hex", () => {
      const picker = mountPicker('value="#ff0000"');
      picker.format = "rgb";
      expect(picker.value).toBe("rgb(255 0 0)");
      expect(picker.style.getPropertyValue("--hp-color-value")).toBe("rgb(255 0 0)");

      picker.format = "cmyk" as ColorFormat;
      expect(picker.format).toBe("hex");
      expect(picker.value).toBe("#ff0000");

      picker.setAttribute("format", "hsl");
      expect(picker.value).toBe("hsl(0 100% 50%)");
      picker.removeAttribute("format");
      expect(picker.format).toBe("hex");
    });

    it("exposes the unrounded saturation on itself and its children", () => {
      const picker = mountPicker("", "<test-color-probe></test-color-probe>");
      picker.setChannels({ s: 50.4, b: 60 });
      for (const element of [picker, probeIn(picker)]) {
        expect(element.style.getPropertyValue("--hp-color-saturation")).toBe("50.4");
      }
    });

    it("sets partial channels and returns a copy of them", () => {
      const picker = mountPicker('value="#ff0000"');
      picker.setChannels({ h: 120, a: 0.5 });
      expect(picker.channels).toEqual({ h: 120, s: 100, b: 100, a: 0.5 });
      expect(picker.value).toBe("#00ff0080");

      picker.channels.h = 0;
      expect(picker.channels.h).toBe(120);
    });
  });

  describe("events", () => {
    it("emits nothing for programmatic changes", () => {
      const picker = mountPicker();
      const events = record(picker);
      picker.value = "#ff0000";
      picker.setChannels({ h: 120 });
      picker.format = "rgb";
      picker.commitUserChange();
      expect(events).toEqual([]);
    });

    it("emits one hp-input per real change and one hp-change on commit", () => {
      const picker = mountPicker('value="#ff0000"');
      const events = record(picker);
      const detail = {
        value: "#00ff00",
        format: "hex",
        channels: { h: 120, s: 100, b: 100, a: 1 },
      };

      picker.applyUserChange({ h: 120 });
      picker.applyUserChange({ h: 120 });
      expect(events).toEqual([{ type: "hp-input", target: picker, detail }]);

      picker.commitUserChange();
      picker.commitUserChange();
      expect(events.slice(1)).toEqual([{ type: "hp-change", target: picker, detail }]);
    });

    it("emits no hp-change when the gesture returns to its starting color", () => {
      const picker = mountPicker('value="#ff0000"');
      const events = record(picker);
      picker.applyUserChange({ h: 120 });
      picker.applyUserChange({ h: 0 });
      picker.commitUserChange();
      expect(events.map((event) => event.type)).toEqual(["hp-input", "hp-input"]);
    });

    it("forgets a cancelled gesture but keeps its color", () => {
      const picker = mountPicker('value="#ff0000"');
      const events = record(picker);
      picker.applyUserChange({ h: 120 });
      picker.cancelUserChange();
      picker.commitUserChange();
      expect(events.map((event) => event.type)).toEqual(["hp-input"]);
      expect(picker.value).toBe("#00ff00");
    });

    it("does not let an ineffective change start a gesture", () => {
      const picker = mountPicker('value="#ff0000"');
      const events = record(picker);
      picker.applyUserChange({ h: 0 });
      picker.value = "#0000ff";
      picker.commitUserChange();
      expect(events).toEqual([]);
    });

    it("compares channels, not strings", () => {
      const picker = mountPicker();
      const events = record(picker);
      picker.applyUserChange({ h: 1 });
      picker.commitUserChange();
      expect(events.map((event) => event.type)).toEqual(["hp-input", "hp-change"]);
      expect(events[1].detail).toMatchObject({ value: "#000000", channels: { h: 1 } });
    });
  });

  describe("form value", () => {
    const inputsIn = (root: ParentNode) =>
      root.querySelectorAll<HTMLInputElement>("input[type=hidden]");

    function mountForm(attributes: string) {
      const form = mount<HTMLFormElement>(
        `<form><hp-color-picker ${attributes}></hp-color-picker></form>`,
      );
      return { form, picker: form.querySelector<HeadlessColorPicker>("hp-color-picker")! };
    }

    it("submits the current value under its name", () => {
      const { form, picker } = mountForm('name="brand" value="#ff0000"');
      expect(inputsIn(picker)).toHaveLength(1);
      expect(inputsIn(picker)[0].hasAttribute("data-hp-color-picker-input")).toBe(true);
      expect(new FormData(form).get("brand")).toBe("#ff0000");

      picker.applyUserChange({ h: 120 });
      expect(new FormData(form).get("brand")).toBe("#00ff00");
      picker.format = "rgb";
      expect(new FormData(form).get("brand")).toBe("rgb(0 255 0)");
      picker.name = "accent";
      expect(new FormData(form).get("brand")).toBeNull();
      expect(new FormData(form).get("accent")).toBe("rgb(0 255 0)");
    });

    it("has no input without a name", () => {
      const { picker } = mountForm('name="brand"');
      picker.name = "";
      expect(inputsIn(picker)).toHaveLength(0);
      picker.setAttribute("name", "accent");
      expect(inputsIn(picker)).toHaveLength(1);
      picker.removeAttribute("name");
      expect(picker.name).toBe("");
      expect(inputsIn(picker)).toHaveLength(0);
    });

    it("disables the input with the picker", () => {
      const { picker } = mountForm('name="brand" disabled');
      expect(inputsIn(picker)[0].disabled).toBe(true);
      picker.disabled = false;
      expect(inputsIn(picker)[0].disabled).toBe(false);
    });

    it("does not duplicate the input when reconnected or cloned", async () => {
      const { form, picker } = mountForm('name="brand"');
      picker.remove();
      form.append(picker);
      await nextFrame();
      expect(inputsIn(picker)).toHaveLength(1);

      const clone = picker.cloneNode(true) as HeadlessColorPicker;
      form.append(clone);
      expect(inputsIn(clone)).toHaveLength(1);
    });
  });

  describe("host hooks", () => {
    it("exposes the color as custom properties", () => {
      const picker = mountPicker('value="#00ff0080"');
      expect(picker.style.getPropertyValue("--hp-color-value")).toBe("#00ff0080");
      expect(picker.style.getPropertyValue("--hp-color-opaque")).toBe("#00ff00");
      expect(picker.style.getPropertyValue("--hp-color-hue")).toBe("120");
    });

    it("reflects disabled and exposes data-disabled", async () => {
      const picker = mountPicker();
      picker.disabled = true;
      expect(picker.hasAttribute("data-disabled")).toBe(true);
      await picker.updateComplete;
      expect(picker.hasAttribute("disabled")).toBe(true);

      picker.disabled = false;
      expect(picker.hasAttribute("data-disabled")).toBe(false);
      await picker.updateComplete;
      expect(picker.hasAttribute("disabled")).toBe(false);
    });
  });
});

describe("ColorElement", () => {
  const PROBE = '<test-color-probe value="#0000ff"></test-color-probe>';

  it("works alone with its own state and events", () => {
    const probe = mount<ColorProbe>(PROBE);
    const events = record(probe);
    expect(probe.currentOwner).toBe(probe);
    expect(probe.value).toBe("#0000ff");

    probe.currentOwner.applyUserChange({ h: 120 });
    probe.currentOwner.commitUserChange();
    expect(events.map((event) => event.type)).toEqual(["hp-input", "hp-change"]);
    expect(events[0].target).toBe(probe);
    expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#00ff00");
  });

  it("uses the picker's color and format, and only the picker emits", () => {
    const picker = mountPicker('value="#ff0000" format="rgb"', `<div>${PROBE}</div>`);
    const probe = probeIn(picker);
    const events = record(picker);
    expect(probe.currentOwner).toBe(picker);
    expect(probe.value).toBe("rgb(255 0 0)");

    probe.currentOwner.applyUserChange({ h: 120 });
    expect(events).toHaveLength(1);
    expect(events[0].target).toBe(picker);
    expect(probe.value).toBe("rgb(0 255 0)");
    expect(probe.style.getPropertyValue("--hp-color-hue")).toBe("120");
  });

  it("ignores its own value inside a picker and restores it outside", () => {
    const picker = mountPicker('value="#ff0000"', PROBE);
    const probe = probeIn(picker);
    probe.value = "#00ffff";
    expect(picker.value).toBe("#ff0000");
    expect(probe.value).toBe("#ff0000");

    moveTo(document.body, probe);
    expect(probe.value).toBe("#00ffff");
    expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#00ffff");
  });

  it("follows its new picker and releases the old one", async () => {
    const first = mountPicker('value="#ff0000"', PROBE);
    const probe = probeIn(first);
    const second = document.createElement("hp-color-picker") as HeadlessColorPicker;
    second.value = "#00ff00";
    document.body.append(second);
    moveTo(second, probe);
    await nextFrame();
    expect(probe.value).toBe("#00ff00");

    probe.syncs = 0;
    first.value = "#123456";
    expect(probe.syncs).toBe(0);
    second.value = "#654321";
    expect(probe.syncs).toBe(1);
  });

  it("stops syncing once removed", async () => {
    const picker = mountPicker("", PROBE);
    const probe = probeIn(picker);
    probe.remove();
    probe.syncs = 0;
    picker.value = "#ff0000";
    await nextFrame();
    expect(probe.syncs).toBe(0);
    expect(probe.value).toBe("#0000ff");
  });

  it("combines its own disabled flag with the picker's", () => {
    const picker = mountPicker("disabled", PROBE);
    const probe = probeIn(picker);
    expect(probe.disabled).toBe(false);
    expect(probe.effectivelyDisabled).toBe(true);
    expect(probe.hasAttribute("data-disabled")).toBe(true);

    picker.disabled = false;
    expect(probe.effectivelyDisabled).toBe(false);
    expect(probe.hasAttribute("data-disabled")).toBe(false);

    probe.disabled = true;
    expect(probe.effectivelyDisabled).toBe(true);
    expect(probe.hasAttribute("data-disabled")).toBe(true);
    expect(picker.hasAttribute("data-disabled")).toBe(false);
  });

  it("syncs children when the picker changes format", () => {
    const picker = mountPicker('value="#ff0000"', PROBE);
    picker.format = "rgb";
    expect(probeIn(picker).style.getPropertyValue("--hp-color-value")).toBe("rgb(255 0 0)");
  });

  it("syncs again on the next frame", async () => {
    const probe = mount<ColorProbe>(PROBE);
    probe.removeAttribute("style");
    await nextFrame();
    expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#0000ff");
  });

  it("keeps a nested picker independent from the outer one", () => {
    const outer = mountPicker(
      'value="#ff0000" disabled',
      `<hp-color-picker value="#00ff00">${PROBE}</hp-color-picker>`,
    );
    const inner = outer.querySelector<HeadlessColorPicker>("hp-color-picker")!;
    const outerEvents = vi.fn();
    outer.addEventListener("hp-input", (event) => outerEvents(event.target));
    expect(inner.value).toBe("#00ff00");
    expect(inner.hasAttribute("data-disabled")).toBe(false);

    probeIn(inner).currentOwner.applyUserChange({ h: 240 });
    expect(outerEvents.mock.calls).toEqual([[inner]]);
    expect(outer.value).toBe("#ff0000");
  });
});
