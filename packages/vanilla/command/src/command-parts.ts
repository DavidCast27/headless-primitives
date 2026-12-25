import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { collapseWhitespace } from "./filter.js";

// The root writes roles, ARIA and state, because they depend on the query and the active item.

@customElement("hp-command-input")
export class HeadlessCommandInput extends HeadlessElement {
  private _created: HTMLInputElement | null = null;

  /** The consumer's `<input>`, or one created when there is none. */
  get nativeInput(): HTMLInputElement | null {
    const own = Array.from(this.querySelectorAll("input")).find((el) => el !== this._created);
    if (own) {
      // The consumer's input can arrive after ours was created.
      this._created?.remove();
      this._created = null;
      return own;
    }
    if (!this._created) {
      this._created = document.createElement("input");
      this._created.type = "text";
    }
    if (!this.contains(this._created)) this.append(this._created);
    return this._created;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "command-input");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    // Reading it creates the input when it is missing.
    void this.nativeInput;
  }
}

@customElement("hp-command-list")
export class HeadlessCommandList extends HeadlessElement {
  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "command-list");
  }
}

@customElement("hp-command-item")
export class HeadlessCommandItem extends HeadlessElement {
  private _value: string | null = null;
  private _disabled = false;

  // Reflected by hand: Lit would write the text fallback into the attribute.
  @property({ type: String })
  get value(): string {
    return this._value ?? collapseWhitespace(this.textContent ?? "");
  }
  set value(value: string) {
    this._value = (value as string | null | undefined) ?? null;
    if (this._value === null) this.removeAttribute("value");
    // Guarded: writing the attribute re-enters the setter.
    else if (this.getAttribute("value") !== this._value) this.setAttribute("value", this._value);
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "command-item");
  }
}
