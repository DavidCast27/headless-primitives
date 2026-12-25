import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { isMirrored, parentHost, type HandleAction, type ResizeHost } from "./host.js";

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
  private _pointerId: number | null = null; // the pointer of the drag, while data-dragging

  static get observedAttributes() {
    return [...super.observedAttributes, "aria-label", "aria-labelledby"];
  }

  @property({ type: Boolean })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    if (this._disabled) this._endDrag();
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "resizable-handle");
    this.setAttribute("role", "separator");
    this._syncLabel();
    this._host = parentHost(this);
    const options = { signal: this.signal };
    this.addEventListener("keydown", this._onKeyDown, options);
    this.addEventListener("pointerdown", this._onPointerDown, options);
    this.addEventListener("pointermove", this._onPointerMove, options);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      this.addEventListener(type, this._onPointerEnd, options);
    }
    this._sync();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._endDrag(); // needs the host
    this._host = null;
  }

  attributeChangedCallback(name: string, old: string | null, value: string | null) {
    super.attributeChangedCallback(name, old, value);
    if (name !== "aria-label" && name !== "aria-labelledby") return;
    // Whoever wrote it, the label is the consumer's until _syncLabel() says otherwise.
    if (name === "aria-label") this._hasDefaultLabel = false;
    if (this.isConnected) this._syncLabel();
  }

  private _onKeyDown = (event: KeyboardEvent) => {
    const host = this._host;
    // Keys of controls inside the handle are theirs; modified keys are the browser's.
    if (!host || event.target !== this || event.ctrlKey || event.altKey || event.metaKey) return;
    if (this.hasAttribute("data-disabled")) return;

    const vertical = host.orientation === "vertical";
    const action = actionFor(event, vertical, isMirrored(host) ? -1 : 1);
    if (!action) return;
    event.preventDefault();
    // Holding Enter must not flip the panel back and forth.
    if (action.type === "toggle" && event.repeat) return;
    host.act(this, action);
    this._showFocus(); // last: it runs the consumer's focus handlers
  };

  private _onPointerDown = (event: PointerEvent) => {
    if (!this._host?.startDrag(this, event)) return;
    this._pointerId = event.pointerId;
    event.preventDefault(); // no text selection or native drag
    try {
      // Keeps the moves coming while the pointer is over an iframe.
      this.setPointerCapture?.(event.pointerId);
    } catch {
      // Synthetic pointers cannot be captured; the drag still works over the handle.
    }
    // A ring after a mouse drag would look like keyboard focus.
    this._focus(false);
  };

  private _onPointerMove = (event: PointerEvent) => {
    if (!this._ownsDrag(event)) return;
    // A release can go unheard: outside the handle without the capture, or while another button
    // stays down, which sends no pointerup. Either way the primary button is no longer held.
    if ((event.buttons & 1) === 0) this._host?.endDrag();
    else this._host?.moveDrag(event);
  };

  private _onPointerEnd = (event: PointerEvent) => {
    // Touch captures the touched child, which loses it to the handle: that loss bubbles here.
    if (event.type === "lostpointercapture" && event.target !== this) return;
    if (this._ownsDrag(event)) this._host?.endDrag();
  };

  private _focus(focusVisible: boolean) {
    const options: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible };
    this.focus(options);
  }

  // Focus given without a ring stays without it when the user moves on to the keyboard, and
  // focus() does nothing on a focused element.
  private _showFocus() {
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    // The action's events may have moved the focus or disabled the handle.
    if (activeElement !== this || this.hasAttribute("data-disabled")) return;
    try {
      if (this.matches(":focus-visible")) return;
    } catch {
      return; // the browser does not know the selector
    }
    this.blur();
    this._focus(true);
  }

  private _ownsDrag(event: PointerEvent): boolean {
    return event.pointerId === this._pointerId && this.hasAttribute("data-dragging");
  }

  // The group ends one drag at a time, so only the dragged handle may ask.
  private _endDrag() {
    if (this.hasAttribute("data-dragging")) this._host?.endDrag();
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
    this._host?.sync?.();
  }
}
