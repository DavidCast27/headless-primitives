import { customElement, HeadlessElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { MeterRange } from "./types.js";

/** Returns a finite number, or undefined when the input cannot be parsed. */
function parseNumber(input: unknown): number | undefined {
  const parsed = typeof input === "number" ? input : Number.parseFloat(String(input));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Headless Meter Primitive
 *
 * A scalar measurement within a known range. Boundaries are resolved like the
 * native HTML <meter> element, except that `max` defaults to 100.
 */
@customElement("hp-meter")
export class HeadlessMeter extends HeadlessElement {
  private _value = 0;
  private _min = 0;
  private _max = 100;
  private _low?: number;
  private _high?: number;
  private _optimum?: number;

  @property()
  get value(): number {
    return this._value;
  }
  set value(v: number) {
    this._value = parseNumber(v) ?? 0;
    this._sync();
  }

  @property()
  get min(): number {
    return this._min;
  }
  set min(v: number) {
    this._min = parseNumber(v) ?? 0;
    this._sync();
  }

  @property()
  get max(): number {
    return this._max;
  }
  set max(v: number) {
    this._max = parseNumber(v) ?? 100;
    this._sync();
  }

  @property()
  get low(): number | undefined {
    return this._low;
  }
  set low(v: number | undefined) {
    this._low = parseNumber(v);
    this._sync();
  }

  @property()
  get high(): number | undefined {
    return this._high;
  }
  set high(v: number | undefined) {
    this._high = parseNumber(v);
    this._sync();
  }

  @property()
  get optimum(): number | undefined {
    return this._optimum;
  }
  set optimum(v: number | undefined) {
    this._optimum = parseNumber(v);
    this._sync();
  }

  /** Position of the clamped value within the range, from 0 to 100. */
  get percentage(): number {
    const { min, max, value } = this._resolve();
    return max > min ? ((value - min) / (max - min)) * 100 : 0;
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "meter");
    if (!this.hasAttribute("role")) this.setAttribute("role", "meter");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  // The evaluation order follows the HTML <meter> algorithm: each boundary
  // depends on the ones resolved before it.
  private _resolve() {
    const min = this._min;
    const max = Math.max(this._max, min);
    const value = clamp(this._value, min, max);
    const low = clamp(this._low ?? min, min, max);
    const high = clamp(this._high ?? max, low, max);
    const optimum = clamp(this._optimum ?? (min + max) / 2, min, max);
    return { min, max, value, low, high, optimum };
  }

  private _range(): MeterRange {
    const { value, low, high, optimum } = this._resolve();

    if (optimum < low) {
      if (value <= low) return "optimum";
      return value <= high ? "sub-optimum" : "even-less-good";
    }
    if (optimum > high) {
      if (value >= high) return "optimum";
      return value >= low ? "sub-optimum" : "even-less-good";
    }
    return value >= low && value <= high ? "optimum" : "sub-optimum";
  }

  private _sync() {
    const { min, max, value } = this._resolve();
    this.setAttribute("aria-valuemin", String(min));
    this.setAttribute("aria-valuemax", String(max));
    this.setAttribute("aria-valuenow", String(value));
    this.setAttribute("data-range", this._range());
    this.style.setProperty("--hp-meter-percentage", `${this.percentage}%`);
  }
}

@customElement("hp-meter-track")
export class HeadlessMeterTrack extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "meter-track");
  }
}

@customElement("hp-meter-fill")
export class HeadlessMeterFill extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "meter-fill");
  }
}
