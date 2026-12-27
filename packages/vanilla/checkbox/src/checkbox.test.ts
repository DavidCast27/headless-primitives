import { expect, test, beforeEach, describe, it } from "vitest";
import "./index.js";
import type { HeadlessCheckbox } from "./checkbox.js";

describe("hp-checkbox", () => {
  let checkbox: HeadlessCheckbox;

  beforeEach(() => {
    document.body.innerHTML = "<hp-checkbox></hp-checkbox>";
    checkbox = document.querySelector("hp-checkbox") as HeadlessCheckbox;
  });

  test("should initialize with default ARIA attributes", () => {
    expect(checkbox.getAttribute("role")).toBe("checkbox");
    expect(checkbox.getAttribute("aria-checked")).toBe("false");
    expect(checkbox.getAttribute("tabindex")).toBe("0");
  });

  test("should toggle state on click", () => {
    checkbox.click();
    expect(checkbox.checked).toBe(true);
    expect(checkbox.getAttribute("aria-checked")).toBe("true");

    checkbox.click();
    expect(checkbox.checked).toBe(false);
    expect(checkbox.getAttribute("aria-checked")).toBe("false");
  });

  test("should toggle state on Space key", () => {
    const event = new KeyboardEvent("keydown", { key: " " });
    checkbox.dispatchEvent(event);
    expect(checkbox.checked).toBe(true);
  });

  test("should not toggle when disabled", () => {
    checkbox.disabled = true;
    checkbox.click();
    expect(checkbox.checked).toBe(false);
  });

  test("should handle mixed state", async () => {
    checkbox.checked = "mixed";
    await (checkbox as any).updateComplete;
    expect(checkbox.getAttribute("aria-checked")).toBe("mixed");

    checkbox.click();
    expect(checkbox.checked).toBe(true);
    expect(checkbox.getAttribute("aria-checked")).toBe("true");
  });

  test("should emit hp-change event", () => {
    let changedValue: any = null;
    checkbox.addEventListener("hp-change", (e: any) => {
      changedValue = e.detail.checked;
    });

    checkbox.click();
    expect(changedValue).toBe(true);
  });

  test("setAttribute('checked','mixed') updates aria-checked", () => {
    checkbox.setAttribute("checked", "mixed");
    expect(checkbox.getAttribute("aria-checked")).toBe("mixed");
    expect(checkbox.checked).toBe("mixed");
  });

  test("removeAttribute('checked') resets to false", () => {
    checkbox.checked = true;
    checkbox.removeAttribute("checked");
    expect(checkbox.checked).toBe(false);
    expect(checkbox.getAttribute("aria-checked")).toBe("false");
  });

  test("setAttribute('disabled','') updates aria-disabled", () => {
    checkbox.setAttribute("disabled", "");
    expect(checkbox.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("tabindex of the author", () => {
  const mount = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector("hp-checkbox") as HeadlessCheckbox;
  };

  it.each(["-1", "2"])("keeps tabindex=%s from the markup when the state changes", (value) => {
    const element = mount(`<hp-checkbox tabindex="${value}"></hp-checkbox>`);
    expect(element.getAttribute("tabindex")).toBe(value);
    element.click();
    element.checked = "mixed";
    element.required = true;
    expect(element.getAttribute("tabindex")).toBe(value);
  });

  it("keeps a tabIndex assigned as a property", () => {
    const element = mount("<hp-checkbox></hp-checkbox>");
    element.tabIndex = -1;
    element.checked = true;
    element.toggle();
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("keeps the one set before it connects, and when it is moved", () => {
    const element = document.createElement("hp-checkbox") as HeadlessCheckbox;
    element.setAttribute("tabindex", "-1");
    document.body.replaceChildren(element);
    expect(element.getAttribute("tabindex")).toBe("-1");
    const parent = document.createElement("div");
    document.body.append(parent);
    parent.append(element);
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("leaves the tab sequence while disabled, and gets it back", () => {
    const element = mount('<hp-checkbox tabindex="2"></hp-checkbox>');
    element.disabled = true;
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.checked = true;
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("2");
  });

  it("gets it back when it starts disabled in the markup", () => {
    const element = mount('<hp-checkbox disabled tabindex="-1"></hp-checkbox>');
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("gets it back when it was disabled before it connected", () => {
    const element = document.createElement("hp-checkbox") as HeadlessCheckbox;
    element.disabled = true;
    element.setAttribute("tabindex", "2");
    document.body.replaceChildren(element);
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("2");
  });
});

describe("disabled and required", () => {
  it("updates ARIA when set as properties", () => {
    const element = document.createElement("hp-checkbox") as HeadlessCheckbox;
    document.body.replaceChildren(element);
    element.disabled = true;
    element.required = true;
    expect(element.getAttribute("aria-disabled")).toBe("true");
    expect(element.getAttribute("aria-required")).toBe("true");
    element.disabled = false;
    expect(element.hasAttribute("aria-disabled")).toBe(false);
    expect(element.getAttribute("tabindex")).toBe("0");
  });

  it("maps the disabled attribute to the property, so a click does nothing", () => {
    document.body.innerHTML = "<hp-checkbox disabled></hp-checkbox>";
    const element = document.querySelector("hp-checkbox") as HeadlessCheckbox;
    element.click();
    expect(element.disabled).toBe(true);
    expect(element.checked).toBe(false);
  });
});
