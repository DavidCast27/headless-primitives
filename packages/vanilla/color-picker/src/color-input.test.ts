import { afterEach, describe, expect, it } from "vitest";
import "../../fieldset/src/index.js";
import "./index.js";
import type { ColorFormat, HeadlessColorInput, HeadlessColorPicker } from "./index.js";

/** Parsed before connecting: happy-dom would connect each element before adding its children. */
function mount<T extends HTMLElement>(html: string): T {
  const container = document.createElement("div");
  container.innerHTML = html;
  document.body.replaceChildren(container);
  return container.firstElementChild as T;
}

const mountInput = (attributes = "", children = "") =>
  mount<HeadlessColorInput>(`<hp-color-input ${attributes}>${children}</hp-color-input>`);

function mountInPicker(pickerAttributes = "", inputAttributes = "", children = "") {
  const picker = mount<HeadlessColorPicker>(
    `<hp-color-picker ${pickerAttributes}>
      <hp-color-input ${inputAttributes}>${children}</hp-color-input>
    </hp-color-picker>`,
  );
  const element = picker.querySelector<HeadlessColorInput>("hp-color-input")!;
  return { picker, element, input: nativeOf(element) };
}

const nativeOf = (element: HTMLElement) =>
  element.querySelector<HTMLInputElement>("input[data-hp-color-input]")!;
const attributesOf = (element: Element, ...names: string[]) =>
  names.map((name) => element.getAttribute(name));

function record(target: EventTarget) {
  const events: { type: string; target: EventTarget | null; detail: unknown }[] = [];
  for (const type of ["hp-input", "hp-change"]) {
    target.addEventListener(type, (event) =>
      events.push({ type, target: event.target, detail: (event as CustomEvent).detail }),
    );
  }
  return events;
}

const typesOf = (events: { type: string }[]) => events.map(({ type }) => type);

function type(input: HTMLInputElement, text: string) {
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function press(input: HTMLInputElement, key: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  let propagated = false;
  const onKeyDown = () => (propagated = true);
  document.addEventListener("keydown", onKeyDown);
  input.dispatchEvent(event);
  document.removeEventListener("keydown", onKeyDown);
  return { prevented: event.defaultPrevented, propagated };
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("hp-color-input", () => {
  describe("native input", () => {
    it("creates one with the current color", () => {
      const element = mountInput('value="#ff0000"');
      const input = nativeOf(element);
      expect(element.getAttribute("data-hp-component")).toBe("color-input");
      expect(attributesOf(input, "type", "spellcheck", "autocomplete")).toEqual([
        "text",
        "false",
        "off",
      ]);
      expect(input.value).toBe("#ff0000");
    });

    it("adopts the one of the consumer and keeps its attributes", () => {
      const element = mountInput(
        'value="#ff0000"',
        '<div><input type="search" name="brand" placeholder="Hex" autocomplete="on" spellcheck="true"></div>',
      );
      const input = nativeOf(element);
      expect(element.querySelectorAll("input")).toHaveLength(1);
      expect(
        attributesOf(input, "type", "name", "placeholder", "autocomplete", "spellcheck"),
      ).toEqual(["search", "brand", "Hex", "on", "true"]);
      expect(input.value).toBe("#ff0000");
    });

    it.each([
      "hidden",
      "checkbox",
      "radio",
      "range",
      "color",
      "file",
      "button",
      "submit",
      "reset",
      "image",
      "number",
      "date",
      "time",
      "datetime-local",
      "month",
      "week",
      "email",
      "url",
      "tel",
      "password",
    ])("does not adopt an input of type %s", (inputType) => {
      const other = `<input type="${inputType}" id="other">`;
      const beside = mountInput("", `${other}<input id="field">`);
      expect(nativeOf(beside).id).toBe("field");
      expect(beside.querySelectorAll("input")).toHaveLength(2);

      const alone = mountInput("", other);
      expect(nativeOf(alone).type).toBe("text");
      expect(alone.querySelectorAll("input")).toHaveLength(2);
      expect(alone.querySelector("#other")!.hasAttribute("data-hp-color-input")).toBe(false);
    });

    it("adopts one that arrives after connecting", async () => {
      const element = mountInput('value="#ff0000"');
      const own = document.createElement("input");
      element.append(own);
      await nextFrame();
      expect(element.querySelectorAll("input")).toHaveLength(1);
      expect(nativeOf(element)).toBe(own);
      expect(own.value).toBe("#ff0000");
    });

    it("does not duplicate it when reconnected or cloned", () => {
      const element = mountInput('value="#ff0000"');
      const input = nativeOf(element);
      element.remove();
      document.body.append(element);
      expect(element.querySelectorAll("input")).toHaveLength(1);
      expect(nativeOf(element)).toBe(input);

      const clone = element.cloneNode(true) as HeadlessColorInput;
      document.body.append(clone);
      expect(clone.querySelectorAll("input")).toHaveLength(1);
      const events = record(clone);
      type(nativeOf(clone), "#00ff00");
      press(nativeOf(clone), "Enter");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });

    it("discards a pending edit when removed", () => {
      const { picker, element, input } = mountInPicker('value="#ff0000"');
      type(input, "nope");
      press(input, "Enter");
      element.remove();
      picker.append(element);
      expect(input.value).toBe("#ff0000");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
    });
  });

  describe("label", () => {
    it("defaults to Color and follows the label property", () => {
      const element = mountInput();
      expect(element.label).toBe("Color");
      expect(nativeOf(element).getAttribute("aria-label")).toBe("Color");
      element.label = "Background";
      expect(nativeOf(element).getAttribute("aria-label")).toBe("Background");
      element.setAttribute("label", "Text");
      expect(nativeOf(element).getAttribute("aria-label")).toBe("Text");
      element.removeAttribute("label");
      expect(nativeOf(element).getAttribute("aria-label")).toBe("Color");
    });

    it.each([
      ["a wrapping label", "<label>Hex <input></label>", null],
      ["a label by id", '<label for="hex">Hex</label><input id="hex">', null],
      ["aria-labelledby", '<input aria-labelledby="name">', null],
      ["aria-label", '<input aria-label="Hex">', "Hex"],
    ])("does not name an input that has %s", (_name, children, expected) => {
      const element = mountInput('label="Background"', children);
      expect(nativeOf(element).getAttribute("aria-label")).toBe(expected);
    });

    it("gives way to a label that arrives after connecting", async () => {
      const element = mountInput("", '<input id="hex">');
      expect(nativeOf(element).getAttribute("aria-label")).toBe("Color");
      document.body.insertAdjacentHTML("beforeend", '<label for="hex">Hex</label>');
      await nextFrame();
      expect(nativeOf(element).hasAttribute("aria-label")).toBe(false);
    });
  });

  describe("format", () => {
    it("falls back to the format of the picker, then to hex", () => {
      const { picker, element, input } = mountInPicker('value="#ff0000" format="rgb"');
      expect(element.format).toBe(null);
      expect(input.value).toBe("rgb(255 0 0)");
      element.format = "hsl";
      expect(input.value).toBe("hsl(0 100% 50%)");
      element.format = null;
      expect(input.value).toBe("rgb(255 0 0)");
      element.format = "cmyk" as ColorFormat;
      expect(element.format).toBe(null);
      expect(input.value).toBe("rgb(255 0 0)");
      picker.format = "hex";
      expect(input.value).toBe("#ff0000");

      expect(nativeOf(mountInput('value="rgb(255 0 0)"')).value).toBe("#ff0000");
    });

    it("does not change the format of the picker", () => {
      const { picker, element, input } = mountInPicker('value="#ff0000"', 'format="hsl"');
      const events = record(picker);
      expect(input.value).toBe("hsl(0 100% 50%)");
      type(input, "#00ff00");
      press(input, "Enter");
      expect(input.value).toBe("hsl(120 100% 50%)");
      expect(events[1].detail).toMatchObject({ value: "#00ff00", format: "hex" });
      expect(element.value).toBe("#00ff00");
    });

    it("applies to its own events when it stands alone", () => {
      const element = mountInput('format="rgb"');
      const events = record(element);
      type(nativeOf(element), "#ff0000");
      press(nativeOf(element), "Enter");
      expect(events[1]).toMatchObject({
        type: "hp-change",
        target: element,
        detail: { value: "rgb(255 0 0)", format: "rgb" },
      });
    });
  });

  describe("committing", () => {
    it("applies and rewrites the text on Enter, and does not repeat it on blur", () => {
      const { picker, input } = mountInPicker();
      const events = record(picker);
      type(input, "rgb(255 0 0)");
      expect(events).toEqual([]);
      press(input, "Enter");
      expect(input.value).toBe("#ff0000");
      expect(picker.value).toBe("#ff0000");
      input.blur();
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
      expect(events.every(({ target }) => target === picker)).toBe(true);
    });

    it("applies the text on blur", () => {
      const { picker, input } = mountInPicker();
      const events = record(picker);
      type(input, "#f00");
      input.blur();
      expect(input.value).toBe("#ff0000");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });

    it.each(["#ff0000", "rgb(255 0 0)"])("only rewrites %s when it is the same color", (text) => {
      const { picker, input } = mountInPicker();
      picker.setChannels({ h: 0.05, s: 100, b: 99.95 });
      const events = record(picker);
      type(input, text);
      press(input, "Enter");
      input.blur();
      expect(input.value).toBe("#ff0000");
      expect(events).toEqual([]);
      expect(picker.channels).toMatchObject({ h: 0.05, b: 99.95 });
    });

    it.each([
      ["#3b82f6", "hsl", "hsl(217 91% 60%)", "hsl(217, 91%, 60%)"],
      ["#3b82f6", "hsl", "hsl(217 91% 60%)", "hsl(217 91% 60%) "],
      ["#ff00004b", "rgb", "rgb(255 0 0 / 0.29)", "rgba(255, 0, 0, 0.29)"],
    ])("keeps %s when its rounded %s text %s is typed as '%s'", (value, format, shown, text) => {
      const { picker, input } = mountInPicker(`value="${value}"`, `format="${format}"`);
      const { channels } = picker;
      const events = record(picker);
      expect(input.value).toBe(shown);
      type(input, text);
      press(input, "Enter");
      expect(input.value).toBe(shown);
      expect(events).toEqual([]);
      expect(picker.channels).toEqual(channels);
    });

    it("applies a typed hex that its own format shows like the current color", () => {
      const { picker, input } = mountInPicker('value="#3b82f6"', 'format="hsl"');
      const events = record(picker);
      type(input, "#3c83f6");
      press(input, "Enter");
      expect(picker.value).toBe("#3c83f6");
      expect(typesOf(events)).toEqual(["hp-input", "hp-change"]);
    });

    it("applies a change that hex cannot represent but its own format can", () => {
      const { picker, input } = mountInPicker('value="hsl(20 50% 1%)"', 'format="hsl"');
      expect([input.value, picker.value]).toEqual(["hsl(20 50% 1%)", "#040201"]);
      type(input, "hsl(21 50% 1%)");
      press(input, "Enter");
      expect([input.value, picker.value]).toEqual(["hsl(21 50% 1%)", "#040201"]);
    });

    it("keeps the hue for grays, and hue and saturation for black", () => {
      const { picker, input } = mountInPicker();
      picker.setChannels({ h: 217, s: 76, b: 96 });
      type(input, "#000");
      press(input, "Enter");
      expect(picker.channels).toMatchObject({ h: 217, s: 76, b: 0 });
      type(input, "#808080");
      press(input, "Enter");
      expect(picker.channels).toMatchObject({ h: 217, s: 0 });
    });

    it("leaves the native events alone", () => {
      const { picker, input } = mountInPicker();
      const natives: (EventTarget | null)[] = [];
      picker.addEventListener("input", (event) => natives.push(event.target));
      type(input, "#f00");
      expect(natives).toEqual([input]);
    });

    it("prevents form submission only with a pending edit", () => {
      const { input } = mountInPicker();
      expect(press(input, "Enter").prevented).toBe(false);
      type(input, "#f00");
      expect(press(input, "Enter").prevented).toBe(true);
      expect(press(input, "Enter").prevented).toBe(false);
      type(input, "nope");
      expect(press(input, "Enter").prevented).toBe(true);
    });

    it("does not submit the form while the Enter that committed is held", () => {
      const { input } = mountInPicker();
      type(input, "#f00");
      press(input, "Enter");
      expect(press(input, "Enter", { repeat: true }).prevented).toBe(true);
      expect(press(input, "Enter", { repeat: true }).prevented).toBe(true);
      expect(press(input, "Enter").prevented).toBe(false);
      expect(press(input, "Enter", { repeat: true }).prevented).toBe(false);
    });

    // Safari sends the last key of a composition after its end, with the code 229.
    it.each([{ isComposing: true }, { keyCode: 229 }])(
      "ignores the Enter and Escape keys of an input method, with %o",
      (init) => {
        const { picker, input } = mountInPicker();
        const events = record(picker);
        type(input, "#f00");
        for (const key of ["Enter", "Escape"]) {
          expect(press(input, key, init)).toEqual({ prevented: false, propagated: true });
        }
        expect(input.value).toBe("#f00");
        expect(events).toEqual([]);
      },
    );
  });

  describe("invalid text", () => {
    it("is kept and marked on Enter until the user types", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      const events = record(picker);
      type(input, "nope");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      press(input, "Enter");
      expect(attributesOf(input, "aria-invalid")).toEqual(["true"]);
      expect(input.value).toBe("nope");
      type(input, "nop");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      expect(events).toEqual([]);
    });

    it("is replaced by the color on blur", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      const events = record(picker);
      type(input, "nope");
      press(input, "Enter");
      input.blur();
      expect(input.value).toBe("#ff0000");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      expect(events).toEqual([]);
    });

    it.each(["true", "false"])("restores the aria-invalid=%s of the consumer", (value) => {
      const { input } = mountInPicker("", "", `<input aria-invalid="${value}">`);
      type(input, "nope");
      press(input, "Enter");
      press(input, "Enter");
      expect(input.getAttribute("aria-invalid")).toBe("true");
      type(input, "nop");
      expect(input.getAttribute("aria-invalid")).toBe(value);
    });

    it("is cleared in a clone", () => {
      const { element, input } = mountInPicker('value="#ff0000"');
      type(input, "nope");
      press(input, "Enter");
      const clone = element.cloneNode(true) as HeadlessColorInput;
      document.body.append(clone);
      expect(nativeOf(clone).value).toBe("#000000");
      expect(nativeOf(clone).hasAttribute("aria-invalid")).toBe(false);
    });

    it("leaves an aria-invalid of the consumer alone", () => {
      const { picker, input } = mountInPicker("", "", '<input aria-invalid="true">');
      picker.value = "#ff0000";
      type(input, "#0f0");
      press(input, "Enter");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });
  });

  describe("pending edit", () => {
    it("survives a color change from outside, which Escape reveals", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      type(input, "#00");
      picker.value = "#0000ff";
      expect(input.value).toBe("#00");
      expect(press(input, "Escape")).toEqual({ prevented: true, propagated: false });
      expect(input.value).toBe("#0000ff");
      picker.value = "#00ff00";
      expect(input.value).toBe("#00ff00");
    });

    it("shows the current color on blur when the old text was typed back", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      type(input, "#ff");
      picker.value = "#0000ff";
      type(input, "#ff0000");
      input.blur();
      expect(input.value).toBe("#0000ff");
    });

    it("is discarded by Escape, which otherwise propagates", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      const events = record(picker);
      expect(press(input, "Escape")).toEqual({ prevented: false, propagated: true });
      type(input, "nope");
      press(input, "Enter");
      expect(press(input, "Escape").propagated).toBe(false);
      expect(input.value).toBe("#ff0000");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      expect(press(input, "Escape").propagated).toBe(true);
      expect(events).toEqual([]);
    });
  });

  // As in a browser without ElementInternals, where a reset does not reach the picker.
  describe("form reset", () => {
    function mountInForm() {
      const form = mount<HTMLFormElement>(
        `<form><hp-color-picker value="#112233"><hp-color-input></hp-color-input></hp-color-picker></form>`,
      );
      const picker = form.querySelector<HeadlessColorPicker>("hp-color-picker")!;
      return { form, picker, input: nativeOf(form) };
    }

    it("keeps the shown color and follows later ones", () => {
      const { form, picker, input } = mountInForm();
      picker.value = "#ff0000";
      expect(input.defaultValue).toBe("#ff0000");
      const events = record(picker);
      form.reset();
      expect([input.value, picker.value]).toEqual(["#ff0000", "#ff0000"]);
      picker.value = "#00ff00";
      expect(input.value).toBe("#00ff00");
      expect(events).toEqual([]);
    });

    it("drops a pending edit and its invalid mark", () => {
      const { form, picker, input } = mountInForm();
      type(input, "nope");
      press(input, "Enter");
      picker.value = "#0000ff";
      form.reset();
      expect(input.value).toBe("#0000ff");
      expect(input.hasAttribute("aria-invalid")).toBe(false);
      picker.value = "#00ff00";
      expect(input.value).toBe("#00ff00");
    });

    it("keeps a pending edit when the reset is canceled or of another form", () => {
      const { form, input } = mountInForm();
      const other = document.createElement("form");
      document.body.append(other);
      type(input, "#00");
      other.dispatchEvent(new Event("reset", { bubbles: true, cancelable: true }));
      expect(input.value).toBe("#00");
      form.addEventListener("reset", (event) => event.preventDefault());
      form.dispatchEvent(new Event("reset", { bubbles: true, cancelable: true }));
      expect(input.value).toBe("#00");
    });
  });

  describe("disabled", () => {
    it("disables the native input by itself or by the picker", () => {
      const { picker, element, input } = mountInPicker();
      element.disabled = true;
      expect(input.disabled).toBe(true);
      element.disabled = false;
      expect(input.disabled).toBe(false);
      picker.disabled = true;
      expect(input.disabled).toBe(true);
      expect(element.hasAttribute("data-disabled")).toBe(true);
      picker.disabled = false;
      expect(input.disabled).toBe(false);
    });

    it("keeps an adopted input that was already disabled that way", () => {
      const { element, input } = mountInPicker("", "disabled", "<input disabled>");
      element.disabled = false;
      expect(input.disabled).toBe(true);
    });

    it("can enable the input of a clone made while disabled", () => {
      const clone = mountInput("disabled").cloneNode(true) as HeadlessColorInput;
      document.body.append(clone);
      expect(nativeOf(clone).disabled).toBe(true);
      clone.disabled = false;
      expect(nativeOf(clone).disabled).toBe(false);
    });

    // hp-fieldset also writes disabled on the input, and removes what it wrote.
    it("stays disabled by its picker when an hp-fieldset is enabled", async () => {
      const settle = () => new Promise((resolve) => setTimeout(resolve));
      const { picker, input } = mountInPicker("", "", "<input>");
      const fieldset = document.createElement("hp-fieldset") as HTMLElement & { disabled: boolean };
      picker.replaceWith(fieldset);
      fieldset.append(picker);
      fieldset.disabled = true;
      picker.disabled = true;
      await settle();
      fieldset.disabled = false;
      expect(input.disabled).toBe(true);

      fieldset.disabled = true;
      picker.disabled = false;
      await settle();
      expect(input.disabled).toBe(true);
      fieldset.disabled = false;
      expect(input.disabled).toBe(false);
    });

    it("discards the pending edit", () => {
      const { picker, input } = mountInPicker('value="#ff0000"');
      const events = record(picker);
      type(input, "#00ff00");
      picker.disabled = true;
      expect(input.value).toBe("#ff0000");
      input.blur();
      expect(events).toEqual([]);
    });
  });
});
