import { FormAssociatedElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { changeDetailOf, valueOf, writeHostHooks } from "./color-element.js";
import { ColorState } from "./color-state.js";
import { isColorFormat } from "./color.js";
import type { ColorChannels, ColorFormat } from "./types.js";

/** What a label can give the focus to. */
const FOCUSABLE = "input, button, select, textarea, a[href], [tabindex]";

/** Has the color of the parts inside, and sends it with a form. */
@customElement("hp-color-picker")
export class HeadlessColorPicker extends FormAssociatedElement {
  private _state = new ColorState((type) => this.emit(type, changeDetailOf(this)));
  private _format: ColorFormat = "hex";
  /** The color when it first connects. Not as text, which loses the hue of a gray. */
  private _defaultChannels: ColorChannels | null = null;

  constructor() {
    super();
    this.addEventListener("click", this._onClick);
  }

  @property({ type: String })
  get value(): string {
    return valueOf(this);
  }
  set value(value: string) {
    // Lit passes null when the attribute is removed.
    this._state.setFromString(value ?? "", this._format);
  }

  @property({ type: String })
  get format(): ColorFormat {
    return this._format;
  }
  set format(value: ColorFormat) {
    this._format = isColorFormat(value) ? value : "hex";
    this._state.notify();
  }

  get channels(): ColorChannels {
    return this._state.channels;
  }

  /** @internal */
  get colorState(): ColorState {
    return this._state;
  }

  /** @internal */
  get outputFormat(): ColorFormat {
    return this._format;
  }

  /** @internal The parts read it. */
  override get isDisabled(): boolean {
    return super.isDisabled;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-picker");
    this._defaultChannels ??= this.channels;
    this.signal.addEventListener(
      "abort",
      this._state.subscribe(() => this._sync()),
    );
    this._sync();
    requestAnimationFrame(() => {
      if (this.isConnected) this._sync();
    });
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._state.cancelUserChange();
  }

  /** Changes some channels programmatically, without emitting events. */
  setChannels(partial: Partial<ColorChannels>): void {
    this._state.set(partial);
  }

  override formDisabledCallback() {
    this._state.notify();
  }

  // As with a native control, neither of these reports a change.
  formResetCallback() {
    // Or the end of a drag in course would report the reset as its change.
    this._state.cancelUserChange();
    if (this._defaultChannels) this._state.set(this._defaultChannels);
  }

  formStateRestoreCallback(state: string, mode?: "restore" | "autocomplete") {
    if (mode === "autocomplete") this.value = state;
    else this._state.set(JSON.parse(state));
  }

  private _sync(): void {
    const { channels, isDisabled } = this;
    writeHostHooks(this, this, channels);
    this.setFormValue(isDisabled ? null : this.value, JSON.stringify(channels));
  }

  // The browser and hp-label send the click on a label to the picker itself. Its first control
  // takes the focus, as if the label were for that control.
  private _onClick = (event: MouseEvent) => {
    if (event.target !== this || this.isDisabled || this._isFocusInside) return;
    if (this._isOnBackground(event)) return;
    for (const control of this.querySelectorAll<HTMLElement>(FOCUSABLE)) {
      if (control.tabIndex >= 0) control.focus();
      // It can be hidden, for example in a closed popover.
      if (this._isFocusInside) return;
    }
  };

  private get _isFocusInside(): boolean {
    return this.contains(this._root.activeElement);
  }

  /** Whether the user pressed the picker itself. The click of a label has the point of the label. */
  private _isOnBackground({ isTrusted, clientX, clientY }: MouseEvent): boolean {
    return isTrusted && this.contains(this._root.elementFromPoint(clientX, clientY));
  }

  private get _root(): Document | ShadowRoot {
    return this.getRootNode() as Document | ShadowRoot;
  }
}
