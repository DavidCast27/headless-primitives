import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-toggle")
export class HeadlessToggle extends HeadlessElement {
  private _pressed = false;
  private _disabled = false;

  @property({ type: Boolean, reflect: true })
  get pressed(): boolean {
    return this._pressed;
  }
  set pressed(v: boolean) {
    this._pressed = Boolean(v);
    this._sync();
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toggle");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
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
    this.pressed = !this.pressed;
    this.emit("change", { pressed: this.pressed });
  }

  private _sync() {
    this.toggleAttribute("pressed", this.pressed);
    this.toggleAttribute("disabled", this.disabled);
    this.setAttribute("aria-pressed", String(this.pressed));
    this.setAttribute("data-state", this.pressed ? "on" : "off");
    if (this.disabled) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    this._syncTabindex();
  }

  // Only supplies the default. A value set by the consumer or by a managing
  // parent is never overwritten, and only "0" is withdrawn while disabled.
  // Inside hp-toolbar the default is "-1" when the toolbar has a tab stop, or
  // has not upgraded yet and will pick one itself.
  private _syncTabindex() {
    if (!this.isConnected) return;
    const tabindex = this.getAttribute("tabindex");
    if (this.disabled) {
      if (tabindex === "0") this.removeAttribute("tabindex");
    } else if (tabindex === null) {
      const toolbar = this.closest("hp-toolbar");
      const deferred =
        toolbar && (!toolbar.matches(":defined") || toolbar.querySelector('[tabindex="0"]'));
      this.setAttribute("tabindex", deferred ? "-1" : "0");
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
      if (!e.repeat) this.toggle();
    }
  };
}
