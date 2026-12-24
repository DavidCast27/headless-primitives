import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { SkeletonShape } from "./types.js";

// Unlike Lit's Boolean converter, the literal string "false" means false.
const loadingConverter = {
  fromAttribute: (value: string | null) => value !== "false",
  toAttribute: (value: boolean) => String(value),
};

@customElement("hp-skeleton")
export class HeadlessSkeleton extends HeadlessElement {
  private _loading = true;

  @property({ reflect: true, converter: loadingConverter })
  get loading(): boolean {
    return this._loading;
  }
  set loading(value: boolean) {
    // Frameworks may bind the string "false" as a property.
    this._loading = value !== false && (value as unknown) !== "false";
    this._sync();
  }

  private _as: SkeletonShape | undefined;

  @property({ type: String, reflect: true })
  get as(): SkeletonShape | undefined {
    return this._as;
  }
  set as(value: SkeletonShape | undefined) {
    this._as = value ?? undefined;
    if (this._as === undefined) this.removeAttribute("as");
    else if (this.getAttribute("as") !== this._as) this.setAttribute("as", this._as);
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "skeleton");
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  private _sync() {
    const loading = String(this._loading);
    // Guarded: writing the attribute re-enters the setter.
    if (this.getAttribute("loading") !== loading) this.setAttribute("loading", loading);
    this.setAttribute("data-state", this._loading ? "loading" : "loaded");
    this.setAttribute("aria-busy", loading);
  }
}
