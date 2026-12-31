import { FIELDSET_SELECTOR, HeadlessElement, customElement } from "@headless-primitives/utils";
import type { HeadlessFieldset } from "./fieldset.js";

@customElement("hp-fieldset-legend")
export class HeadlessFieldsetLegend extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "fieldset-legend");

    const parent = this.closest<HeadlessFieldset>(FIELDSET_SELECTOR);
    if (!parent) return;

    // Its controls stay enabled, and they would inherit the aria-disabled of the fieldset.
    if (!this.hasAttribute("aria-disabled")) this.setAttribute("aria-disabled", "false");

    if (!this.hasAttribute("id")) {
      this.id = `${parent.baseId}-legend`;
    }

    if (!parent.hasAttribute("aria-labelledby")) {
      parent.setAttribute("aria-labelledby", this.id);
    }
  }
}
