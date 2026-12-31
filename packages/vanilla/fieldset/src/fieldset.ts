import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { syncControls } from "./disabled-controls.js";

@customElement("hp-fieldset")
export class HeadlessFieldset extends HeadlessElement {
  private _disabled = false;
  private _previousDisabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    // React clears a property with null or undefined.
    this._disabled = Boolean(v);
    this._sync();
  }

  get baseId(): string {
    return `${this.hpId}-fieldset`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "fieldset");
    if (!this.hasAttribute("role")) this.setAttribute("role", "group");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
  }

  private _sync() {
    if (this._disabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
    this.setAttribute("data-state", this._disabled ? "disabled" : "enabled");
    syncControls(this, this._disabled);

    // Emit events only on transition
    if (!this._previousDisabled && this._disabled) {
      this.emit("disable");
    } else if (this._previousDisabled && !this._disabled) {
      this.emit("enable");
    }

    this._previousDisabled = this._disabled;
  }
}
