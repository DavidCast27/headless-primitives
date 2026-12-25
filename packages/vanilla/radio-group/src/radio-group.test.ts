import { expect, test, beforeEach, describe, it } from "vitest";
import "./index.js";
import type { HeadlessRadioGroup, HeadlessRadio } from "./radio-group.js";

describe("hp-radio-group", () => {
  let group: HeadlessRadioGroup;

  beforeEach(async () => {
    document.body.innerHTML = `
      <hp-radio-group value="r1">
        <hp-radio value="r1" id="r1"></hp-radio>
        <hp-radio value="r2" id="r2"></hp-radio>
        <hp-radio value="r3" id="r3"></hp-radio>
      </hp-radio-group>
    `;
    group = document.querySelector("hp-radio-group") as HeadlessRadioGroup;
    // Wait for double requestAnimationFrame sync
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });

  test("should initialize with correct role", () => {
    expect(group.getAttribute("role")).toBe("radiogroup");
  });

  test("should sync initial value with radios", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r2 = document.getElementById("r2") as HeadlessRadio;
    expect(r1.checked).toBe(true);
    expect(r2.checked).toBe(false);
  });

  test("should change value on radio click", () => {
    const r2 = document.getElementById("r2") as HeadlessRadio;
    r2.click();
    expect(group.value).toBe("r2");
    expect(r2.checked).toBe(true);
  });

  test("should handle keyboard navigation (ArrowDown)", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r2 = document.getElementById("r2") as HeadlessRadio;

    r1.focus();
    const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true });
    r1.dispatchEvent(event);

    expect(group.value).toBe("r2");
    expect(r2.checked).toBe(true);
    expect(document.activeElement).toBe(r2);
  });

  test("should wrap keyboard navigation (End to Home)", () => {
    const r1 = document.getElementById("r1") as HeadlessRadio;
    const r3 = document.getElementById("r3") as HeadlessRadio;

    r3.focus();
    const event = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true });
    r3.dispatchEvent(event);

    expect(group.value).toBe("r1");
    expect(r1.checked).toBe(true);
    expect(document.activeElement).toBe(r1);
  });
});

describe("state assigned as properties", () => {
  function mount() {
    const radios = ["a", "b", "c"].map((value) =>
      Object.assign(document.createElement("hp-radio") as any, { value, disabled: value === "c" }),
    );
    const group = document.createElement("hp-radio-group") as any;
    group.append(...radios);
    group.value = "a";
    document.body.replaceChildren(group);
    return { group, radios };
  }
  const attributes = (elements: HTMLElement[], name: string) =>
    elements.map((el) => el.getAttribute(name));

  it("checks the radio when value changes", () => {
    const { group, radios } = mount();
    expect(attributes(radios, "aria-checked")).toEqual(["true", "false", "false"]);
    group.value = "b";
    expect(attributes(radios, "aria-checked")).toEqual(["false", "true", "false"]);
    expect(attributes(radios, "tabindex")).toEqual(["-1", "0", null]);
  });

  it("disables the radios and enables again only those it disabled", () => {
    const { group, radios } = mount();
    group.disabled = true;
    expect(attributes(radios, "aria-disabled")).toEqual(["true", "true", "true"]);
    group.disabled = false;
    expect(attributes(radios, "aria-disabled")).toEqual([null, null, "true"]);
    expect(attributes(radios, "tabindex")).toEqual(["0", "-1", null]);
  });

  it("updates ARIA when orientation and required change", () => {
    const { group } = mount();
    group.orientation = "horizontal";
    group.required = true;
    expect(group.getAttribute("aria-orientation")).toBe("horizontal");
    expect(group.getAttribute("aria-required")).toBe("true");
  });
});
