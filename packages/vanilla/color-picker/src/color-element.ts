import { HeadlessElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { ColorState } from "./color-state.js";
import { channelsEqual, formatColor } from "./color.js";
import type { ColorChangeDetail, ColorChannels, ColorFormat } from "./types.js";

const PICKER_TAG = "hp-color-picker";

/**
 * Base of every color element. Its color comes from its `owner`: the closest picker, or the
 * element itself when it stands alone. Subclasses render in `_sync()`, which runs on connect
 * and after every relevant change, and must build any DOM it needs on demand.
 */
export abstract class ColorElement extends HeadlessElement {
  private _state = new ColorState();
  private _disabled = false;
  private _owner: ColorElement = this;
  private _unsubscribe: (() => void) | null = null;
  private _gestureStart: ColorChannels | null = null;

  /** Reads the owner's color. Writes only this element's own state, ignored inside a picker. */
  @property({ type: String })
  get value(): string {
    return formatColor(this.owner.colorState.channels, this.owner.outputFormat);
  }
  set value(value: string) {
    // Lit passes null when the attribute is removed.
    this._state.setFromString(value ?? "", this.outputFormat);
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(value: boolean) {
    this._disabled = Boolean(value);
    this.refresh();
  }

  /** @internal */
  get colorState(): ColorState {
    return this._state;
  }

  /** @internal */
  get outputFormat(): ColorFormat {
    return "hex";
  }

  protected get owner(): ColorElement {
    return this._owner;
  }

  protected get isDisabled(): boolean {
    return this._disabled || this.owner._disabled;
  }

  override connectedCallback() {
    super.connectedCallback();
    this._attachOwner();
    this._sync();
    requestAnimationFrame(() => {
      if (this.isConnected) this._sync();
    });
  }

  /**
   * Resets `owner` to this element. A subclass with an active gesture must stop it and call
   * `this.owner.cancelUserChange()` BEFORE `super.disconnectedCallback()`.
   */
  override disconnectedCallback() {
    super.disconnectedCallback();
    this.cancelUserChange();
    this._unsubscribe?.();
    this._unsubscribe = null;
    this._owner = this;
  }

  /**
   * Applies a user-driven change and emits `hp-input` when the color changed. Call on `owner`.
   * @internal
   */
  applyUserChange(partial: Partial<ColorChannels>): void {
    const previous = this._state.channels;
    if (!this._state.set(partial)) return;
    this._gestureStart ??= previous;
    this.emit("input", this._changeDetail());
  }

  /**
   * Ends the gesture and emits `hp-change` when it moved the color. Call on `owner`.
   * @internal
   */
  commitUserChange(): void {
    const start = this._gestureStart;
    this._gestureStart = null;
    if (start && !channelsEqual(start, this._state.channels)) {
      this.emit("change", this._changeDetail());
    }
  }

  /**
   * Forgets the gesture without emitting. The color stays. Call on `owner`.
   * @internal
   */
  cancelUserChange(): void {
    this._gestureStart = null;
  }

  /** Writes the current state to the DOM. */
  protected abstract _sync(): void;

  /** Call from property setters. Also syncs the elements that depend on this one. */
  protected refresh(): void {
    if (this.owner === this) this._state.notify();
    else this._sync();
  }

  /** Writes the shared styling hooks to the host. Call from `_sync()`. */
  protected syncHost(channels: ColorChannels = this.owner.colorState.channels): void {
    const format = this.owner.outputFormat;
    this.style.setProperty("--hp-color-value", formatColor(channels, format));
    this.style.setProperty("--hp-color-opaque", formatColor({ ...channels, a: 1 }, format));
    this.style.setProperty("--hp-color-hue", String(channels.h));
    this.style.setProperty("--hp-color-saturation", String(channels.s));
    this.toggleAttribute("data-disabled", this.isDisabled);
  }

  /** The picker this element belongs to, upgraded or not. */
  protected findPicker(): Element | null {
    return this.parentElement?.closest(PICKER_TAG) ?? null;
  }

  private _attachOwner(): void {
    const picker = this.findPicker();
    this._subscribeTo(picker instanceof ColorElement ? picker : this);

    if (picker && this._owner === this) {
      // The picker is not upgraded yet: work alone until it is.
      void customElements.whenDefined(PICKER_TAG).then(() => {
        const upgraded = this.findPicker();
        if (!this.isConnected || !(upgraded instanceof ColorElement)) return;
        this._subscribeTo(upgraded);
        this._sync();
      });
    }
  }

  private _subscribeTo(owner: ColorElement): void {
    this._unsubscribe?.();
    this._owner = owner;
    this._unsubscribe = owner.colorState.subscribe(() => this._sync());
  }

  private _changeDetail(): ColorChangeDetail {
    return { value: this.value, format: this.outputFormat, channels: this._state.channels };
  }
}
