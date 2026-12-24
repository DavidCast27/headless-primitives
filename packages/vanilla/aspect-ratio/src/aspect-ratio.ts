import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { AspectRatioValue } from "./types";

const DEFAULT_RATIO = "1/1";
const RATIO_PATTERN = /^\s*(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)\s*$/;

const isPositive = (value: number) => Number.isFinite(value) && value > 0;

const isValidRatio = (value: unknown): value is AspectRatioValue => {
  const match = typeof value === "string" ? RATIO_PATTERN.exec(value) : null;
  return match !== null && isPositive(Number(match[1])) && isPositive(Number(match[2]));
};

@customElement("hp-aspect-ratio")
export class HeadlessAspectRatio extends HeadlessElement {
  private _ratio: AspectRatioValue = DEFAULT_RATIO;

  @property({ type: String, reflect: true })
  get ratio(): AspectRatioValue {
    return this._ratio;
  }
  set ratio(value: AspectRatioValue) {
    this._ratio = isValidRatio(value) ? value : DEFAULT_RATIO;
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
    this.style.aspectRatio = this._ratio;
  }
}
