/**
 * Headless Callout Primitive
 *
 * Inline message region that lives in the document flow.
 * Visibility is driven exclusively by data-state — no inline styles.
 */
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { CalloutLive, CalloutSeverity } from "./types";

const GENERATED_ATTR = "data-hp-generated";
const DEFAULT_LABEL = "Dismiss";

/** At least two consecutive letters or digits: a word, not a glyph such as "×" or "X". */
const HAS_TEXT = /[\p{L}\p{N}]{2,}/u;

@customElement("hp-callout")
export class HeadlessCallout extends HeadlessElement {
  private _severity: CalloutSeverity = "info";
  private _live: CalloutLive = "polite";
  private _dismissible = false;

  @property({ type: String })
  get severity(): CalloutSeverity {
    return this._severity;
  }
  set severity(value: CalloutSeverity | null) {
    this._severity = value ?? "info";
    this._sync();
  }

  @property({ type: String })
  get live(): CalloutLive {
    return this._live;
  }
  set live(value: CalloutLive | null) {
    this._live = value ?? "polite";
    this._sync();
  }

  @property({ type: Boolean, reflect: true })
  get dismissible(): boolean {
    return this._dismissible;
  }
  set dismissible(value: boolean) {
    this._dismissible = value;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "callout");
    if (!this.hasAttribute("data-state")) this.setAttribute("data-state", "open");
    this.addEventListener("click", this._onClick);
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onClick);
  }

  /** @internal Also called by hp-callout-dismiss when it connects. */
  _sync() {
    if (!this.isConnected) return;

    this.setAttribute("data-severity", this._severity);
    this._syncLiveRegion();
    this._syncDismiss();
  }

  private _syncLiveRegion() {
    if (this._live === "off") {
      this.removeAttribute("role");
      this.setAttribute("aria-live", "off");
      return;
    }

    const urgent =
      this._live === "assertive" && (this._severity === "error" || this._severity === "warning");

    this.setAttribute("role", urgent ? "alert" : "status");
    this.setAttribute("aria-live", urgent ? "assertive" : "polite");
  }

  /** Dismiss buttons belonging to this callout, excluding those of nested callouts. */
  private get _dismissButtons() {
    return Array.from(this.querySelectorAll<HTMLElement>("hp-callout-dismiss")).filter(
      (button) => button.closest("hp-callout") === this,
    );
  }

  private _syncDismiss() {
    let buttons = this._dismissButtons;
    let generated = buttons.find((button) => button.hasAttribute(GENERATED_ATTR));

    if (generated && (!this._dismissible || buttons.length > 1)) {
      generated.remove();
      buttons = buttons.filter((button) => button !== generated);
      generated = undefined;
    }

    if (this._dismissible && buttons.length === 0) {
      generated = document.createElement("hp-callout-dismiss");
      generated.setAttribute(GENERATED_ATTR, "");
      generated.textContent = "×";
      buttons = [generated];
      this.append(generated);
    } else if (generated && this._hasContentAfter(generated)) {
      // Content parsed after the button was generated must stay before it.
      this.append(generated);
    }

    for (const button of buttons) {
      button.setAttribute("data-state", this._dismissible ? "open" : "closed");
      if (!this._dismissible) button.removeAttribute("tabindex");
      else if (!button.hasAttribute("tabindex")) button.setAttribute("tabindex", "0");
    }
  }

  private _hasContentAfter(node: Node) {
    for (let next = node.nextSibling; next; next = next.nextSibling) {
      if (next instanceof Element || (next instanceof Text && next.data.trim())) return true;
    }
    return false;
  }

  private _onClick = (event: Event) => {
    const button = (event.target as Element).closest("hp-callout-dismiss");
    if (!button || button.closest("hp-callout") !== this) return;
    if (!this._dismissible || this.getAttribute("data-state") === "closed") return;

    this.setAttribute("data-state", "closed");
    this.emit("dismiss");
  };
}

@customElement("hp-callout-title")
export class HeadlessCalloutTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "callout-title");
  }
}

@customElement("hp-callout-dismiss")
export class HeadlessCalloutDismiss extends HeadlessElement {
  private _hasDefaultLabel = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "callout-dismiss");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._onKeyDown);
    this._syncLabel();
    // Text content may be parsed after the element connects.
    requestAnimationFrame(() => this._syncLabel());
    this.closest<HeadlessCallout>("hp-callout")?._sync?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._onKeyDown);
  }

  /**
   * Adds a default name only when the consumer supplies none. Attributes and text
   * may arrive after the element connects, so the default is withdrawn if they do.
   */
  private _syncLabel() {
    const named = this.hasAttribute("aria-labelledby") || HAS_TEXT.test(this.textContent ?? "");
    const label = this.getAttribute("aria-label");

    if (named) {
      if (this._hasDefaultLabel && label === DEFAULT_LABEL) this.removeAttribute("aria-label");
      this._hasDefaultLabel = false;
      return;
    }

    if (label !== null) return;

    this.setAttribute("aria-label", DEFAULT_LABEL);
    this._hasDefaultLabel = true;
  }

  private _onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.click();
    }
  };
}
