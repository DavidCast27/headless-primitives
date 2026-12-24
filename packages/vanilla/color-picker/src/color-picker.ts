import { customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { ColorElement } from "./color-element.js";
import type { ColorChannels, ColorFormat } from "./types.js";

const FORMATS: readonly ColorFormat[] = ["hex", "rgb", "hsl"];
const INPUT_ATTRIBUTE = "data-hp-color-picker-input";

@customElement("hp-color-picker")
export class HeadlessColorPicker extends ColorElement {
  private _format: ColorFormat = "hex";
  private _name = "";

  @property({ type: String })
  get format(): ColorFormat {
    return this._format;
  }
  set format(value: ColorFormat) {
    this._format = FORMATS.includes(value) ? value : "hex";
    this.refresh();
  }

  @property({ type: String })
  get name(): string {
    return this._name;
  }
  set name(value: string) {
    this._name = value ?? "";
    this.refresh();
  }

  get channels(): ColorChannels {
    return this.colorState.channels;
  }

  override get outputFormat(): ColorFormat {
    return this._format;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-picker");
  }

  /** Changes some channels programmatically, without emitting events. */
  setChannels(partial: Partial<ColorChannels>): void {
    this.colorState.set(partial);
  }

  /** A picker always owns its color, even when nested in another one. */
  protected override findPicker(): null {
    return null;
  }

  protected override _sync(): void {
    this.syncHost();
    this._syncFormInput();
  }

  private _syncFormInput(): void {
    // Looked up instead of cached so that cloned markup does not end up with two inputs.
    let input = Array.from(this.children).find((child): child is HTMLInputElement =>
      child.hasAttribute(INPUT_ATTRIBUTE),
    );
    if (!this._name) {
      input?.remove();
      return;
    }
    if (!input) {
      input = document.createElement("input");
      input.type = "hidden";
      input.setAttribute(INPUT_ATTRIBUTE, "");
      this.append(input);
    }
    input.name = this._name;
    input.value = this.value;
    input.disabled = this.isDisabled;
  }
}
