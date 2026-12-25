import { LitElement } from "lit";
import type { PropertyDeclaration } from "lit";
import { uid } from "./uid.js";

export class HeadlessElement extends LitElement {
  // Field initializers go through the Lit accessor, which would reflect the default
  // value (`value=""`, `orientation="vertical"`) into markup that never set it.
  // Accessors written by hand opt in with `useDefault: true`.
  static override createProperty(name: PropertyKey, options?: PropertyDeclaration) {
    const isField = !Object.hasOwn(this.prototype, name);
    super.createProperty(
      name,
      isField && options?.reflect ? { useDefault: true, ...options } : options,
    );
  }

  // Garantiza Light DOM (ADR 0002)
  override createRenderRoot() {
    return this;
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
