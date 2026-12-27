import { HeadlessElement, customElement, syncTriggerTabindex } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { CheckedState } from "./types.js";

@customElement("hp-checkbox")
export class HeadlessCheckbox extends HeadlessElement {
  // Use manual getter/setter — @property with boolean default causes type issues with "mixed"
  private _checked: CheckedState = false;
  get checked(): CheckedState {
    return this._checked;
  }
  set checked(val: CheckedState) {
    this._checked = val;
    // Reflect to attribute so removeAttribute/setAttribute stays in sync with the property
    const desired = val === "mixed" ? "mixed" : val ? "" : null;
    if (desired === null) {
      if (this.hasAttribute("checked")) this.removeAttribute("checked");
    } else if (this.getAttribute("checked") !== desired) {
      this.setAttribute("checked", desired);
    }
    this._sync();
  }

  private _disabled = false;
  private _required = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    if (!this.isConnected) return;
    this._sync();
    syncTriggerTabindex(this, this._disabled);
  }

  @property({ type: Boolean, reflect: true })
  get required(): boolean {
    return this._required;
  }
  set required(v: boolean) {
    this._required = Boolean(v);
    if (this.isConnected) this._sync();
  }

  // `checked` is not a Lit property. Keep the list from Lit: reading it also sets up
  // the attribute-to-property mapping.
  static get observedAttributes() {
    return [...super.observedAttributes, "checked"];
  }

  attributeChangedCallback(name: string, _old: string | null, next: string | null) {
    super.attributeChangedCallback(name, _old, next);
    if (!this.isConnected || name !== "checked") return;
    if (next === null) this._checked = false;
    else if (next === "mixed") this._checked = "mixed";
    else this._checked = true;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "checkbox");
    if (!this.hasAttribute("role")) this.setAttribute("role", "checkbox");
    // Read initial checked from attribute
    const attr = this.getAttribute("checked");
    if (attr === "mixed") this._checked = "mixed";
    else if (attr !== null) this._checked = true;
    // Only the default: a tabindex of the author or of a container such as hp-toolbar stays.
    if (this.disabled) syncTriggerTabindex(this, true);
    else if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  toggle() {
    if (this.disabled) return;
    this.checked = this._checked === "mixed" ? true : !this._checked;
    this.emit("change", { checked: this._checked });
  }

  private _sync() {
    this.setAttribute("aria-checked", String(this._checked));
    this.setAttribute(
      "data-state",
      this._checked === "mixed" ? "mixed" : this._checked ? "checked" : "unchecked",
    );
    if (this._disabled) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    if (this._required) {
      this.setAttribute("aria-required", "true");
    } else {
      this.removeAttribute("aria-required");
    }
  }

  private _handleClick = (e: MouseEvent) => {
    e.preventDefault();
    this.toggle();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    if (e.key === " ") {
      e.preventDefault();
      this.toggle();
    }
  };
}
