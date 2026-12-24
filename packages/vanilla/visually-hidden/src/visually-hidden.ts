import { HeadlessElement, customElement } from "@headless-primitives/utils";

/**
 * Hides its content visually while keeping it available to screen readers.
 * The hiding rules are structural CSS from `@headless-primitives/utils/base.css`.
 */
@customElement("hp-visually-hidden")
export class HeadlessVisuallyHidden extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "visually-hidden");
  }
}
