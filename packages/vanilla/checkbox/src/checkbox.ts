import {
  FormAssociatedElement,
  customElement,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { CheckedState } from "./types.js";

@customElement("hp-checkbox")
export class HeadlessCheckbox extends FormAssociatedElement {
  // Use manual getter/setter — @property with boolean default causes type issues with "mixed"
  private _checked: CheckedState = false;
  private _defaultChecked: CheckedState | null = null;
  get checked(): CheckedState {
    return this._checked;
  }
  set checked(val: CheckedState) {
    // React clears a property with null or undefined.
    this._checked = val === "mixed" ? val : Boolean(val);
    // Reflect to attribute so removeAttribute/setAttribute stays in sync with the property
    const desired = val === "mixed" ? "mixed" : val ? "" : null;
    if (desired === null) {
      if (this.hasAttribute("checked")) this.removeAttribute("checked");
    } else if (this.getAttribute("checked") !== desired) {
      this.setAttribute("checked", desired);
    }
    this._sync();
  }

  private _name = "";
  private _value = "";
  private _disabled = false;
  private _wasDisabled = false;
  private _required = false;

  @property({ type: String, reflect: true, useDefault: true })
  get name(): string {
    return this._name;
  }
  set name(v: string) {
    this._name = v ?? "";
    // Now, and not when Lit reflects it: the form reads the attribute.
    if ((this.getAttribute("name") ?? "") !== this._name) this.setAttribute("name", this._name);
  }

  /** What the form gets while the checkbox is checked. Without one, it gets "on". */
  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    if (this.isConnected) this._sync();
  }

  /** The state of the checkbox itself. A disabled fieldset around it does not change it. */
  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // As in name.
    this.toggleAttribute("disabled", this._disabled);
    if (this.isConnected) this._syncDisabled();
  }

  private get _isDisabled(): boolean {
    return this._disabled || this.isInDisabledFieldset;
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
    // The attribute follows the state, so it does not keep the default.
    this._defaultChecked ??= this._checked;
    this._syncDisabled();
    // Only the default: a tabindex of the author or of a container such as hp-toolbar stays.
    if (!this._isDisabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  override formDisabledCallback() {
    if (this.isConnected) this._syncDisabled();
  }

  // As with a native checkbox, neither of these reports a change.
  formResetCallback() {
    this.checked = this._defaultChecked ?? false;
  }

  formStateRestoreCallback(state: string) {
    this.checked = state === "mixed" ? "mixed" : state === "true";
  }

  toggle() {
    if (this._isDisabled) return;
    this.checked = this._checked === "mixed" ? true : !this._checked;
    this.emit("change", { checked: this._checked });
  }

  private _syncDisabled() {
    const isDisabled = this._isDisabled;
    // Only on a change: while it is enabled, the tabindex belongs to the author or a container.
    if (isDisabled !== this._wasDisabled) syncTriggerTabindex(this, isDisabled);
    this._wasDisabled = isDisabled;
    this._sync();
  }

  private _sync() {
    this.setAttribute("aria-checked", String(this._checked));
    this.setAttribute(
      "data-state",
      this._checked === "mixed" ? "mixed" : this._checked ? "checked" : "unchecked",
    );
    if (this._isDisabled) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    if (this._required) {
      this.setAttribute("aria-required", "true");
    } else {
      this.removeAttribute("aria-required");
    }
    const isSent = this._checked === true && !this._isDisabled;
    this.setFormValue(isSent ? this._value || "on" : null, String(this._checked));
  }

  private _handleClick = (e: MouseEvent) => {
    e.preventDefault();
    this.toggle();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this._isDisabled) return;
    if (e.key === " ") {
      e.preventDefault();
      this.toggle();
    }
  };
}
