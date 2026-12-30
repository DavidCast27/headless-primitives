import { LitElement, ReactiveElement } from "lit";
import type { PropertyValues } from "lit";
import { uid } from "./uid.js";

export class HeadlessElement extends LitElement {
  // Garantiza Light DOM (ADR 0002)
  override createRenderRoot() {
    return this;
  }

  /**
   * Reflects the properties and renders nothing. A headless element has no template: its
   * content is the children that the consumer wrote. `LitElement` would still render into the
   * element, which appends a comment to mark the place of the template. That comment leaves
   * when the content is replaced, as React and Vue do with a text child, and the development
   * build of Lit then rejects every update of the element.
   */
  protected override update(changedProperties: PropertyValues) {
    // The casts reach the protected methods of the two base classes.
    const withTemplate = LitElement.prototype as HeadlessElement;
    const withoutTemplate = ReactiveElement.prototype as HeadlessElement;
    // A subclass that defines `render()` keeps its template.
    if (this.render !== withTemplate.render) super.update(changedProperties);
    else withoutTemplate.update.call(this, changedProperties);
  }

  // Utilidad para emitir eventos con prefijo hp-*
  protected emit(name: string, detail?: any) {
    const event = new CustomEvent(`hp-${name}`, {
      detail,
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    this.dispatchEvent(event);
    return event;
  }

  // Gestión de IDs única por instancia
  protected readonly _hpId = uid();

  get hpId(): string {
    return this._hpId;
  }

  // AbortController por ciclo connect/disconnect.
  // Se aborta automáticamente en disconnectedCallback y se renueva en connectedCallback.
  private _abortController: AbortController | null = null;

  /**
   * AbortSignal que se cancela automáticamente cuando el elemento se desconecta del DOM.
   * Pásalo como `{ signal: this.signal }` a `addEventListener` para cleanup automático.
   */
  get signal(): AbortSignal {
    if (!this._abortController || this._abortController.signal.aborted) {
      this._abortController = new AbortController();
    }
    return this._abortController.signal;
  }

  override connectedCallback() {
    super.connectedCallback();
    if (!this._abortController || this._abortController.signal.aborted) {
      this._abortController = new AbortController();
    }
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._abortController?.abort();
    this._abortController = null;
  }
}
