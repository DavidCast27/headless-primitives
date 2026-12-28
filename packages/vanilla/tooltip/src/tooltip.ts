/**
 * Headless Tooltip Primitive
 *
 * Accessible floating label shown on hover/focus.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility driven by data-state + base.css [data-hp-tooltip-content].
 */
import { HeadlessElement, customElement, syncTriggerTabindex } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-tooltip")
export class HeadlessTooltip extends HeadlessElement {
  /** Delay in ms before showing the tooltip on hover. */
  @property({ type: Number, attribute: "show-delay" }) showDelay = 300;
  /** Delay in ms before hiding the tooltip after hover/blur. */
  @property({ type: Number, attribute: "hide-delay" }) hideDelay = 150;

  private _isVisible = false;
  private _showTimeout: number | null = null;
  private _hideTimeout: number | null = null;
  // Cache trigger ref so disconnectedCallback can safely remove listeners
  private _triggerEl: HTMLElement | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip");
    // Sync attach for tests (children already connected when parent fires connectedCallback
    // if they were appended before the parent was inserted into the document)
    this._attachTriggerListeners();
    // Double rAF covers VitePress/SSR hydration where children may arrive later
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this._attachTriggerListeners());
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._clearTimeouts();
    document.removeEventListener("keydown", this._handleDocumentKeyDown, true);
    this._triggerEl = null;
  }

  private _attachTriggerListeners() {
    const trigger = this.querySelector<HTMLElement>("hp-tooltip-trigger");
    if (!trigger || this._triggerEl === trigger) return; // already wired
    this._triggerEl = trigger;
    const opts = { signal: this.signal };
    trigger.addEventListener("mouseenter", this._handleMouseEnter, opts);
    trigger.addEventListener("mouseleave", this._handleMouseLeave, opts);
    // focus and blur do not bubble. Taken on capture, the trigger also sees them for the
    // elements inside it, such as a wrapped button.
    const focusOpts = { ...opts, capture: true };
    trigger.addEventListener("focus", this._handleFocus, focusOpts);
    trigger.addEventListener("blur", this._handleBlur, focusOpts);
  }

  private get _content() {
    return this.querySelector<HTMLElement>("hp-tooltip-content");
  }

  private _clearTimeouts() {
    if (this._showTimeout) {
      clearTimeout(this._showTimeout);
      this._showTimeout = null;
    }
    if (this._hideTimeout) {
      clearTimeout(this._hideTimeout);
      this._hideTimeout = null;
    }
  }

  private get _isTriggerDisabled() {
    return Boolean((this._triggerEl as HeadlessTooltipTrigger | null)?.disabled);
  }

  /** Focus that moves between the trigger and the elements inside it neither shows nor hides. */
  private _staysInTrigger(event: FocusEvent) {
    const other = event.relatedTarget;
    return other instanceof Node && Boolean(this._triggerEl?.contains(other));
  }

  private _handleMouseEnter = () => {
    if (this._isTriggerDisabled) return;
    this._clearTimeouts();
    this._showTimeout = window.setTimeout(() => {
      // It may have been disabled during the delay
      if (!this._isTriggerDisabled) this._show();
    }, this.showDelay);
  };

  private _handleMouseLeave = () => {
    this._clearTimeouts();
    this._hideTimeout = window.setTimeout(() => this._hide(), this.hideDelay);
  };

  private _handleFocus = (event: FocusEvent) => {
    if (this._staysInTrigger(event)) return;
    if (this._isTriggerDisabled) return;
    this._clearTimeouts();
    this._show();
  };

  private _handleBlur = (event: FocusEvent) => {
    if (this._staysInTrigger(event)) return;
    this._clearTimeouts();
    this._hideTimeout = window.setTimeout(() => this._hide(), this.hideDelay);
  };

  /** Whether the trigger is on screen. Without `checkVisibility`, it is taken to be. */
  private get _isTriggerRendered() {
    return this._triggerEl?.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;
  }

  /**
   * Escape closes the tooltip from wherever focus is: a tooltip shown by hover has none.
   * Taken on capture and consumed, so that the same key press does not also close a
   * dialog, drawer or popover around the trigger.
   */
  private _handleDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.isComposing) return;
    // A container can hide the trigger while the tooltip is still open: the hide is
    // pending, or no mouseleave came. Nothing is on screen to dismiss, so the key is not used.
    if (this._isTriggerRendered) {
      event.preventDefault();
      event.stopPropagation();
    }
    this._clearTimeouts();
    this._hide();
  };

  private _show() {
    if (this._isVisible) return;
    this._isVisible = true;
    document.addEventListener("keydown", this._handleDocumentKeyDown, true);
    const content = this._content;
    if (content) {
      content.removeAttribute("data-hp-unopened");
      content.setAttribute("data-state", "open");
      content.setAttribute("aria-hidden", "false");
    }
    if (this._triggerEl && content?.id) {
      this._triggerEl.setAttribute("aria-describedby", content.id);
    }
    this.emit("open");
  }

  private _hide() {
    if (!this._isVisible) return;
    this._isVisible = false;
    document.removeEventListener("keydown", this._handleDocumentKeyDown, true);
    const content = this._content;
    if (content) {
      content.setAttribute("data-state", "closed");
      content.setAttribute("aria-hidden", "true");
    }
    this._triggerEl?.removeAttribute("aria-describedby");
    this.emit("close");
  }

  /** Public API */
  show() {
    this._show();
  }
  hide() {
    this._hide();
  }
}

@customElement("hp-tooltip-trigger")
export class HeadlessTooltipTrigger extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip-trigger");
    if (!this.hasAttribute("tabindex") && !this.disabled) {
      this.setAttribute("tabindex", "0");
    }
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) syncTriggerTabindex(this, true);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name !== "disabled" || (old === null) === (next === null)) return;
    if (next !== null) {
      this.setAttribute("aria-disabled", "true");
    } else {
      this.removeAttribute("aria-disabled");
    }
    syncTriggerTabindex(this, next !== null);
  }
}

@customElement("hp-tooltip-content")
export class HeadlessTooltipContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip-content");
    this.setAttribute("data-hp-tooltip-content", "");
    this.setAttribute("role", "tooltip");
    this.setAttribute("data-state", "closed");
    // Tells base.css that there is no exit animation to wait for
    this.setAttribute("data-hp-unopened", "");
    this.setAttribute("aria-hidden", "true");
    if (!this.id) this.id = `hp-tooltip-${this.hpId}`;
  }
}
