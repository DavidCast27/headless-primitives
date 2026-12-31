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

    this._startFallback();
  }

  private _startFallback() {
    if (this._delayTimeout) clearTimeout(this._delayTimeout);
    // An avatar that is moved after its image loaded or failed has nothing to wait for.
    if (this.delay > 0 && this.state === "loading") {
      this._showFallback(false);
      this._delayTimeout = window.setTimeout(() => {
        if (this.state === "loading") this._showFallback(true);
      }, this.delay);
    } else {
      this._showFallback(this.state !== "loaded");
    }
  }

  /** For `hp-avatar-image`: a copy brings the state of the original, but its image loads again. */
  private _restartLoading() {
    this.state = "loading";
    this.setAttribute("data-state", "loading");
    this._startFallback();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    if (this._delayTimeout) clearTimeout(this._delayTimeout);
  }

  setImageStatus(status: "loaded" | "error") {
    this.state = status;
    // Sync attribute immediately — don't wait for Lit's async cycle
    this.setAttribute("data-state", status);
    this._showFallback(status !== "loaded");
    this.emit("state-change", { state: this.state });
  }

  private _showFallback(visible: boolean) {
    this.style.setProperty("--hp-avatar-fallback-opacity", visible ? "1" : "0");
  }
}

/** Tells the generated image from one that the author wrote, also in a clone. */
const IMAGE_ATTRIBUTE = "data-hp-avatar-img";

@customElement("hp-avatar-image")
export class HeadlessAvatarImage extends HeadlessElement {
  private _src = "";
  private _alt = "";
  private _img: HTMLImageElement | null = null;
  // How the image ended, or null while it loads.
  private _status: "loaded" | "error" | null = null;
  // The avatar that knows the status of the image.
  private _notified: HeadlessAvatar | null = null;

  @property({ type: String, reflect: true, useDefault: true })
  get src(): string {
    return this._src;
  }
  set src(v: string) {
    this._src = v ?? "";
    if (this._img) this._load(this._img);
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
    // The image may have finished while this element was outside of this avatar.
    this._notifyParent();
  }

  /** Uses the image that is already here, or creates it. A clone brings a copy without listeners. */
  private _render() {
    const found = this.querySelector<HTMLImageElement>(`img[${IMAGE_ATTRIBUTE}]`);
    if (found && found === this._img) return;
    this._img = found ?? this._createImage();
    // They stay while the element is out of the document, where the image goes on loading.
    this._img.addEventListener("load", () => this._finish("loaded"));
    this._img.addEventListener("error", () => this._finish("error"));
    this._img.alt = this.alt;
    // Also in a clone: its image may have finished before it had the listeners.
    this._load(this._img);
    if (!found) this.appendChild(this._img);
    // A cached image is ready at once. Its event comes next, and the fallback must not flash.
    else if (!found.complete) this.closest<HeadlessAvatar>("hp-avatar")?.["_restartLoading"]();
  }

  private _createImage(): HTMLImageElement {
    const img = document.createElement("img");
    img.setAttribute(IMAGE_ATTRIBUTE, "");
    img.style.cssText = "width:100%;height:100%;object-fit:cover";
    return img;
  }

  private _load(img: HTMLImageElement) {
    this._status = null;
    this._notified = null;
    img.src = this._src;
  }

  private _finish(status: "loaded" | "error") {
    this._status = status;
    this._notified = null;
    this._notifyParent();
  }

  private _notifyParent() {
    const avatar = this.closest<HeadlessAvatar>("hp-avatar");
    if (!this._status || !avatar || avatar === this._notified) return;
    this._notified = avatar;
    avatar.setImageStatus(this._status);
  }
}

@customElement("hp-avatar-fallback")
export class HeadlessAvatarFallback extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "avatar-fallback");
  }
}
