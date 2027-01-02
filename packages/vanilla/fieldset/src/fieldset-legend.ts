import {
  FIELDSET_SELECTOR,
  HeadlessElement,
  customElement,
  ensureId,
  setReference,
} from "@headless-primitives/utils";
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

    // ensureId() replaces only an id that was generated for another element, as in a copy.
    const { id } = this;
    const generatedId = `${parent.baseId}-legend`;
    if (id !== generatedId && (!id || ensureId(this) !== id)) this.id = generatedId;

    // A copy still refers to the legend of the original.
    if (parent.getAttribute("aria-labelledby") !== generatedId) {
      setReference(parent, "aria-labelledby", null);
    }
    if (!parent.hasAttribute("aria-labelledby")) {
      parent.setAttribute("aria-labelledby", this.id);
    }
  }
}
