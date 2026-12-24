import { customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { ColorRangeElement, createRangeInput, findRange } from "./color-range.js";
import type { ColorChannels } from "./types.js";

type AreaChannel = "saturation" | "brightness";

const THUMB_ATTRIBUTE = "data-hp-color-area-thumb";
const DEFAULT_SATURATION_LABEL = "Saturation";
const DEFAULT_BRIGHTNESS_LABEL = "Brightness";

/**
 * Two dimensional surface: saturation grows to the right and brightness upwards. The thumb holds
 * one native range input per channel, and only the last used one is in the tab order.
 */
@customElement("hp-color-area")
export class HeadlessColorArea extends ColorRangeElement {
  private _saturationLabel = DEFAULT_SATURATION_LABEL;
  private _brightnessLabel = DEFAULT_BRIGHTNESS_LABEL;
  private _activeChannel: AreaChannel = "saturation";

  @property({ type: String, attribute: "saturation-label" })
  get saturationLabel(): string {
    return this._saturationLabel;
  }
  set saturationLabel(value: string) {
    this._saturationLabel = value || DEFAULT_SATURATION_LABEL;
    this.refresh();
  }

  @property({ type: String, attribute: "brightness-label" })
  get brightnessLabel(): string {
    return this._brightnessLabel;
  }
  set brightnessLabel(value: string) {
    this._brightnessLabel = value || DEFAULT_BRIGHTNESS_LABEL;
    this.refresh();
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-area");
  }

  protected override get surface(): HTMLElement {
    return this;
  }

  protected override get activeRange(): HTMLInputElement | null {
    return findRange(this, this._activeChannel);
  }

  protected override channelsAt(x: number, y: number): Partial<ColorChannels> {
    return { s: x * 100, b: (1 - y) * 100 };
  }

  protected override channelsForKey(event: KeyboardEvent): Partial<ColorChannels> | null {
    const { s, b } = this.owner.colorState.channels;
    const saturation = Math.round(s);
    const brightness = Math.round(b);
    const step = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case "ArrowRight":
        return { s: saturation + step };
      case "ArrowLeft":
        return { s: saturation - step };
      case "ArrowUp":
        return { b: brightness + step };
      case "ArrowDown":
        return { b: brightness - step };
      case "Home":
        return { s: saturation - 10 };
      case "End":
        return { s: saturation + 10 };
      case "PageUp":
        return { b: brightness + 10 };
      case "PageDown":
        return { b: brightness - 10 };
      default:
        return null;
    }
  }

  protected override onHandledKey(channels: Partial<ColorChannels>): void {
    this._activate("b" in channels ? "brightness" : "saturation");
    this.activeRange?.focus({ preventScroll: true });
  }

  protected override channelsFromRange(range: HTMLInputElement): Partial<ColorChannels> {
    const channel = range.dataset.channel as AreaChannel;
    this._activate(channel);
    const value = Number(range.value);
    return channel === "brightness" ? { b: value } : { s: value };
  }

  protected override _sync(): void {
    super._sync();
    if (!this.querySelector(`[${THUMB_ATTRIBUTE}]`)) this._createThumb();

    const { s, b } = this.owner.colorState.channels;
    this.style.setProperty("--hp-color-x", `${s}%`);
    this.style.setProperty("--hp-color-y", `${100 - b}%`);

    const saturation = Math.round(s);
    const brightness = Math.round(b);
    const valueText = `${this._saturationLabel} ${saturation}%, ${this._brightnessLabel} ${brightness}%`;
    this._syncRange("saturation", this._saturationLabel, saturation, valueText);
    this._syncRange("brightness", this._brightnessLabel, brightness, valueText);
    this._activate(this._activeChannel);
  }

  private _syncRange(channel: AreaChannel, label: string, value: number, valueText: string): void {
    const range = findRange(this, channel)!;
    // The limit goes first because the browser clamps the value to it.
    range.max = "100";
    range.value = String(value);
    range.disabled = this.isDisabled;
    range.setAttribute("aria-label", label);
    range.setAttribute("aria-valuetext", valueText);
  }

  /** Moves the tab order to the input of `channel`. */
  private _activate(channel: AreaChannel): void {
    this._activeChannel = channel;
    for (const name of ["saturation", "brightness"] as const) {
      findRange(this, name)?.setAttribute("tabindex", name === channel ? "0" : "-1");
    }
  }

  private _createThumb(): void {
    const thumb = document.createElement("div");
    thumb.setAttribute(THUMB_ATTRIBUTE, "");
    for (const channel of ["saturation", "brightness"] as const) {
      const range = createRangeInput();
      range.dataset.channel = channel;
      if (channel === "brightness") range.setAttribute("aria-orientation", "vertical");
      thumb.append(range);
    }
    this.append(thumb);
  }
}
