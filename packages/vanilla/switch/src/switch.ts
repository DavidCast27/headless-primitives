import { HeadlessElement, customElement, syncTriggerTabindex } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-switch")
export class HeadlessSwitch extends HeadlessElement {
  private _checked = false;
  private _disabled = false;
  private _required = false;

  @property({ type: Boolean, reflect: true })
  get checked(): boolean {
    return this._checked;
  }
  set checked(v: boolean) {
    this._checked = Boolean(v);
    if (this.isConnected) this._sync();
  }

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

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "switch");
    if (!this.hasAttribute("role")) this.setAttribute("role", "switch");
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
    if (this._disabled) return;
    const newChecked = !this._checked;
    this.checked = newChecked;
    // Listeners of hp-change can read the attribute: do not wait for Lit to reflect it.
    this.toggleAttribute("checked", newChecked);
    this.emit("change", { checked: newChecked });
  }

  private _sync() {
    this.setAttribute("aria-checked", String(this._checked));
    this.setAttribute("data-state", this._checked ? "checked" : "unchecked");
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
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      this.toggle();
    }
  };
}
