/**
 * Headless Popover Primitive
 *
 * Floating content anchored to a trigger, with computed position and focus management.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility is driven by data-state + base.css [data-hp-overlay-content],
 * which also makes the content position: fixed.
 * While it is open, Positioner writes its coordinates as inline styles.
 */
import {
  HeadlessElement,
  Layer,
  Positioner,
  customElement,
  ignorePressesForTrigger,
  syncTriggerTabindex,
  type LayerCloseReason,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-popover")
export class HeadlessPopover extends HeadlessElement {
  /** Edges of the trigger and the content that line up, in the direction of the text. */
  @property({ type: String, reflect: true, useDefault: true }) align: "start" | "end" = "start";

  private _trigger: HTMLElement | null = null;
  private _content: HTMLElement | null = null;
  private _isOpen = false;
  /** Element inside the trigger that had focus when the popover opened. */
  private _opener: HTMLElement | null = null;
  private _openedAt = 0;
  /** Stops the positioner. */
  private _positioning: AbortController | null = null;
  private _positioner = new Positioner({
    panel: () => this._content,
    anchor: () => this._trigger,
    align: () => (this.align === "end" ? "end" : "start"),
    gap: 8,
    goesByWindow: true,
  });
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape or a scroll.
    content: () => this._content ?? this,
    trigger: () => this._trigger,
    focusOut: "ignore",
    returnFocus: () => this._returnFocus(),
    onClose: (reason) => this._close(reason),
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "popover");
    this._trigger = this.querySelector("hp-popover-trigger");
    this._content = this.querySelector("hp-popover-content");
    this._setupTrigger();
    this._setupContent();
    ignorePressesForTrigger(
      this,
      {
        panel: () => this._content,
        trigger: () => this._trigger,
        openedAt: () => this._openedAt,
      },
      this.signal,
    );
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
    if (this._isOpen) this._showOpen();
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
    this._layer.disconnect();
    this._positioning?.abort();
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
    // Also when it is open: then the press in progress does not close it.
    this._layer.open();
    if (this._isOpen) return;
    this._isOpen = true;
    this._openedAt = performance.now();
    const active = this._activeElement();
    this._opener = active && this._trigger?.contains(active) ? active : null;

    this._showOpen();
    this.emit("open");
  }

  private _showOpen() {
    if (this._content) {
      this._content.setAttribute("data-state", "open");
      this._content.setAttribute("aria-hidden", "false");
    }

    if (this._trigger && this._content) {
      this._trigger.setAttribute("aria-expanded", "true");
      this._trigger.setAttribute("aria-controls", this._content.id || "");
    }

    this._positioning?.abort();
    if (!this.isConnected) return;
    this._positioning = new AbortController();
    this._positioner.start(this._positioning.signal);
  }

  private _close(reason?: LayerCloseReason) {
    // Closes the layers inside and gives the focus back, so it goes before the state changes.
    // A listener of the page that runs then can close the popover, and open it again.
    this._layer.close();
    if (!this._isOpen || this._layer.isOpen) return;
    this._isOpen = false;
    // Its content can have changed since the last frame, and it keeps this place while it fades
    // out. One that the page moved goes on with the page.
    if (reason !== "scroll" && reason !== "resize") this._positioner.update();
    this._positioning?.abort();

    if (this._content) {
      this._content.setAttribute("data-state", "closed");
      this._content.setAttribute("aria-hidden", "true");
    }
    if (this._trigger) {
      this._trigger.setAttribute("aria-expanded", "false");
      this._trigger.removeAttribute("aria-controls");
    }

    this.emit("close");
  }

  private _activeElement(): HTMLElement | null {
    // Inside a shadow root, document.activeElement is the host
    return (this.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement | null;
  }

  /** To the element inside the trigger that opened the popover, or to the trigger. */
  private _returnFocus() {
    const opener = this._opener;
    this._opener = null;
    // Scroll also closes the popover, and focus must not scroll the page back
    const options = { preventScroll: true };
    if (opener && this._trigger?.contains(opener)) {
      opener.focus(options);
      // It may be disabled or hidden by now, or a shadow host that does not take focus
      if (this._activeElement() === opener) return;
    }
    this._trigger?.focus(options);
  }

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
