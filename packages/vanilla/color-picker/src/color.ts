import type { ColorChannels, ColorFormat } from "./types.js";

const FORMATS: readonly unknown[] = ["hex", "rgb", "hsl"] satisfies ColorFormat[];

export const DEFAULT_CHANNELS: Readonly<ColorChannels> = Object.freeze({
  h: 0,
  s: 0,
  b: 0,
  a: 1,
});

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const FUNCTIONAL = /^(rgb|hsl)a?\((.*)\)$/i;
const NUMBER = /^[+-]?(\d+(\.\d+)?|\.\d+)(e[+-]?\d+)?$/i;

export const isColorFormat = (value: unknown): value is ColorFormat => FORMATS.includes(value);

const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max);

function parseNumber(token: string): number | null {
  const value = NUMBER.test(token) ? Number(token) : Number.NaN;
  return Number.isFinite(value) ? value : null;
}

function parsePercentage(token: string): number | null {
  return token.endsWith("%") ? parseNumber(token.slice(0, -1)) : null;
}

function parseAlpha(token: string): number | null {
  const percentage = parsePercentage(token);
  const value = percentage === null ? parseNumber(token) : percentage / 100;
  return value === null ? null : clamp(value, 1);
}

/** Splits a functional notation body into three components and an optional alpha. */
function splitArguments(body: string): string[] | null {
  if (body.includes(",")) {
    const parts = body.split(",").map((part) => part.trim());
    return parts.length === 3 || parts.length === 4 ? parts : null;
  }
  const [main, alpha, ...rest] = body.split("/").map((part) => part.trim());
  const parts = main.split(/\s+/);
  if (parts.length !== 3 || rest.length > 0) return null;
  return alpha === undefined ? parts : [...parts, alpha];
}

function rgbToChannels(r: number, g: number, b: number, a: number): ColorChannels {
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  let sector = 0;
  if (delta !== 0) {
    if (max === r) sector = ((g - b) / delta + 6) % 6;
    else if (max === g) sector = (b - r) / delta + 2;
    else sector = (r - g) / delta + 4;
  }
  return { h: sector * 60, s: max === 0 ? 0 : (delta / max) * 100, b: (max / 255) * 100, a };
}

function channelsToRgb({ h, s, b }: ColorChannels): number[] {
  return [5, 3, 1].map((offset) => {
    const k = (offset + h / 60) % 6;
    return (b / 100) * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  });
}

function parseHex(digits: string): ColorChannels {
  const full = digits.length <= 4 ? digits.replace(/./g, "$&$&") : digits;
  const [r, g, b, a = 255] = full.match(/../g)!.map((pair) => Number.parseInt(pair, 16));
  return rgbToChannels(r, g, b, a / 255);
}

function parseRgb(tokens: string[], alpha: number): ColorChannels | null {
  // Components are all numbers or all percentages, never a mix.
  const percentages = tokens.every((token) => token.endsWith("%"));
  const [r, g, b] = tokens.map((token) => {
    if (!percentages) return parseNumber(token);
    const percentage = parsePercentage(token);
    return percentage === null ? null : (percentage * 255) / 100;
  });
  if (r === null || g === null || b === null) return null;
  return rgbToChannels(clamp(r, 255), clamp(g, 255), clamp(b, 255), alpha);
}

function parseHsl(tokens: string[], alpha: number): ColorChannels | null {
  const hue = parseNumber(tokens[0].replace(/deg$/i, ""));
  const saturation = parsePercentage(tokens[1]);
  const lightness = parsePercentage(tokens[2]);
  if (hue === null || saturation === null || lightness === null) return null;

  const s = clamp(saturation, 100) / 100;
  const l = clamp(lightness, 100) / 100;
  const value = l + s * Math.min(l, 1 - l);
  return {
    h: ((hue % 360) + 360) % 360,
    s: value === 0 ? 0 : 2 * (1 - l / value) * 100,
    b: value * 100,
    a: alpha,
  };
}

/** Format whose notation a color string uses. Meaningful only for strings that parse. */
export function notationOf(input: string): ColorFormat {
  const functional = FUNCTIONAL.exec(input.trim());
  return functional ? (functional[1].toLowerCase() as ColorFormat) : "hex";
}

/** Parses hex, rgb() or hsl() notation. Returns null for anything else. */
export function parseColor(input: string): ColorChannels | null {
  const text = input.trim();

  const hex = HEX.exec(text);
  if (hex) return parseHex(hex[1]);

  const functional = FUNCTIONAL.exec(text);
  if (!functional) return null;

  const parts = splitArguments(functional[2]);
  if (!parts) return null;

  const [first, second, third, alphaToken] = parts;
  const alpha = alphaToken === undefined ? 1 : parseAlpha(alphaToken);
  if (alpha === null) return null;

  const parse = functional[1].toLowerCase() === "rgb" ? parseRgb : parseHsl;
  return parse([first, second, third], alpha);
}

function toHsl({ h, s, b }: ColorChannels): string {
  const value = b / 100;
  const l = value * (1 - s / 200);
  const saturation = l === 0 || l === 1 ? 0 : (value - l) / Math.min(l, 1 - l);
  return `${Math.round(h) % 360} ${Math.round(saturation * 100)}% ${Math.round(l * 100)}%`;
}

/** Serializes channels. Alpha is appended only when it is not exactly 1. */
export function formatColor(c: ColorChannels, format: ColorFormat): string {
  const opaque = c.a === 1;

  if (format === "hex") {
    const bytes = channelsToRgb(c);
    if (!opaque) bytes.push(c.a * 255);
    return `#${bytes.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  }

  const body = format === "rgb" ? channelsToRgb(c).map(Math.round).join(" ") : toHsl(c);
  return `${format}(${body}${opaque ? "" : ` / ${Math.round(c.a * 100) / 100}`})`;
}

export function clampChannels(c: ColorChannels): ColorChannels {
  return { h: clamp(c.h, 360), s: clamp(c.s, 100), b: clamp(c.b, 100), a: clamp(c.a, 1) };
}

export function channelsEqual(a: ColorChannels, b: ColorChannels): boolean {
  return a.h === b.h && a.s === b.s && a.b === b.b && a.a === b.a;
}

/** Compares what 8-bit colors can represent, alpha included, instead of exact channels. */
export function isSameHex(a: ColorChannels, b: ColorChannels): boolean {
  return formatColor(a, "hex") === formatColor(b, "hex");
}

/** Keeps the previous hue for grays, and the previous hue and saturation for black. */
export function preserveAchromatic(next: ColorChannels, previous: ColorChannels): ColorChannels {
  if (next.b === 0) return { ...next, h: previous.h, s: previous.s };
  if (next.s === 0) return { ...next, h: previous.h };
  return next;
}
