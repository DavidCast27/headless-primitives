import {
  FormAssociatedElement,
  customElement,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-switch")
export class HeadlessSwitch extends FormAssociatedElement {
  private _checked = false;
  private _defaultChecked: boolean | null = null;
  private _name = "";
  private _value = "";
  private _disabled = false;
  private _wasDisabled = false;
  private _required = false;

  // Unlike in HTML, "false" is false: Vue writes it when the element is not defined yet.
  @property({
    type: Boolean,
    reflect: true,
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  get checked(): boolean {
    return this._checked;
  }
  set checked(v: boolean) {
    this._checked = Boolean(v);
    // Now, and not when Lit reflects it: this also removes "false", and listeners of
    // hp-change can read the attribute.
    this.toggleAttribute("checked", this._checked);
    if (this.isConnected) this._sync();
  }

  @property({ type: String, reflect: true, useDefault: true })
  get name(): string {
    return this._name;
  }
  set name(v: string) {
    this._name = v ?? "";
    // Now, and not when Lit reflects it: the form reads the attribute.
    if ((this.getAttribute("name") ?? "") !== this._name) this.setAttribute("name", this._name);
  }

  /** What the form gets while the switch is checked. Without one, it gets "on". */
  @property({ type: String, reflect: true, useDefault: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v ?? "";
    if (this.isConnected) this._sync();
  }

  /** The state of the switch itself. A disabled fieldset around it does not change it. */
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

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "switch");
    if (!this.hasAttribute("role")) this.setAttribute("role", "switch");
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
    this.checked = state === "true";
  }

  toggle() {
    if (this._isDisabled) return;
    const newChecked = !this._checked;
    this.checked = newChecked;
    this.emit("change", { checked: newChecked });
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
    this.setAttribute("data-state", this._checked ? "checked" : "unchecked");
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
    const isSent = this._checked && !this._isDisabled;
    this.setFormValue(isSent ? this._value || "on" : null, String(this._checked));
  }

  private _handleClick = (e: MouseEvent) => {
    e.preventDefault();
    this.toggle();
  };

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this._isDisabled) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      this.toggle();
    }
  };
}
