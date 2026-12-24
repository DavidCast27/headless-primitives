import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { parentHost, type ResizeHost } from "./host.js";

const DEFAULT_LABEL = "Resize";

@customElement("hp-resizable-handle")
export class HeadlessResizableHandle extends HeadlessElement {
  private _disabled = false;
  private _host: ResizeHost | null = null;
  private _hasDefaultLabel = false;

  static get observedAttributes() {
    return [...super.observedAttributes, "aria-labelledby"];
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "resizable-handle");
    this.setAttribute("role", "separator");
    this._syncLabel();
    this._host = parentHost(this);
    this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._host = null;
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    super.attributeChangedCallback(name, old, value);
    if (name === "aria-labelledby" && this.isConnected) this._syncLabel();
  }

  /** Names the separator only while the consumer does not. */
  private _syncLabel() {
    const label = this.getAttribute("aria-label");
    if (this.hasAttribute("aria-labelledby")) {
      if (this._hasDefaultLabel && label === DEFAULT_LABEL) this.removeAttribute("aria-label");
      this._hasDefaultLabel = false;
    } else if (label === null) {
      this.setAttribute("aria-label", DEFAULT_LABEL);
      this._hasDefaultLabel = true;
    }
  }

  /** The group writes the separator state: it depends on both neighbouring panels. */
  private _sync() {
    this._host?.refresh?.();
  }
}
