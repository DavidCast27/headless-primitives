import { FormAssociatedElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { SliderOrientation } from "./types.js";

/**
 * `value` as a number, or null when it is not one. React clears a property with null or
 * undefined, and frameworks assign the text of a static attribute. A blank string is not a
 * number: `Number("")` is 0.
 */
function toNumber(value: unknown): number | null {
  const number = typeof value === "string" && value.trim() === "" ? NaN : Number(value ?? NaN);
  return Number.isFinite(number) ? number : null;
}

/** Like `toNumber`, but an infinite value is one: the range keeps it at its end. */
function toValue(value: unknown): number | null {
  const infinite = typeof value === "string" ? Number(value) : value;
  return infinite === Infinity || infinite === -Infinity ? infinite : toNumber(value);
}

/** A step that is not above 0 moves nothing, so it is the default one. */
function toStep(value: unknown): number {
  const step = toNumber(value) ?? 1;
  return step > 0 ? Math.max(0.001, step) : 1;
}

/** The id that a slider generates for its label. A clone brings the one of the original. */
const GENERATED_LABEL_ID = /^hp-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-label$/;

/** Lists what a disabled `hp-fieldset` wrote on a control, such as the thumb. */
const FIELDSET_MARK = "data-hp-fieldset-disabled";

@customElement("hp-slider")
export class HeadlessSlider extends FormAssociatedElement {
  // The value that was asked for: see `_value`.
  private _requested = 0;
  /** What was asked for when it first connects. `undefined` until then. */
  private _defaultRequested: number | undefined;
  private _min = 0;
  private _max = 100;
  private _step = 1;
  private _orientation: SliderOrientation = "horizontal";
  private _label = "";
  private _showValue = false;
  private _valueSuffix = "";

  private _track: HTMLDivElement | null = null;
  private _range: HTMLDivElement | null = null;
  private _thumb: HTMLDivElement | null = null;
  private _rail: HTMLDivElement | null = null;
  private _header: HTMLDivElement | null = null;
  private _labelEl: HTMLSpanElement | null = null;
  private _output: HTMLOutputElement | null = null;
  private _dragging = false;
  private _dragPointerId: number | null = null;
  /** The form was reset during the drag, and no move has changed the value since. */
  private _isResetInDrag = false;
  private _mirroringMax = false;

  // ── Public API ──────────────────────────────────────────────────────────────

  @property({ type: Number })
  get value(): number {
    return this._value;
  }
  set value(v: number) {
    this._value = toValue(v) ?? 0;
    this._sync();
  }

  /**
   * The value that was asked for, inside the range of this moment. What was asked for stays
   * as it came, so a range that changes does not lose it: frameworks assign `value` before
   * `max`, and Vue clears `max` by passing through 0.
   */
  private get _value(): number {
    return this._clamp(this._requested);
  }
  private set _value(v: number) {
    this._requested = v;
  }

  @property({ type: Number })
  get min(): number {
    return this._min;
  }
  set min(v: number) {
    this._min = toNumber(v) ?? 0;
    this._sync();
  }

  @property({ type: Number })
  get max(): number {
    return this._max;
  }
  set max(v: number) {
    const max = toNumber(v);
    this._max = max ?? 100;
    this._mirrorMax(max);
    this._sync();
  }

  @property({ type: Number })
  get step(): number {
    return this._step;
  }
  set step(v: number) {
    this._step = toStep(v);
    this._sync();
  }

  override get disabled(): boolean {
    return super.disabled;
  }
  override set disabled(v: boolean) {
    // Before the change: a listener of hp-change finds the slider enabled.
    if (v) this._commitDrag();
    super.disabled = v;
  }

  @property({ type: String })
  get orientation(): SliderOrientation {
    return this._orientation;
  }
  set orientation(v: SliderOrientation) {
    this._orientation = v === "vertical" ? "vertical" : "horizontal";
    this._sync();
  }

  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(v: string) {
    this._label = v ?? "";
    this._updateHeader();
  }

  @property({ type: Boolean, attribute: "show-value" })
  get showValue(): boolean {
    return this._showValue;
  }
  set showValue(v: boolean) {
    this._showValue = v;
    this._updateHeader();
  }

  @property({ type: String, attribute: "value-suffix" })
  get valueSuffix(): string {
    return this._valueSuffix;
  }
  set valueSuffix(v: string) {
    this._valueSuffix = v ?? "";
    this._updateHeader();
    this._sync(); // aria-valuetext carries the suffix too
  }

  /** Current fill percentage (0–100) */
  get percentage(): number {
    const range = this._max - this._min;
    if (range <= 0) return 0;
    const clamped = this._clamp(this._value);
    return ((clamped - this._min) / range) * 100;
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "slider");

    // A slider that is moved keeps its state: the attributes only say where it started.
    if (!this._rail) this._readAttributes();
    this._defaultRequested ??= this._requested;

    this._connectParts();
    this.addEventListener("click", this._onClick);
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _readAttributes() {
    const rawMin = this.getAttribute("min");
    if (rawMin !== null) this._min = toNumber(rawMin) ?? 0;

    const rawMax = this.getAttribute("max");
    if (rawMax !== null) this._max = toNumber(rawMax) ?? 100;

    const rawStep = this.getAttribute("step");
    if (rawStep !== null) this._step = toStep(rawStep);

    const rawValue = this.getAttribute("value");
    if (rawValue !== null) this._value = toValue(rawValue) ?? 0;

    const rawOrientation = this.getAttribute("orientation") as SliderOrientation;
    if (rawOrientation === "vertical") this._orientation = "vertical";

    const rawLabel = this.getAttribute("label");
    if (rawLabel !== null) this._label = rawLabel;

    if (this.hasAttribute("show-value")) this._showValue = true;

    const rawSuffix = this.getAttribute("value-suffix");
    if (rawSuffix !== null) this._valueSuffix = rawSuffix;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._releaseDrag();
  }

  override formDisabledCallback() {
    if (this.isDisabled) this._commitDrag();
    this._sync();
  }

  // As with a native range, neither of these reports a change.
  formResetCallback() {
    this._isResetInDrag = this._dragging;
    this.value = this._defaultRequested ?? 0;
  }

  formStateRestoreCallback(state: string) {
    this.value = Number(state);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    // The property already has what _mirrorMax() writes.
    if (name === "max" && this._mirroringMax) return;
    // An empty max is not a number, but Lit reads it as 0. The setters, which Lit calls, take
    // the value, min, max and step attributes.
    super.attributeChangedCallback(name, old, name === "max" && next === "" ? null : next);
    if (old === next || !this.isConnected) return;

    switch (name) {
      case "orientation":
        this._orientation = next === "vertical" ? "vertical" : "horizontal";
        break;
      case "label":
        this._label = next ?? "";
        this._updateHeader();
        return;
      case "show-value":
        this._showValue = next !== null;
        this._updateHeader();
        return;
      case "value-suffix":
        this._valueSuffix = next ?? "";
        this._updateHeader();
        return;
    }
    this._sync();
  }

  // ── DOM Building ─────────────────────────────────────────────────────────

  /** The generated part with that name in this slider, also one that a clone brought. */
  private _findPart<T extends HTMLElement>(name: string): T | null {
    const parts = this.querySelectorAll<T>(`[data-hp-slider-${name}]`);
    return Array.from(parts).find((part) => part.closest(this.localName) === this) ?? null;
  }

  /**
   * Uses the parts that are already here, or builds them. After a move they are the ones of
   * this slider. A clone brings copies of the ones of the original, without their listeners.
   */
  private _connectParts() {
    const ownThumb = this._thumb;
    this._rail = this._findPart("rail");
    this._track = this._findPart("track");
    this._range = this._findPart("range");
    this._thumb = this._findPart("thumb");
    this._header = this._findPart("header");
    this._labelEl = this._findPart("label");
    this._output = this._findPart("output");

    if (!this._rail || !this._track || !this._range || !this._thumb) this._buildDOM();
    else if (this._thumb !== ownThumb) this._adoptCopy(this._thumb);

    // pointerdown en track Y en thumb para cubrir ambos casos de inicio de drag.
    // Adding the same listener again does nothing.
    this._track?.addEventListener("pointerdown", this._onPointerdown);
    this._thumb?.addEventListener("pointerdown", this._onPointerdown);
    this._thumb?.addEventListener("keydown", this._onKeydown);

    this._updateHeader();
  }

  /** Removes from the parts that a clone brought what only holds for the original. */
  private _adoptCopy(thumb: HTMLDivElement) {
    // The copy may be outside of the fieldset. One around the copy disables it again.
    if (thumb.hasAttribute(FIELDSET_MARK)) {
      thumb.removeAttribute(FIELDSET_MARK);
      thumb.removeAttribute("aria-disabled");
    }

    const copied = this._labelEl?.id ?? "";
    if (!GENERATED_LABEL_ID.test(copied)) return;
    this._labelEl!.id = this._labelId;
    const names = thumb.getAttribute("aria-labelledby");
    if (names) thumb.setAttribute("aria-labelledby", names.replace(copied, this._labelId));
  }

  private get _labelId(): string {
    return `${this.hpId}-label`;
  }

  private _buildDOM() {
    // What is left of an incomplete set.
    this._rail?.remove();
    this._header?.remove();
    this._header = null;
    this._labelEl = null;
    this._output = null;

    // Rail — positioning context for track + thumb
    this._rail = document.createElement("div");
    this._rail.setAttribute("data-hp-slider-rail", "");

    // Track
    this._track = document.createElement("div");
    this._track.setAttribute("data-hp-slider-track", "");
    this._track.setAttribute("aria-hidden", "true");

    // Range fill (inside track)
    this._range = document.createElement("div");
    this._range.setAttribute("data-hp-slider-range", "");
    this._track.appendChild(this._range);

    // Thumb — sibling of track inside rail, positioned via CSS
    this._thumb = document.createElement("div");
    this._thumb.setAttribute("data-hp-slider-thumb", "");
    this._thumb.setAttribute("role", "slider");
    this._thumb.setAttribute("tabindex", "0");

    this._rail.appendChild(this._track);
    this._rail.appendChild(this._thumb);
    this.appendChild(this._rail);
  }

  // ── Event Handlers ────────────────────────────────────────────────────────

  // The browser and hp-label send the click on a label to the slider itself. As with a native
  // range, it takes the focus.
  private _onClick = (e: MouseEvent) => {
    if (e.target !== this || this.isDisabled || this._isOnBackground(e)) return;
    this._thumb?.focus();
  };

  /** Whether the user pressed the slider itself. The click of a label has the point of the label. */
  private _isOnBackground({ isTrusted, clientX, clientY }: MouseEvent): boolean {
    const root = this.getRootNode() as Document | ShadowRoot;
    return isTrusted && this.contains(root.elementFromPoint(clientX, clientY));
  }

  private _onKeydown = (e: KeyboardEvent) => {
    if (this.isDisabled) return;

    let newValue = this._value;
    const bigStep = this._step * 10;

    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        newValue = this._snap(this._value + this._step);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        newValue = this._snap(this._value - this._step);
        break;
      case "Home":
        newValue = this._min;
        break;
      case "End":
        newValue = this._max;
        break;
      case "PageUp":
        newValue = this._snap(this._value + bigStep);
        break;
      case "PageDown":
        newValue = this._snap(this._value - bigStep);
        break;
      default:
        return;
    }

    e.preventDefault();
    newValue = this._clamp(newValue);
    const changed = newValue !== this._value;
    // Also a key that cannot move the value chooses it: see `_keepChosenValue`.
    this._value = newValue;

    if (changed) {
      this._sync();
      this.emit("input", { value: this._value });
      this.emit("change", { value: this._value });
    }
  };

  private _onPointerdown = (e: PointerEvent) => {
    if (this.isDisabled) return;
    // One pointer drags at a time: another finger on the slider does not take the drag over.
    if (this._dragging && e.pointerId !== this._dragPointerId) return;
    e.preventDefault();

    // Saltar al valor correspondiente a la posición del clic
    const newValue = this._valueFromPointer(e);
    if (newValue !== null) {
      this._value = newValue;
      this._sync();
    }

    // The thumb captures the pointer, so its events keep coming wherever it goes, and they
    // bubble to the document.
    this._dragging = true;
    this._isResetInDrag = false;
    this._dragPointerId = e.pointerId;
    document.addEventListener("pointermove", this._onPointermove);
    document.addEventListener("pointerup", this._onPointerup);
    document.addEventListener("pointercancel", this._onPointerup);
    this._thumb?.addEventListener("lostpointercapture", this._onLostPointerCapture);
    this._capturePointer(e.pointerId);

    // The drag exists before anything is emitted, so a listener that disables the slider ends it.
    if (newValue !== null) this.emit("input", { value: this._value });
    if (this._dragging) this._thumb?.focus();
  };

  private _onPointermove = (e: PointerEvent) => {
    if (!this._isDragPointer(e)) return;
    const newValue = this._valueFromPointer(e);
    if (newValue !== null && newValue !== this._value) {
      this._isResetInDrag = false;
      this._value = newValue;
      this._sync();
      this.emit("input", { value: this._value });
    }
  };

  private _onPointerup = (e: PointerEvent) => {
    if (!this._isDragPointer(e)) return;
    this._releaseDrag();
    this._reportDrag();
  };

  // Only for a pointer that was taken away: after a release or a cancel the drag has already
  // ended, and this listener is gone.
  private _onLostPointerCapture = (e: PointerEvent) => {
    this._onPointerup(e);
  };

  /** The document listeners hear every pointer: a second finger, or a touch during a mouse drag. */
  private _isDragPointer(e: PointerEvent): boolean {
    return this._dragging && e.pointerId === this._dragPointerId;
  }

  /**
   * Ends a drag that no release will end, because the slider is disabled, and commits the value
   * it reached: `hp-input` has already reported it.
   */
  private _commitDrag() {
    const pointerId = this._dragPointerId;
    if (pointerId === null) return;
    this._releaseDrag();
    try {
      this._thumb?.releasePointerCapture(pointerId);
    } catch {
      // It rejects a pointer that is not active, such as the one of a synthetic event.
    }
    this._reportDrag();
  }

  /** Reports the value of a drag that has ended, unless it is the one of a reset. */
  private _reportDrag() {
    if (this._isResetInDrag) return;
    this._keepChosenValue();
    this.emit("change", { value: this._value });
  }

  /**
   * Makes the value that the user chose the one that was asked for. The range can change while
   * the user moves the value, and what is committed must not give way later to an earlier value
   * that the range left out.
   */
  private _keepChosenValue() {
    this._requested = this._value;
  }

  /** Keeps the events coming while the pointer is over an iframe, which would receive them. */
  private _capturePointer(pointerId: number) {
    try {
      this._thumb?.setPointerCapture(pointerId);
    } catch {
      // It rejects a pointer that is not active, such as the one of a synthetic event.
    }
  }

  private _releaseDrag() {
    this._dragging = false;
    this._dragPointerId = null;
    document.removeEventListener("pointermove", this._onPointermove);
    document.removeEventListener("pointerup", this._onPointerup);
    document.removeEventListener("pointercancel", this._onPointerup);
    this._thumb?.removeEventListener("lostpointercapture", this._onLostPointerCapture);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /**
   * Calcula el valor a partir de la posición del puntero sobre el track.
   * Cuando se arrastra el thumb, clientX/Y son correctos porque el puntero
   * está capturado y los eventos se siguen disparando aunque salga del track.
   */
  private _valueFromPointer(e: PointerEvent): number | null {
    if (!this._track) return null;
    const rect = this._track.getBoundingClientRect();
    let ratio: number;

    if (this._orientation === "vertical") {
      const height = rect.height;
      if (height <= 0) return null;
      ratio = 1 - (e.clientY - rect.top) / height;
    } else {
      const width = rect.width;
      if (width <= 0) return null;
      ratio = (e.clientX - rect.left) / width;
    }

    ratio = Math.min(1, Math.max(0, ratio));
    const rawValue = this._min + ratio * (this._max - this._min);
    return this._clamp(this._snap(rawValue));
  }

  /**
   * Keeps the max attribute in step with the property, whose default is not 0. Vue clears a
   * bound number by assigning 0 and then removing the attribute: the removal is what tells
   * that 0 from a real one, so it has to find an attribute. Text that already holds the number
   * stays.
   */
  private _mirrorMax(max: number | null) {
    if (toNumber(this.getAttribute("max")) === max) return;
    this._mirroringMax = true;
    if (max === null) this.removeAttribute("max");
    else this.setAttribute("max", String(max));
    this._mirroringMax = false;
  }

  private _clamp(v: number): number {
    return Math.min(this._max, Math.max(this._min, v));
  }

  private _snap(v: number): number {
    if (this._step <= 0) return v;
    const snapped = Math.round(v / this._step) * this._step;
    return Math.round(snapped * 1e10) / 1e10;
  }

  // ── Header (label + output) ───────────────────────────────────────────────

  private _updateHeader() {
    if (!this._rail) return; // not yet built

    const needsHeader = this._label !== "" || this._showValue;

    if (!needsHeader) {
      this._removeLabel();
      this._header?.remove();
      this._header = null;
      this._output = null;
      return;
    }

    // Create header if missing
    if (!this._header) {
      this._header = document.createElement("div");
      this._header.setAttribute("data-hp-slider-header", "");
      this._rail.before(this._header);
    }

    // Label span
    if (this._label !== "") {
      if (!this._labelEl) {
        this._labelEl = document.createElement("span");
        this._labelEl.setAttribute("data-hp-slider-label", "");
        this._labelEl.id = this._labelId;
        this._header.insertBefore(this._labelEl, this._header.firstChild);
        this._thumb?.setAttribute("aria-labelledby", this._labelId);
      }
      this._labelEl.textContent = this._label;
    } else {
      this._removeLabel();
    }

    // Output element
    if (this._showValue) {
      if (!this._output) {
        this._output = document.createElement("output");
        this._output.setAttribute("data-hp-slider-output", "");
        this._header.appendChild(this._output);
      }
      this._output.textContent = `${this._value}${this._valueSuffix}`;
    } else {
      if (this._output?.parentNode === this._header) {
        this._header.removeChild(this._output);
      }
      this._output = null;
    }
  }

  /** Without a label of ours, the `aria-labelledby` of the thumb is the author's. */
  private _removeLabel() {
    if (!this._labelEl) return;
    this._labelEl.remove();
    this._labelEl = null;
    this._thumb?.removeAttribute("aria-labelledby");
  }

  // ── Sync ─────────────────────────────────────────────────────────────────

  private _sync() {
    if (!this._thumb) return;

    const pct = this.percentage;
    const isDisabled = this.isDisabled;

    this._thumb.setAttribute("aria-valuemin", String(this._min));
    this._thumb.setAttribute("aria-valuemax", String(this._max));
    this._thumb.setAttribute("aria-valuenow", String(this._value));
    this._thumb.setAttribute("aria-valuetext", `${this._value}${this._valueSuffix}`);
    this._thumb.setAttribute("aria-orientation", this._orientation);
    this._thumb.setAttribute("tabindex", isDisabled ? "-1" : "0");

    this.style.setProperty("--hp-slider-percentage", `${pct}%`);

    this.setAttribute("data-orientation", this._orientation);
    this.setAttribute("data-value", String(this._value));

    if (isDisabled) {
      this.setAttribute("aria-disabled", "true");
      this.setAttribute("data-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
      this.removeAttribute("data-disabled");
    }

    // Update output text if present
    if (this._output) {
      this._output.textContent = `${this._value}${this._valueSuffix}`;
    }

    // The state is what was asked for: the range can arrive after the browser restores it.
    this.setFormValue(isDisabled ? null : String(this._value), String(this._requested));
  }
}
