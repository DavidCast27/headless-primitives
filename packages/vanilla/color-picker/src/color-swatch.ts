import { customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { syncAutoLabel } from "./auto-label.js";
import { ColorElement } from "./color-element.js";
import {
  DEFAULT_CHANNELS,
  formatColor,
  isSameHex,
  parseColor,
  preserveAchromatic,
} from "./color.js";
import type { ColorChannels, ColorSelectDetail } from "./types.js";

/** Shows its own color when it has a `value`, and the color of its picker otherwise. */
@customElement("hp-color-swatch")
export class HeadlessColorSwatch extends ColorElement {
  private _hasOwnColor = false;
  private _selectable = false;

  constructor() {
    super();
    this.addEventListener("click", this._onClick);
    this.addEventListener("keydown", this._onKeyDown);
  }

  /** Null or an empty string removes the own color. An invalid color is ignored. */
  override get value(): string {
    return formatColor(this._shownChannels, this.owner.outputFormat);
  }
  override set value(value: string | null) {
    if (!value) {
      this._hasOwnColor = false;
      this.colorState.set(DEFAULT_CHANNELS);
    } else if (parseColor(value)) {
      this._hasOwnColor = true;
      this.colorState.setFromString(value, this.owner.outputFormat);
    }
    this.refresh();
  }

  /** Makes the swatch a button that sets the color of its picker. */
  @property({ type: Boolean })
  get selectable(): boolean {
    return this._selectable;
  }
  set selectable(value: boolean) {
    this._selectable = Boolean(value);
    this.refresh();
  }

  override connectedCallback() {
    // Before the first sync, which writes the tabindex: hp-toolbar reads their order
    this.setAttribute("data-hp-component", "color-swatch");
    super.connectedCallback();
  }

  protected override _sync(): void {
    this.syncHost(this._shownChannels);
    syncAutoLabel(this, this.value);
    if (this._selectable) this._syncButton();
    else this._syncImage();
  }

  private get _shownChannels(): ColorChannels {
    return (this._hasOwnColor ? this : this.owner).colorState.channels;
  }

  private get _isInPicker(): boolean {
    return this.owner !== this;
  }

  private get _isCurrent(): boolean {
    return isSameHex(this._shownChannels, this.owner.colorState.channels);
  }

  private _syncButton(): void {
    this.setAttribute("role", "button");
    this.setAttribute("tabindex", this.isDisabled ? "-1" : "0");
    if (this.isDisabled) this.setAttribute("aria-disabled", "true");
    else this.removeAttribute("aria-disabled");

    if (this._isInPicker) {
      this.setAttribute("aria-pressed", String(this._isCurrent));
      this.setAttribute("data-state", this._isCurrent ? "on" : "off");
    } else {
      this._removePressedState();
    }
  }

  private _syncImage(): void {
    // The tabindex of a swatch that was not a button belongs to the consumer.
    if (this.getAttribute("role") === "button") this.removeAttribute("tabindex");
    this.setAttribute("role", "img");
    this.removeAttribute("aria-disabled");
    this._removePressedState();
  }

  private _removePressedState(): void {
    this.removeAttribute("aria-pressed");
    this.removeAttribute("data-state");
  }

  private _onClick = () => {
    if (this._selectable && !this.isDisabled) this._activate();
  };

  private _onKeyDown = (event: KeyboardEvent) => {
    if (!this._selectable || this.isDisabled) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (!event.repeat) this._activate();
  };

  private _activate(): void {
    if (!this._isInPicker) {
      const detail: ColorSelectDetail = { value: this.value };
      this.emit("select", detail);
      return;
    }
    // Also covers a swatch without a color of its own, which always shows the current one.
    if (this._isCurrent) return;
    // Kept because a listener of the first event may remove this element.
    const { owner } = this;
    owner.colorState.applyUserChange(
      preserveAchromatic(this._shownChannels, owner.colorState.channels),
    );
    owner.colorState.commitUserChange();
  }
}
