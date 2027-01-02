import { HeadlessElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { ColorState } from "./color-state.js";
import { formatColor } from "./color.js";
import type { ColorChangeDetail, ColorChannels, ColorFormat } from "./types.js";

const PICKER_TAG = "hp-color-picker";

/** What has the color: a picker, or a part that stands alone. */
export interface ColorOwner {
  readonly colorState: ColorState;
  readonly outputFormat: ColorFormat;
  readonly isDisabled: boolean;
  /** The form of a picker. */
  readonly form?: HTMLFormElement | null;
}

const isColorOwner = (element: Element | null): element is Element & ColorOwner =>
  element !== null && "colorState" in element;

/** The color of `owner` as text, in its format. */
export const valueOf = ({ colorState, outputFormat }: ColorOwner): string =>
  formatColor(colorState.channels, outputFormat);

/** Detail of the events that `owner` emits. */
export const changeDetailOf = (owner: ColorOwner): ColorChangeDetail => ({
  value: valueOf(owner),
  format: owner.outputFormat,
  channels: owner.colorState.channels,
});

/** Writes the styling hooks that every color element has. */
export function writeHostHooks(
  host: HTMLElement,
  { outputFormat, isDisabled }: Pick<ColorOwner, "outputFormat" | "isDisabled">,
  channels: ColorChannels,
): void {
  host.style.setProperty("--hp-color-value", formatColor(channels, outputFormat));
  host.style.setProperty("--hp-color-opaque", formatColor({ ...channels, a: 1 }, outputFormat));
  host.style.setProperty("--hp-color-hue", String(channels.h));
  host.style.setProperty("--hp-color-saturation", String(channels.s));
  host.toggleAttribute("data-disabled", isDisabled);
}

/**
 * Base of the parts. The color of a part comes from its `owner`: the closest picker, or the
 * element itself when it stands alone. Subclasses render in `_sync()`, which runs on connect
 * and after every relevant change, and must build any DOM it needs on demand.
 */
export abstract class ColorElement extends HeadlessElement {
  private _state = new ColorState((type) => this.emit(type, changeDetailOf(this)));
  private _disabled = false;
  private _owner: ColorOwner = this;
  private _unsubscribe: (() => void) | null = null;

  /** Reads the owner's color. Writes only this element's own state, ignored inside a picker. */
  @property({ type: String })
  get value(): string {
    return valueOf(this.owner);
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

  protected get owner(): ColorOwner {
    return this._owner;
  }

  /** @internal */
  get isDisabled(): boolean {
    return this._disabled || (this.owner !== this && this.owner.isDisabled);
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
   * `this.owner.colorState.cancelUserChange()` BEFORE `super.disconnectedCallback()`.
   */
  override disconnectedCallback() {
    super.disconnectedCallback();
    this._state.cancelUserChange();
    this._unsubscribe?.();
    this._unsubscribe = null;
    this._owner = this;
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
    const { outputFormat } = this.owner;
    writeHostHooks(this, { outputFormat, isDisabled: this.isDisabled }, channels);
  }

  /** The picker this element belongs to, upgraded or not. */
  private _findPicker(): Element | null {
    return this.parentElement?.closest(PICKER_TAG) ?? null;
  }

  private _attachOwner(): void {
    const picker = this._findPicker();
    this._subscribeTo(isColorOwner(picker) ? picker : this);

    if (picker && this._owner === this) {
      // The picker is not upgraded yet: work alone until it is.
      void customElements.whenDefined(PICKER_TAG).then(() => {
        const upgraded = this._findPicker();
        if (!this.isConnected || !isColorOwner(upgraded)) return;
        this._subscribeTo(upgraded);
        this._sync();
      });
    }
  }

  private _subscribeTo(owner: ColorOwner): void {
    this._unsubscribe?.();
    this._owner = owner;
    this._unsubscribe = owner.colorState.subscribe(() => this._sync());
  }
}
