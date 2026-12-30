import { customElement, property } from "lit/decorators.js";
import { HeadlessElement } from "@headless-primitives/utils";

/**
 * `value` as a number, or null when it is not one. React clears a property with null or
 * undefined, and frameworks assign the text of a static attribute. A blank string is not a
 * number: `Number("")` is 0.
 */
function toNumber(value: unknown): number | null {
  const number = typeof value === "string" && value.trim() === "" ? NaN : Number(value ?? NaN);
  return Number.isFinite(number) ? number : null;
}

/** Like `toNumber`, but an infinite value is one: the end of the range. */
function toValue(value: unknown): number | null {
  const infinite = typeof value === "string" ? Number(value) : value;
  return infinite === Infinity || infinite === -Infinity ? infinite : toNumber(value);
}

/**
 * Headless Progress Primitive
 *
 * Uses @property for attribute observation and public API surface.
 * DOM sync (aria-*, CSS vars) runs synchronously via _sync() called from
 * each setter — required because happy-dom does not execute Lit's async
 * reactive update cycle (updated/willUpdate never fire in tests).
 */
@customElement("hp-progress")
export class HeadlessProgress extends HeadlessElement {
  private _value: number | null = null;
  private _min = 0;
  private _max = 100;
  // The attribute that _mirror() is writing.
  private _mirroring: string | null = null;

  // @property keeps attribute → property reflection working in real browsers
  @property({ type: Number })
  get value(): number | null {
    return this._value;
  }
  set value(v: number | null) {
    this._value = toValue(v);
    this._mirror("value", this._value);
    this._sync();
  }

  @property({ type: Number })
  get min(): number {
    return this._min;
  }
  set min(v: number) {
    this._min = toNumber(v) ?? 0;
    this._sync();
  }

  @property({ type: Number })
  get max(): number {
    return this._max;
  }
  set max(v: number) {
    const max = toNumber(v);
    this._max = max ?? 100;
    this._mirror("max", max);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "progress");
    if (!this.hasAttribute("role")) this.setAttribute("role", "progressbar");
    this._sync();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    // The property already has what _mirror() writes.
    if (name === this._mirroring) return;
    // An empty attribute is not a number, but Lit reads it as 0.
    super.attributeChangedCallback(name, old, next === "" ? null : next);
  }

  /**
   * Keeps the attribute in step with a property whose default is not 0. Vue clears a bound
   * number by assigning 0 and then removing the attribute: the removal is what tells that 0
   * from a real one, so it has to find an attribute. Text that already holds the number stays.
   */
  private _mirror(name: "value" | "max", value: number | null) {
    const read = name === "value" ? toValue : toNumber;
    if (read(this.getAttribute(name)) === value) return;
    this._mirroring = name;
    if (value === null) this.removeAttribute(name);
    else this.setAttribute(name, String(value));
    this._mirroring = null;
  }

  private _sync() {
    this.setAttribute("aria-valuemin", String(this._min));
    this.setAttribute("aria-valuemax", String(this._max));

    if (this._value !== null) {
      // An infinite value is announced as the end of the range, which is a number.
      const now = Number.isFinite(this._value) ? this._value : this._clamp(this._value);
      this.setAttribute("aria-valuenow", String(now));
      this.setAttribute("data-state", "determinate");
      this.style.setProperty("--hp-progress-percentage", `${this.percentage}%`);
    } else {
      this.removeAttribute("aria-valuenow");
      this.setAttribute("data-state", "indeterminate");
      this.style.setProperty("--hp-progress-percentage", "");
    }
  }

  get percentage(): number {
    if (this._value === null) return 0;
    const range = this._max - this._min;
    if (range <= 0) return 0;
    return ((this._clamp(this._value) - this._min) / range) * 100;
  }

  private _clamp(value: number): number {
    return Math.min(Math.max(value, this._min), this._max);
  }

  setValue(val: number | null) {
    this.value = val;
  }
}
