import { customElement } from "@headless-primitives/utils";
import { expect, it } from "vitest";
import { ColorElement } from "./color-element.js";
import type { HeadlessColorPicker } from "./index.js";

// This file must not import "./index.js" statically: the picker has to be undefined at first.

@customElement("test-late-probe")
class LateProbe extends ColorElement {
  get currentOwner() {
    return this.owner;
  }
  protected _sync() {
    this.syncHost();
  }
}

it("works alone until its picker is defined, then joins it", async () => {
  document.body.innerHTML = `
    <hp-color-picker>
      <test-late-probe value="#0000ff"></test-late-probe>
    </hp-color-picker>`;
  const probe = document.querySelector<LateProbe>("test-late-probe")!;
  expect(customElements.get("hp-color-picker")).toBeUndefined();
  expect(probe.currentOwner).toBe(probe);
  expect(probe.value).toBe("#0000ff");

  await import("./index.js");
  await customElements.whenDefined("hp-color-picker");
  await Promise.resolve();

  const picker = document.querySelector<HeadlessColorPicker>("hp-color-picker")!;
  expect(probe.currentOwner).toBe(picker);
  expect(probe.value).toBe("#000000");
  expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#000000");

  // Not in the markup: on an upgrade, browsers report the attributes that the element already has
  // and happy-dom does not.
  picker.setAttribute("value", "#ff0000");
  expect(probe.value).toBe("#ff0000");
  expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#ff0000");
});
