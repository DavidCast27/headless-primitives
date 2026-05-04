import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-toggle")
export class HeadlessToggle extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) pressed = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "toggle");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._handleClick);
    this.addEventListener("keydown", this._handleKeyDown);
    this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._handleClick);
    this.removeEventListener("keydown", this._handleKeyDown);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (["pressed", "disabled"].includes(name) && old !== next && this.isConnected) {
      this._sync();
    }
  }

  toggle() {
    if (this.hasAttribute("disabled")) return;
    const newPressed = !this.hasAttribute("pressed");
    if (newPressed) {
      this.setAttribute("pressed", "");
    } else {
      this.removeAttribute("pressed");
    }
    this._sync();
    this.emit("change", { pressed: newPressed });
  }

  private _sync() {
    const pressed = this.hasAttribute("pressed");
    const disabled = this.hasAttribute("disabled");
    this.setAttribute("aria-pressed", String(pressed));
    this.setAttribute("data-state", pressed ? "on" : "off");
    if (disabled) {
      this.setAttribute("aria-disabled", "true");
      this.removeAttribute("tabindex");
    } else {
      this.removeAttribute("aria-disabled");
      this.setAttribute("tabindex", "0");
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
