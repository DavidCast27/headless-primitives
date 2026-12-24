import {
  DEFAULT_CHANNELS,
  channelsEqual,
  clampChannels,
  formatColor,
  parseColor,
  preserveAchromatic,
} from "./color.js";
import type { ColorChannels, ColorFormat } from "./types.js";

/** Observable HSB color. Channels are stored unrounded. */
export class ColorState {
  private _channels: ColorChannels = { ...DEFAULT_CHANNELS };
  private _listeners = new Set<() => void>();

  get channels(): ColorChannels {
    return { ...this._channels };
  }

  /** Merges, clamps and notifies. Non-finite channels are ignored. Returns true when changed. */
  set(partial: Partial<ColorChannels>): boolean {
    const merged = this.channels;
    for (const key of ["h", "s", "b", "a"] as const) {
      const channel = partial[key];
      if (channel !== undefined && Number.isFinite(channel)) merged[key] = channel;
    }

    const next = clampChannels(merged);
    if (channelsEqual(next, this._channels)) return false;
    this._channels = next;
    this.notify();
    return true;
  }

  /** `format` identifies the current serialized value, which is a no-op to preserve precision. */
  setFromString(value: string, format: ColorFormat): boolean {
    if (value === formatColor(this._channels, format)) return false;
    const next = this.resolve(value);
    return next !== null && this.set(next);
  }

  /**
   * Channels that a color string would set, without setting them: grays keep the current hue, and
   * black also the saturation. Null when the string is not a color.
   */
  resolve(value: string): ColorChannels | null {
    const parsed = parseColor(value);
    return parsed && preserveAchromatic(parsed, this._channels);
  }

  subscribe(listener: () => void): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  }

  notify(): void {
    for (const listener of this._listeners) listener();
  }
}
