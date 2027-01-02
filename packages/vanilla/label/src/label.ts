import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/** An id that an `hp-label` generates. */
const GENERATED_ID = /^hp-label-hp-[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;

@customElement("hp-label")
export class HeadlessLabel extends HeadlessElement {
  @property({ type: String, reflect: true, attribute: "for" })
  get htmlFor(): string | null {
    return this._htmlFor;
  }
  set htmlFor(val: string | null) {
    const old = this._htmlFor;
    this._htmlFor = val;
    this.requestUpdate("htmlFor", old);
    if (this.isConnected) this._updateAriaLink();
  }
  private _htmlFor: string | null = null;
  /** The element that this label names, and the id that it wrote there. */
  private _named: { target: HTMLElement; id: string } | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "label");
    // Read initial 'for' attribute
    const forAttr = this.getAttribute("for");
    if (forAttr) this._htmlFor = forAttr;
    this.addEventListener("click", this._handleClick, { signal: this.signal });
    this.addEventListener("mousedown", this._handleMouseDown, { signal: this.signal });
    this._updateAriaLink();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this._updateAriaLink());
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._release();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "for" && old !== next && this.isConnected) {
      this._htmlFor = next;
      this._updateAriaLink();
    }
  }

  private _handleClick = (event: MouseEvent) => {
    if (!this.htmlFor) return;
    const target = document.getElementById(this.htmlFor);
    if (!target) return;
    target.focus();
    if (target !== event.target) target.click();
  };

  private _handleMouseDown = (event: MouseEvent) => {
    if (event.detail > 1) event.preventDefault();
  };

  private _updateAriaLink() {
    const id = this.isConnected ? this.htmlFor : null;
    const target = id ? document.getElementById(id) : null;
    if (target !== this._named?.target) this._release();
    if (!target) return;
    if (!this.id) this.id = `hp-label-${this.hpId}`;
    if (!this._canName(target)) return;
    target.setAttribute("aria-labelledby", this.id);
    this._named = { target, id: this.id };
  }

  /** Whether the target has no `aria-labelledby` yet, or has one of this label or of a copy. */
  private _canName(target: HTMLElement): boolean {
    const current = target.getAttribute("aria-labelledby")?.trim();
    if (!current || current === this._named?.id) return true;
    if (!GENERATED_ID.test(current)) return false;
    // A copy of a target brings the id of the label of the original.
    return document.getElementById(current)?.getAttribute("for") !== target.id;
  }

  /** Removes what this label wrote, or another one could not name the target. */
  private _release() {
    if (!this._named) return;
    const { target, id } = this._named;
    this._named = null;
    const names = target.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
    if (!names.includes(id)) return;
    const others = names.filter((name) => name && name !== id);
    if (others.length) target.setAttribute("aria-labelledby", others.join(" "));
    else target.removeAttribute("aria-labelledby");
  }
}
