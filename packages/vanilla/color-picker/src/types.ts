export type ColorFormat = "hex" | "rgb" | "hsl";

export type ColorChannel = "hue" | "saturation" | "brightness" | "alpha";

/** HSB color: hue 0-360, saturation 0-100, brightness 0-100, alpha 0-1. */
export interface ColorChannels {
  h: number;
  s: number;
  b: number;
  a: number;
}

export interface ColorChangeDetail {
  value: string;
  format: ColorFormat;
  channels: ColorChannels;
}

export interface ColorSelectDetail {
  value: string;
}
