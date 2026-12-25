import { customElement } from "@headless-primitives/utils";
import { expect, it } from "vitest";
import { ColorElement } from "./color-element.js";

// This file must not import "./index.js" statically: the picker has to be undefined at first.

@customElement("test-late-probe")
class LateProbe extends ColorElement {
  get currentOwner() {
    return this.owner;
  }
  // happy-dom upgrades by replacing the element and leaves its children pointing at the old one,
  // so closest() cannot reach the upgraded picker as it does in browsers.
  protected override findPicker() {
    return document.querySelector("hp-color-picker");
  }
  protected _sync() {
    this.syncHost();
  }
}

it("works alone until its picker is defined, then joins it", async () => {
  document.body.innerHTML = `
    <hp-color-picker value="#ff0000">
      <test-late-probe value="#0000ff"></test-late-probe>
    </hp-color-picker>`;
  const probe = document.querySelector<LateProbe>("test-late-probe")!;
  expect(customElements.get("hp-color-picker")).toBeUndefined();
  expect(probe.currentOwner).toBe(probe);
  expect(probe.value).toBe("#0000ff");

  await import("./index.js");
  await customElements.whenDefined("hp-color-picker");
  await Promise.resolve();

  expect(probe.currentOwner).toBe(document.querySelector("hp-color-picker"));
  expect(probe.value).toBe("#ff0000");
  expect(probe.style.getPropertyValue("--hp-color-value")).toBe("#ff0000");
});
