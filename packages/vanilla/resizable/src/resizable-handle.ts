import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { parentHost, type HandleAction, type ResizeHost } from "./host.js";

const DEFAULT_LABEL = "Resize";

// `forward` is the arrow that grows the previous panel: 1 or -1 along the group's axis.
function actionFor(
  { key, shiftKey }: KeyboardEvent,
  vertical: boolean,
  forward: number,
): HandleAction | null {
  const step = (shiftKey ? 10 : 1) * forward;
  if (key === (vertical ? "ArrowDown" : "ArrowRight")) return { type: "step", delta: step };
  if (key === (vertical ? "ArrowUp" : "ArrowLeft")) return { type: "step", delta: -step };
  if (key === "Home") return { type: "edge", edge: "min" };
  if (key === "End") return { type: "edge", edge: "max" };
  if (key === "Enter") return { type: "toggle" };
  return null;
}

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
    this.addEventListener("keydown", this._onKeyDown, { signal: this.signal });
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

  private _onKeyDown = (event: KeyboardEvent) => {
    const host = this._host;
    // Keys of controls inside the handle are theirs; modified keys are the browser's.
    if (!host || event.target !== this || event.ctrlKey || event.altKey || event.metaKey) return;
    if (this.hasAttribute("data-disabled")) return;

    const vertical = host.orientation === "vertical";
    const mirrored = !vertical && getComputedStyle(host).direction === "rtl";
    const action = actionFor(event, vertical, mirrored ? -1 : 1);
    if (!action) return;
    event.preventDefault();
    // Holding Enter must not flip the panel back and forth.
    if (action.type === "toggle" && event.repeat) return;
    host.act(this, action);
  };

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
