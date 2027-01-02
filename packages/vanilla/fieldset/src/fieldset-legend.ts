import {
  FIELDSET_SELECTOR,
  HeadlessElement,
  customElement,
  reportPart,
} from "@headless-primitives/utils";

@customElement("hp-fieldset-legend")
export class HeadlessFieldsetLegend extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "fieldset-legend");

    // Its controls stay enabled, and they would inherit the aria-disabled of the fieldset.
    if (this.closest(FIELDSET_SELECTOR) && !this.hasAttribute("aria-disabled")) {
      this.setAttribute("aria-disabled", "false");
    }
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}
