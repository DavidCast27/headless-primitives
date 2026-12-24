/**
 * Headless Callout Primitive
 *
 * Inline message region that lives in the document flow.
 * Visibility is driven exclusively by data-state — no inline styles.
 */
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { CalloutLive, CalloutSeverity } from "./types.js";

const GENERATED_ATTR = "data-hp-generated";
const DEFAULT_LABEL = "Dismiss";

/** Any letter or digit names a button, except a lone "x" drawn as a close glyph. */
const HAS_NAME = /^(?!\s*x\s*$).*[\p{L}\p{N}]/isu;

/** Naming attributes; a change in any of them can add or withdraw the default label. */
const NAME_ATTRS = ["aria-label", "aria-labelledby", "aria-hidden", "hidden", "title", "alt"];

/** Content that never contributes to a name. An SVG `desc` is a description, not a name. */
const UNNAMED = '[aria-hidden="true"], [hidden], desc, metadata, script, style';

/** Text that content contributes to a name: skips hidden nodes, reads alternatives. */
function contentName(node: Node): string {
  if (node instanceof Text) return node.data;
  if (!(node instanceof Element) || node.matches(UNNAMED)) return "";
  return (
    node.getAttribute("aria-label") ||
    node.getAttribute("alt") ||
    Array.from(node.childNodes, contentName).join("")
  );
}

@customElement("hp-callout")
export class HeadlessCallout extends HeadlessElement {
  private _severity: CalloutSeverity = "info";
  private _live: CalloutLive = "polite";
  private _dismissible = false;
  /** The role this element set itself. Any other role belongs to the consumer. */
  private _ownRole: string | null | undefined;
  private _observer = new MutationObserver(() => this._syncDismiss());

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
    if (this._ownRole === undefined) {
      // A clone carries the role its original set, and must keep updating it.
      const cloned = this.hasAttribute("data-hp-component");
      this._ownRole = cloned ? this._liveRole : null;
    }
    this.setAttribute("data-hp-component", "callout");
    if (!this.hasAttribute("data-state")) this.setAttribute("data-state", "open");
    this.addEventListener("click", this._onClick);
    // characterData: frameworks insert empty text nodes and fill them in later.
    this._observer.observe(this, { childList: true, characterData: true, subtree: true });
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onClick);
    this._observer.disconnect();
  }

  /** @internal Also called by hp-callout-dismiss when it connects. */
  _sync() {
    if (!this.isConnected) return;

    this.setAttribute("data-severity", this._severity);
    this._syncLiveRegion();
    this._syncDismiss();
  }

  private get _liveRole() {
    if (this._live === "off") return null;
    const urgent =
      this._live === "assertive" && (this._severity === "error" || this._severity === "warning");
    return urgent ? "alert" : "status";
  }

  private _syncLiveRegion() {
    const role = this._liveRole;
    const politeness = { alert: "assertive", status: "polite" } as const;
    this.setAttribute("aria-live", role ? politeness[role] : "off");

    const current = this.getAttribute("role");
    if (current !== null && current !== this._ownRole) return;
    if (role) this.setAttribute("role", role);
    else this.removeAttribute("role");
    this._ownRole = role;
  }

  /** Dismiss buttons belonging to this callout, excluding those of nested callouts. */
  private get _dismissButtons() {
    return Array.from(this.querySelectorAll<HTMLElement>("hp-callout-dismiss")).filter(
      (button) => button.closest("hp-callout") === this,
    );
  }

  /** Runs on every child change, so it must mutate the DOM only when something is off. */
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
      // Content added after the button was generated must stay before it.
      const focused = document.activeElement === generated;
      this.append(generated);
      if (focused) generated.focus();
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
  private _observer = new MutationObserver(() => this._syncLabel());

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "callout-dismiss");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._onKeyDown);
    // Attributes and content may arrive or change after the element connects.
    this._observer.observe(this, {
      attributeFilter: NAME_ATTRS,
      childList: true,
      characterData: true,
      subtree: true,
    });
    this._syncLabel();
    this.closest<HeadlessCallout>("hp-callout")?._sync?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._onKeyDown);
    this._observer.disconnect();
  }

  /** Names the button only while neither the consumer nor its content does. */
  private _syncLabel() {
    const named =
      Boolean(this.getAttribute("aria-labelledby")?.trim()) ||
      Boolean(this.getAttribute("title")?.trim()) ||
      HAS_NAME.test(Array.from(this.childNodes, contentName).join(""));
    const label = this.getAttribute("aria-label");

    if (named) {
      if (this._hasDefaultLabel && label === DEFAULT_LABEL) this.removeAttribute("aria-label");
      this._hasDefaultLabel = false;
    } else if (label === null) {
      this.setAttribute("aria-label", DEFAULT_LABEL);
      this._hasDefaultLabel = true;
    }
  }

  private _onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.click();
    }
  };
}
