import { customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { ColorRangeElement, createRangeInput, findRange } from "./color-range.js";
import type { ColorChannel, ColorChannels } from "./types.js";

interface ChannelConfig {
  key: keyof ColorChannels;
  label: string;
  max: number;
  unit: string;
  /** Range units per channel unit. */
  scale: number;
}

const CHANNELS: Record<ColorChannel, ChannelConfig> = {
  hue: { key: "h", label: "Hue", max: 360, unit: "°", scale: 1 },
  saturation: { key: "s", label: "Saturation", max: 100, unit: "%", scale: 1 },
  brightness: { key: "b", label: "Brightness", max: 100, unit: "%", scale: 1 },
  alpha: { key: "a", label: "Alpha", max: 100, unit: "%", scale: 100 },
};

const TRACK_ATTRIBUTE = "data-hp-color-slider-track";
const THUMB_ATTRIBUTE = "data-hp-color-slider-thumb";

@customElement("hp-color-slider")
export class HeadlessColorSlider extends ColorRangeElement {
  private _channel: ColorChannel = "hue";
  private _label = "";

  @property({ type: String })
  get channel(): ColorChannel {
    return this._channel;
  }
  set channel(value: ColorChannel) {
    this._channel = Object.hasOwn(CHANNELS, value ?? "") ? value : "hue";
    this.refresh();
  }

  /** Accessible name. Defaults to the channel name. */
  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(value: string) {
    this._label = value ?? "";
    this.refresh();
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-slider");
  }

  protected override get surface(): HTMLElement | null {
    return this.querySelector<HTMLElement>(`[${TRACK_ATTRIBUTE}]`);
  }

  protected override get activeRange(): HTMLInputElement | null {
    return findRange(this);
  }

  protected override channelsAt(x: number): Partial<ColorChannels> {
    return this._toChannels(x * CHANNELS[this._channel].max);
  }

  protected override channelsForKey(event: KeyboardEvent): Partial<ColorChannels> | null {
    const current = Math.round(this._position);
    const step = event.shiftKey ? 10 : 1;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        return this._toChannels(current + step);
      case "ArrowLeft":
      case "ArrowDown":
        return this._toChannels(current - step);
      case "PageUp":
        return this._toChannels(current + 10);
      case "PageDown":
        return this._toChannels(current - 10);
      case "Home":
        return this._toChannels(0);
      case "End":
        return this._toChannels(CHANNELS[this._channel].max);
      default:
        return null;
    }
  }

  protected override channelsFromRange(range: HTMLInputElement): Partial<ColorChannels> {
    return this._toChannels(Number(range.value));
  }

  protected override _sync(): void {
    super._sync();
    if (!this.surface) this._createTrack();
    const { label, max, unit } = CHANNELS[this._channel];
    const position = this._position;
    const rounded = String(Math.round(position));

    this.setAttribute("data-channel", this._channel);
    this.style.setProperty("--hp-color-x", `${(position / max) * 100}%`);

    const range = this.activeRange!;
    // The limit goes first because the browser clamps the value to it.
    range.max = String(max);
    range.value = rounded;
    range.disabled = this.isDisabled;
    range.setAttribute("aria-label", this._label || label);
    range.setAttribute("aria-valuetext", `${rounded}${unit}`);
  }

  /** Unrounded channel value in range units. */
  private get _position(): number {
    const { key, scale } = CHANNELS[this._channel];
    return this.owner.colorState.channels[key] * scale;
  }

  private _toChannels(position: number): Partial<ColorChannels> {
    const { key, scale } = CHANNELS[this._channel];
    return { [key]: position / scale };
  }

  private _createTrack(): void {
    const track = document.createElement("div");
    const thumb = document.createElement("div");
    track.setAttribute(TRACK_ATTRIBUTE, "");
    thumb.setAttribute(THUMB_ATTRIBUTE, "");
    thumb.append(createRangeInput());
    track.append(thumb);
    this.append(track);
  }
}
