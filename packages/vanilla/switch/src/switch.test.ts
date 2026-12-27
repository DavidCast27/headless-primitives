import { describe, it, expect, beforeEach, vi } from "vitest";
import "./index.js";
import type { HeadlessSwitch } from "./switch.js";

describe("hp-switch", () => {
  let sw: HeadlessSwitch;

  beforeEach(() => {
    document.body.innerHTML = '<hp-switch id="test-switch"></hp-switch>';
    sw = document.getElementById("test-switch") as HeadlessSwitch;
  });

  it("should have correct initial ARIA roles and attributes", () => {
    expect(sw.getAttribute("role")).toBe("switch");
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(sw.getAttribute("tabindex")).toBe("0");
  });

  it("should toggle checked state on click", () => {
    sw.click();
    expect(sw.checked).toBe(true);
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(sw.hasAttribute("checked")).toBe(true);

    sw.click();
    expect(sw.checked).toBe(false);
    expect(sw.getAttribute("aria-checked")).toBe("false");
    expect(sw.hasAttribute("checked")).toBe(false);
  });

  it("should toggle checked state on Space and Enter keys", () => {
    sw.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(sw.checked).toBe(true);

    sw.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(sw.checked).toBe(false);
  });

  it("should emit hp-change event when toggled", () => {
    const handler = vi.fn();
    sw.addEventListener("hp-change", (e: any) => handler(e.detail));

    sw.click();
    expect(handler).toHaveBeenCalledWith({ checked: true });
  });

  it("should respect disabled attribute", () => {
    sw.setAttribute("disabled", "");
    expect(sw.disabled).toBe(true);
    expect(sw.getAttribute("aria-disabled")).toBe("true");
    expect(sw.hasAttribute("tabindex")).toBe(false);

    sw.click();
    expect(sw.checked).toBe(false);

    sw.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(sw.checked).toBe(false);
  });

  it("should update checked state when attribute is set", () => {
    sw.setAttribute("checked", "");
    expect(sw.checked).toBe(true);
    expect(sw.getAttribute("aria-checked")).toBe("true");

    sw.removeAttribute("checked");
    expect(sw.checked).toBe(false);
    expect(sw.getAttribute("aria-checked")).toBe("false");
  });

  it("should not expose aria-disabled when not disabled", () => {
    expect(sw.hasAttribute("aria-disabled")).toBe(false);
  });

  it("should set aria-disabled to 'true' when disabled attribute is added", () => {
    sw.setAttribute("disabled", "");
    expect(sw.getAttribute("aria-disabled")).toBe("true");
  });

  it("should remove aria-disabled when disabled attribute is removed", () => {
    sw.setAttribute("disabled", "");
    expect(sw.getAttribute("aria-disabled")).toBe("true");

    sw.removeAttribute("disabled");
    expect(sw.hasAttribute("aria-disabled")).toBe(false);
    expect(sw.getAttribute("tabindex")).toBe("0");
  });
});

describe("tabindex of the author", () => {
  const mount = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector("hp-switch") as HeadlessSwitch;
  };

  it.each(["-1", "2"])("keeps tabindex=%s from the markup when the state changes", (value) => {
    const element = mount(`<hp-switch tabindex="${value}"></hp-switch>`);
    expect(element.getAttribute("tabindex")).toBe(value);
    element.click();
    element.checked = false;
    element.required = true;
    expect(element.getAttribute("tabindex")).toBe(value);
  });

  it("keeps a tabIndex assigned as a property", () => {
    const element = mount("<hp-switch></hp-switch>");
    element.tabIndex = -1;
    element.checked = true;
    element.toggle();
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("keeps the one set before it connects, and when it is moved", () => {
    const element = document.createElement("hp-switch") as HeadlessSwitch;
    element.setAttribute("tabindex", "-1");
    document.body.replaceChildren(element);
    expect(element.getAttribute("tabindex")).toBe("-1");
    const parent = document.createElement("div");
    document.body.append(parent);
    parent.append(element);
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("leaves the tab sequence while disabled, and gets it back", () => {
    const element = mount('<hp-switch tabindex="2"></hp-switch>');
    element.disabled = true;
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.checked = true;
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("2");
  });

  it("gets it back when it starts disabled in the markup", () => {
    const element = mount('<hp-switch disabled tabindex="-1"></hp-switch>');
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("-1");
  });

  it("gets it back when it was disabled before it connected", () => {
    const element = document.createElement("hp-switch") as HeadlessSwitch;
    element.disabled = true;
    element.setAttribute("tabindex", "2");
    document.body.replaceChildren(element);
    expect(element.hasAttribute("tabindex")).toBe(false);
    element.disabled = false;
    expect(element.getAttribute("tabindex")).toBe("2");
  });
});

describe("state assigned as properties", () => {
  it("updates ARIA before and after connection", () => {
    const element = document.createElement("hp-switch") as HeadlessSwitch;
    element.checked = true;
    document.body.replaceChildren(element);
    expect(element.getAttribute("aria-checked")).toBe("true");
    element.checked = false;
    element.disabled = true;
    element.required = true;
    expect(element.getAttribute("aria-checked")).toBe("false");
    expect(element.getAttribute("aria-disabled")).toBe("true");
    expect(element.getAttribute("aria-required")).toBe("true");
    element.toggle();
    expect(element.checked).toBe(false);
  });

  it("toggles from the state set as a property", () => {
    const element = document.createElement("hp-switch") as HeadlessSwitch;
    document.body.replaceChildren(element);
    element.checked = true;
    element.toggle();
    expect(element.checked).toBe(false);
    expect(element.hasAttribute("checked")).toBe(false);
  });
});
