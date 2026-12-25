import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { parentHost, type ResizeHost } from "./host.js";
import { createConfig, type PanelConfig } from "./layout.js";

// Lit's Number converter reads an empty attribute as 0; it must count as missing.
const numeric = {
  fromAttribute: (value: string | null) => (value?.trim() ? Number(value) : null),
};

const finite = <T>(value: number | null, fallback: T) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

@customElement("hp-resizable-panel")
export class HeadlessResizablePanel extends HeadlessElement {
  private _defaultSize: number | null = null;
  private _minSize = 0;
  private _maxSize = 100;
  private _collapsible = false;
  private _collapsedSize = 0;
  private _host: ResizeHost | null = null;

  static get observedAttributes() {
    return [...super.observedAttributes, "id"];
  }

  @property({ attribute: "default-size", converter: numeric })
  get defaultSize(): number | null {
    return this._defaultSize;
  }
  set defaultSize(value: number | null) {
    this._defaultSize = finite(value, null);
    this._sync();
  }

  @property({ attribute: "min-size", converter: numeric })
  get minSize(): number {
    return this._minSize;
  }
  set minSize(value: number | null) {
    this._minSize = finite(value, 0);
    this._sync();
  }

  @property({ attribute: "max-size", converter: numeric })
  get maxSize(): number {
    return this._maxSize;
  }
  set maxSize(value: number | null) {
    this._maxSize = finite(value, 100);
    this._sync();
  }

  @property({ type: Boolean })
  get collapsible(): boolean {
    return this._collapsible;
  }
  set collapsible(value: boolean) {
    this._collapsible = Boolean(value);
    this._sync();
  }

  @property({ attribute: "collapsed-size", converter: numeric })
  get collapsedSize(): number {
    return this._collapsedSize;
  }
  set collapsedSize(value: number | null) {
    this._collapsedSize = finite(value, 0);
    this._sync();
  }

  /** @internal The attributes as the layout rules expect them. */
  get config(): PanelConfig {
    return createConfig({
      defaultSize: this._defaultSize,
      minSize: this._minSize,
      maxSize: this._maxSize,
      collapsible: this._collapsible,
      collapsedSize: this._collapsedSize,
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "resizable-panel");
    if (!this.id) this.id = this.hpId;
    this._host = parentHost(this);
    this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._host = null;
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    super.attributeChangedCallback(name, old, value);
    if (name !== "id" || !this.isConnected) return;
    if (!this.id) this.id = this.hpId;
    this._host?.sync?.(); // the handles next to it refer to the id
  }

  private _sync() {
    this._host?.refresh?.();
  }
}
