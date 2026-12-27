/**
 * Headless Popover Primitive
 *
 * Floating content anchored to a trigger, with computed position and focus management.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility is driven by data-state + base.css [data-hp-overlay-content],
 * which also makes the content position: fixed.
 * Only top/left coordinates are set as inline styles (computed anchor position).
 */
import {
  HeadlessElement,
  customElement,
  getScrollParents,
  positionOverlay,
  startPositionLoop,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/** The open content of an hp-dialog, hp-alert-dialog or hp-drawer. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

@customElement("hp-popover")
export class HeadlessPopover extends HeadlessElement {
  /** Horizontal alignment relative to trigger. "start" = left edge, "end" = right edge. */
  @property({ type: String, reflect: true, useDefault: true }) align: "start" | "end" = "start";

  private _trigger: HTMLElement | null = null;
  private _content: HTMLElement | null = null;
  private _isOpen = false;
  /** Element inside the trigger that had focus when the popover opened. */
  private _opener: HTMLElement | null = null;
  private _scrollParents: EventTarget[] = [];
  private _openController: AbortController | null = null;
  /** Escapes that a component nested in the content used: they do not close the popover. */
  private _nestedEscapes = new WeakSet<Event>();

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover");
    this._trigger = this.querySelector("hp-popover-trigger");
    this._content = this.querySelector("hp-popover-content");
    this._setupTrigger();
    this._setupContent();
  }

  // Called by the trigger and the content when they connect. When the definitions
  // are loaded before the markup, the root connects before its children exist.
  private _setupParts() {
    const trigger = this.querySelector<HTMLElement>("hp-popover-trigger");
    const content = this.querySelector<HTMLElement>("hp-popover-content");
    if (trigger === this._trigger && content === this._content) return;
    if (trigger !== this._trigger) {
      this._trigger?.removeEventListener("click", this._handleTriggerClick);
      this._trigger = trigger;
      this._setupTrigger();
    }
    if (content !== this._content) {
      this._content = content;
      this._setupContent();
    }
    // A part that arrives while the popover is open takes its open state.
    if (this._isOpen) this._showOpen();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._openController?.abort();
    this._openController = null;
    this._scrollParents = [];
  }

  private _setupTrigger() {
    if (!this._trigger) return;
    this._trigger.setAttribute("data-hp-component", "popover-trigger");
    this._trigger.setAttribute("aria-haspopup", "dialog");
    // The property is ahead of the attribute until Lit reflects it.
    const disabled =
      (this._trigger as HeadlessPopoverTrigger).disabled || this._trigger.hasAttribute("disabled");
    if (!this._trigger.hasAttribute("tabindex") && !disabled) {
      this._trigger.setAttribute("tabindex", "0");
    }
    this._trigger.addEventListener("click", this._handleTriggerClick);
  }

  private _setupContent() {
    if (!this._content) return;
    this._content.setAttribute("role", "dialog");
    this._content.setAttribute("data-hp-overlay-content", "");
    this._content.setAttribute("data-state", "closed");
    this._content.setAttribute("aria-hidden", "true");
    // Containing block for consumers that make the content position: absolute
    this.style.position = "relative";
  }

  private _computePosition() {
    if (!this._trigger || !this._content) return;

    positionOverlay({
      anchor: this._trigger,
      content: this._content,
      align: this.align || "start",
      gap: 8,
    });
  }

  private _handleTriggerClick = (event: Event) => {
    if ((event.currentTarget as HeadlessPopoverTrigger).disabled) return;
    event.stopPropagation();
    this._toggle();
  };

  private _toggle = () => {
    if (this._isOpen) {
      this._close();
    } else {
      this._open();
    }
  };

  private _open() {
    if (this._isOpen) return;
    this._isOpen = true;
    const active = this._activeElement();
    this._opener = active && this._trigger?.contains(active) ? active : null;

    this._showOpen();

    // Bind global listeners and the position loop to a per-opening
    // AbortController so they get released on close() OR torn down
    // automatically if the element is disconnected without close().
    this._openController?.abort();
    this._openController = new AbortController();
    const sig = this._openController.signal;

    startPositionLoop(() => this._computePosition(), sig);

    document.addEventListener("click", this._handleClickOutside, { signal: sig });
    this.addEventListener("keydown", this._handleInsideEscape, { signal: sig });
    document.addEventListener("keydown", this._handleEscape, { signal: sig });

    if (this._trigger) {
      this._scrollParents = getScrollParents(this._trigger);
      for (const parent of this._scrollParents) {
        parent.addEventListener("scroll", this._handleScrollOrResize, {
          signal: sig,
          passive: true,
        } as AddEventListenerOptions);
      }
    }
    window.addEventListener("resize", this._handleScrollOrResize, {
      signal: sig,
      passive: true,
    });

    this.emit("open");
  }

  private _showOpen() {
    if (this._content) {
      this._content.setAttribute("data-state", "open");
      this._content.setAttribute("aria-hidden", "false");
    }

    this._computePosition();

    if (this._trigger && this._content) {
      this._trigger.setAttribute("aria-expanded", "true");
      this._trigger.setAttribute("aria-controls", this._content.id || "");
    }
  }

  private _close() {
    if (!this._isOpen) return;
    this._isOpen = false;

    if (this._content) {
      this._content.setAttribute("data-state", "closed");
      this._content.setAttribute("aria-hidden", "true");
    }
    if (this._trigger) {
      this._trigger.setAttribute("aria-expanded", "false");
      this._trigger.removeAttribute("aria-controls");
    }

    this._removeGlobalListeners();
    this._returnFocus();
    this.emit("close");
  }

  private _activeElement(): HTMLElement | null {
    // Inside a shadow root, document.activeElement is the host
    return (this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
  }

  /**
   * Focus inside the content would be lost when it is hidden: send it back to the trigger.
   * Focus anywhere else stays where it is, for example on the element clicked outside.
   */
  private _returnFocus() {
    const opener = this._opener;
    this._opener = null;
    const active = this._activeElement();
    if (!active || !this._trigger || !this._content?.contains(active)) return;
    // Scroll also closes the popover, and focus must not scroll the page back
    const options = { preventScroll: true };
    if (opener && this._trigger.contains(opener)) {
      opener.focus(options);
      // It may be disabled or hidden by now, or a shadow host that does not take focus
      if (this._activeElement() === opener) return;
    }
    this._trigger.focus(options);
  }

  private _removeGlobalListeners() {
    this._openController?.abort();
    this._openController = null;
    this._scrollParents = [];
  }

  private _handleClickOutside = (event: Event) => {
    if (!this._isOpen) return;
    // The path, not `target`: in a shadow root the target seen from the document is the host
    const path = event.composedPath();
    if (
      this._trigger &&
      this._content &&
      !path.includes(this._trigger) &&
      !path.includes(this._content)
    ) {
      this._close();
    }
  };

  /**
   * An Escape from the trigger or the content, on the popover itself: there it arrives
   * after the components nested in the content and before a dialog around the popover.
   */
  private _handleInsideEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !this._isOpen) return;
    if (event.defaultPrevented) {
      // A nested component (a select, a dialog, another popover) used it to close itself.
      this._nestedEscapes.add(event);
    } else {
      // Cancelled, so that a dialog around the popover does not close as well. The popover
      // closes on the document: an overlay that its hp-close opens does not get this key.
      event.preventDefault();
    }
  };

  private _handleEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && this._isOpen) {
      // An Escape from outside the popover closes it also when cancelled: it may be the
      // one that closed a dialog around the popover.
      if (this._nestedEscapes.has(event)) return;
      event.preventDefault();
      this._close();
    }
  };

  private _handleScrollOrResize = () => {
    // A dialog, alert dialog or drawer opened from the content would stay open inside
    // the closed popover: the popover stays open until it is closed.
    if (this._content?.querySelector(OPEN_MODAL)) return;
    if (this._isOpen) this._close();
  };

  /** Public API */
  open() {
    this._open();
  }
  close() {
    this._close();
  }
  toggle() {
    this._toggle();
  }
}

@customElement("hp-popover-trigger")
export class HeadlessPopoverTrigger extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessPopover | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover-trigger");
    if (!this.hasAttribute("tabindex") && !this.disabled) {
      this.setAttribute("tabindex", "0");
    }
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) syncTriggerTabindex(this, true);
    this.addEventListener("keydown", this._handleKeyDown);
    const root = this.closest<HeadlessPopover>("hp-popover");
    if (root !== this._root) this._root?.["_setupParts"]?.();
    this._root = root;
    root?.["_setupParts"]?.();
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

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this._root?.["_setupParts"]?.();
  }

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.click();
    }
  };
}

@customElement("hp-popover-content")
export class HeadlessPopoverContent extends HeadlessElement {
  // The root it reported to. A trigger or a content that leaves it is released there.
  private _root: HeadlessPopover | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover-content");
    if (!this.id) this.id = `hp-popover-content-${this.hpId}`;
    this._linkAria();
    requestAnimationFrame(() => this._linkAria());
    const root = this.closest<HeadlessPopover>("hp-popover");
    if (root !== this._root) this._root?.["_setupParts"]?.();
    this._root = root;
    root?.["_setupParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._root?.["_setupParts"]?.();
  }

  _linkAria() {
    const root = this.closest("hp-popover");
    if (!root) return;
    const title = root.querySelector("hp-popover-title") as HTMLElement | null;
    const description = root.querySelector("hp-popover-description") as HTMLElement | null;
    if (title?.id) this.setAttribute("aria-labelledby", title.id);
    else this.removeAttribute("aria-labelledby");
    if (description?.id) this.setAttribute("aria-describedby", description.id);
    else this.removeAttribute("aria-describedby");
  }
}

@customElement("hp-popover-title")
export class HeadlessPopoverTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover-title");
    if (!this.id) this.id = `hp-popover-title-${this.hpId}`;
  }
}

@customElement("hp-popover-description")
export class HeadlessPopoverDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover-description");
    if (!this.id) this.id = `hp-popover-description-${this.hpId}`;
  }
}
