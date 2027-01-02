import {
  HeadlessElement,
  customElement,
  isDisabledByFieldset,
  isFromInnerControl,
  syncTriggerTabindex,
  watchFieldsets,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-button")
export class HeadlessButton extends HeadlessElement {
  /** The state of the button itself. A disabled fieldset around it does not change it. */
  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(val: boolean) {
    const old = this._disabled;
    this._disabled = val;
    this.requestUpdate("disabled", old);
    if (this.isConnected) this._sync();
  }

  private _disabled = false;
  private _wasDisabled = false;

  private get _isDisabled(): boolean {
    return Boolean(this._disabled) || isDisabledByFieldset(this);
  }

  constructor() {
    super();
    // Here, and in the capture phase, to run before the listeners that the page adds.
    this.addEventListener("click", this._blockClick, true);
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "button");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    this.addEventListener("click", this._onClick);
    this.addEventListener("keydown", this._onKeyDown);
    watchFieldsets(this, this._onFieldsetChange, this.signal);
    this._setUp();
    requestAnimationFrame(() => this._setUp());
  }

  // Handle direct setAttribute calls (HTML attribute → property reflection)
  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled" && old !== next && this.isConnected) this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onClick);
    this.removeEventListener("keydown", this._onKeyDown);
  }

  private _setUp() {
    this._sync();
    if (!this._wasDisabled) this.setAttribute("tabindex", "0");
  }

  private _sync() {
    const isDisabled = this._isDisabled;
    // Only on a change: while it is enabled, the tabindex belongs to the author or a container.
    if (isDisabled !== this._wasDisabled) syncTriggerTabindex(this, isDisabled);
    this._wasDisabled = isDisabled;
    if (isDisabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");
  }

  private _onFieldsetChange = () => {
    if (this._isDisabled !== this._wasDisabled) this._sync();
  };

  // A control inside the button hears its own clicks, and `_onClick` stops them after that.
  private _blockClick = (e: MouseEvent) => {
    if (!this._isDisabled || isFromInnerControl(e, this)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  private _onClick = (e: MouseEvent) => {
    if (!this._isDisabled) return this._togglePressed();
    e.preventDefault();
    e.stopPropagation();
  };

  private _onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.click();
    }
  };

  private _togglePressed() {
    if (!this.hasAttribute("aria-pressed")) return;
    const next = this.getAttribute("aria-pressed") !== "true";
    this.setAttribute("aria-pressed", String(next));
    this.setAttribute("data-state", next ? "on" : "off");
    this.emit("change", { pressed: next });
  }
}
