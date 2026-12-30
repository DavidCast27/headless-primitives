/**
 * Headless Tooltip Primitive
 *
 * Accessible floating label shown on hover/focus.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility driven by data-state + base.css [data-hp-tooltip-content].
 */
import { HeadlessElement, customElement, syncTriggerTabindex } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/** Elements that are a tab stop on their own, or that the author made focusable or not. */
const FOCUSABLE =
  "a[href], area[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), " +
  "select:not([disabled]), textarea:not([disabled]), summary, iframe, audio[controls], " +
  "video[controls], [contenteditable]:not([contenteditable='false']), [tabindex]";

const describedBy = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);

function setDescribedBy(el: Element, ids: string[]) {
  if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
  else el.removeAttribute("aria-describedby");
}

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
  /** The element that got the id of the content in its aria-describedby. */
  private _described: { el: HTMLElement; id: string } | null = null;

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
    if (!this._staysInTrigger(event) && !this._isTriggerDisabled) {
      this._clearTimeouts();
      this._show();
    }
    // A tooltip that was already visible now describes the element that took the focus.
    this._syncDescription();
  };

  private _handleBlur = (event: FocusEvent) => {
    if (this._staysInTrigger(event)) return;
    this._clearTimeouts();
    this._hideTimeout = window.setTimeout(() => this._hide(), this.hideDelay);
  };

  /** The element with the focus, if it is the trigger or is inside it. */
  private get _focusedInTrigger(): HTMLElement | null {
    const focused = (this.getRootNode() as Document | ShadowRoot).activeElement;
    return focused instanceof HTMLElement && this._triggerEl?.contains(focused) ? focused : null;
  }

  /**
   * Points `aria-describedby` at the content from the element that a screen reader reads
   * with the tooltip: the one with the focus in the trigger, else the control that the
   * trigger wraps, else the trigger. Only the id of the content is added and removed, so
   * what the author wrote in the attribute stays.
   */
  private _syncDescription() {
    const trigger = this._triggerEl;
    const id = this._isVisible ? this._content?.id : undefined;
    const target =
      trigger && id
        ? (this._focusedInTrigger ?? trigger.querySelector<HTMLElement>(FOCUSABLE) ?? trigger)
        : null;

    const current = this._described;
    if (current && (current.el !== target || current.id !== id)) {
      setDescribedBy(
        current.el,
        describedBy(current.el).filter((other) => other !== current.id),
      );
      this._described = null;
    }
    if (!target || !id || this._described) return;
    const ids = describedBy(target);
    // A reference that the author wrote is not taken away on hide.
    if (ids.includes(id)) return;
    setDescribedBy(target, [...ids, id]);
    this._described = { el: target, id };
  }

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
    this._syncDescription();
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
    this._syncDescription();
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

  private _observer: MutationObserver | null = null;
  /** Whether the tabindex on the element is the one written here. */
  private _ownsTabindex = false;
  /** Whether the tabindex taken away while disabled was one of the author. */
  private _authorTabindexSaved = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip-trigger");
    this._syncTabindex();
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) this._leaveTabSequence();

    this._observer = new MutationObserver((records) => {
      this._readTabindexRecords(records);
      this._syncTabindex();
    });
    this._observer.observe(this, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["tabindex", "href", "disabled", "contenteditable", "controls", "type"],
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._readTabindexRecords();
    this._observer?.disconnect();
    this._observer = null;
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name !== "disabled" || (old === null) === (next === null)) return;
    if (next !== null) {
      this.setAttribute("aria-disabled", "true");
      this._leaveTabSequence();
    } else {
      this.removeAttribute("aria-disabled");
      this._enterTabSequence();
    }
  }

  /** A tabindex that anyone else writes on the trigger is theirs from then on. */
  private _readTabindexRecords(records = this._observer?.takeRecords() ?? []) {
    if (records.some((r) => r.target === this && r.attributeName === "tabindex")) {
      this._ownsTabindex = false;
    }
  }

  /**
   * A tab stop for the trigger only while it holds none, so that Tab stops once: on the
   * control inside it, which is also the element that the tooltip describes.
   */
  private _syncTabindex() {
    // The property and the attribute change at different times: either one counts.
    if (this.disabled || this.hasAttribute("disabled")) return;
    // The trigger only ever writes "0": any other value was written while it was detached.
    this._ownsTabindex &&= this.getAttribute("tabindex") === "0";
    if (this.hasAttribute("tabindex") && !this._ownsTabindex) return;
    const needed = !this.querySelector(FOCUSABLE);
    if (needed !== this.hasAttribute("tabindex")) {
      if (needed) this.setAttribute("tabindex", "0");
      else this.removeAttribute("tabindex");
    }
    this._ownsTabindex = needed;
    this._observer?.takeRecords();
  }

  private _leaveTabSequence() {
    this._readTabindexRecords();
    if (this.hasAttribute("tabindex") && !this._ownsTabindex) this._authorTabindexSaved = true;
    this._ownsTabindex = false;
    syncTriggerTabindex(this, true);
    this._observer?.takeRecords();
  }

  private _enterTabSequence() {
    this._readTabindexRecords();
    // One written while it was disabled is the author's too
    const fromAuthor = this._authorTabindexSaved || this.hasAttribute("tabindex");
    this._authorTabindexSaved = false;
    syncTriggerTabindex(this, false);
    this._observer?.takeRecords();
    // The default that came back is given up again around a control
    if (!fromAuthor && this.getAttribute("tabindex") === "0") this._ownsTabindex = true;
    this._syncTabindex();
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
