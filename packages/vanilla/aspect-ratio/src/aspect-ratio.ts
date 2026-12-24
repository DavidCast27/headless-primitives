import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { AspectRatioValue } from "./types.js";

const DEFAULT_RATIO = "1/1";
const RATIO_PATTERN = /^\s*(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)\s*$/;

const isPositive = (value: number) => Number.isFinite(value) && value > 0;

/**
 * Returns the value as CSS should receive it, or null when invalid. Rebuilt from the
 * captured numbers because `\s` matches characters CSS does not treat as whitespace.
 */
const toCssRatio = (value: unknown): string | null => {
  const match = typeof value === "string" ? RATIO_PATTERN.exec(value) : null;
  if (!match) return null;
  const [, width, height] = match;
  return isPositive(Number(width)) && isPositive(Number(height)) ? `${width}/${height}` : null;
};

@customElement("hp-aspect-ratio")
export class HeadlessAspectRatio extends HeadlessElement {
  private _ratio: AspectRatioValue = DEFAULT_RATIO;

  @property({ type: String, reflect: true })
  get ratio(): AspectRatioValue {
    return this._ratio;
  }
  set ratio(value: AspectRatioValue) {
    this._ratio = toCssRatio(value) === null ? DEFAULT_RATIO : value;
    this.setAttribute("ratio", this._ratio);
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "aspect-ratio");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    this.style.aspectRatio = toCssRatio(this._ratio) ?? DEFAULT_RATIO;
  }
}
