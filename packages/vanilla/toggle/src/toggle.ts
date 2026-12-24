import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-toggle")
export class HeadlessToggle extends HeadlessElement {
  private _pressed = false;
  private _disabled = false;
  private _savedTabindex: string | null = null;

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

  // The tabindex may be managed by a parent (e.g. hp-toolbar) or set by the
  // consumer, so an existing value is never overwritten.
  private _syncTabindex() {
    if (!this.isConnected) return;
    if (this.disabled) {
      const current = this.getAttribute("tabindex");
      if (current === null) return;
      this._savedTabindex = current;
      this.removeAttribute("tabindex");
    } else if (!this.hasAttribute("tabindex")) {
      // A toolbar has a single tab stop, so never add a second one.
      const hasTabStop = this.closest("hp-toolbar")?.querySelector('[tabindex="0"]');
      this.setAttribute("tabindex", hasTabStop ? "-1" : (this._savedTabindex ?? "0"));
      this._savedTabindex = null;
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
