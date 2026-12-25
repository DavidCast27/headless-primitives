import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { AvatarState } from "./types.js";

@customElement("hp-avatar")
export class HeadlessAvatar extends HeadlessElement {
  @property({ type: Number, reflect: true, useDefault: true }) delay = 0;
  @property({ reflect: true, useDefault: true, attribute: "data-state" }) state: AvatarState =
    "loading";

  private _delayTimeout: number | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "avatar");
    if (!this.hasAttribute("role")) this.setAttribute("role", "img");
    // Set initial data-state synchronously (reflect doesn't run until Lit's async cycle)
    this.setAttribute("data-state", this.state || "loading");

    if (this.delay > 0) {
      this.style.setProperty("--hp-avatar-fallback-opacity", "0");
      this._delayTimeout = window.setTimeout(() => {
        if (this.state === "loading") {
          this.style.setProperty("--hp-avatar-fallback-opacity", "1");
        }
      }, this.delay);
    } else {
      this.style.setProperty("--hp-avatar-fallback-opacity", "1");
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._delayTimeout) clearTimeout(this._delayTimeout);
  }

  setImageStatus(status: "loaded" | "error") {
    this.state = status;
    // Sync attribute immediately — don't wait for Lit's async cycle
    this.setAttribute("data-state", status);
    if (status === "loaded") {
      this.style.setProperty("--hp-avatar-fallback-opacity", "0");
    }
    this.emit("state-change", { state: this.state });
  }
}

@customElement("hp-avatar-image")
export class HeadlessAvatarImage extends HeadlessElement {
  private _src = "";
  private _alt = "";
  private _img: HTMLImageElement | null = null;

  @property({ type: String, reflect: true, useDefault: true })
  get src(): string {
    return this._src;
  }
  set src(v: string) {
    this._src = v ?? "";
    if (this._img) this._img.src = this._src;
  }

  @property({ type: String, reflect: true, useDefault: true })
  get alt(): string {
    return this._alt;
  }
  set alt(v: string) {
    this._alt = v ?? "";
    if (this._img) this._img.alt = this._alt;
  }

  connectedCallback() {
    super.connectedCallback();
    this._render();
  }

  private _render() {
    if (this._img) return;
    this._img = document.createElement("img");
    this._img.src = this.src;
    this._img.alt = this.alt;
    this._img.style.cssText = "width:100%;height:100%;object-fit:cover";
    this._img.addEventListener("load", () => this._notifyParent("loaded"), {
      signal: this.signal,
    });
    this._img.addEventListener("error", () => this._notifyParent("error"), {
      signal: this.signal,
    });
    this.appendChild(this._img);
  }

  private _notifyParent(status: "loaded" | "error") {
    const parent = this.closest("hp-avatar") as HeadlessAvatar;
    parent?.setImageStatus(status);
  }
}

@customElement("hp-avatar-fallback")
export class HeadlessAvatarFallback extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "avatar-fallback");
  }
}
