/**
 * Headless Alert Dialog Primitive
 *
 * Modal overlay for destructive confirmations following the W3C Alert Dialog pattern:
 * https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/
 *
 * Differences vs <hp-dialog>:
 * - role="alertdialog" applied unconditionally on content
 * - ESC key NEVER closes (preventDefault + return)
 * - Backdrop click NEVER closes (no listener registered)
 * - Initial focus lands on <hp-alert-dialog-cancel> (W3C APG default)
 * - Provides <hp-alert-dialog-cancel> + <hp-alert-dialog-action> with hp-cancel / hp-action events
 *
 * Visibility is driven exclusively by data-state + base.css — no inline visibility styles.
 */
import {
  FocusTrap,
  HeadlessElement,
  closeOverlaysIn,
  ownPart,
  customElement,
  lockPageScroll,
  syncTriggerTabindex,
  unlockPageScroll,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

const OPEN_DIALOG_CONTENT =
  'hp-dialog-content[data-state="open"], hp-alert-dialog-content[data-state="open"]';
const CLOSED_DIALOG_CONTENT =
  'hp-dialog-content[data-state="closed"], hp-alert-dialog-content[data-state="closed"]';

// hp-dialog and hp-alert-dialog are bundled apart, so they share no state: the
// DOM tells which ones are open. One inside a closed dialog is not counted: it
// is not visible, so it must not keep the page locked.
function isAnyDialogOpen() {
  return Array.from(document.querySelectorAll(OPEN_DIALOG_CONTENT)).some(
    (content) => !content.closest(CLOSED_DIALOG_CONTENT),
  );
}

// What keeps the page locked when an open alert dialog leaves the document. A drawer
// counts too: `isAnyDialogOpen()` does not look at drawers when an alert dialog closes.
const OPEN_OVERLAY_CONTENT = `${OPEN_DIALOG_CONTENT}, hp-drawer-content[data-state="open"]`;
const CLOSED_OVERLAY_CONTENT = `${CLOSED_DIALOG_CONTENT}, hp-drawer-content[data-state="closed"]`;

function isAnyOverlayOpen() {
  return Array.from(document.querySelectorAll(OPEN_OVERLAY_CONTENT)).some(
    (content) => !content.closest(CLOSED_OVERLAY_CONTENT),
  );
}

// The whole shape and not just the prefix, which a consumer may use too.
const GENERATED_ID = /^hp-alert-dialog-(?:content|title|description)-hp-[\da-f-]{36}$/;

/** Sets an id based on `hpId`, also over the one that a clone copied, but not over a consumer's. */
function syncId(element: HeadlessElement, part: "content" | "title" | "description") {
  if (element.id && !GENERATED_ID.test(element.id)) return;
  const id = `hp-alert-dialog-${part}-${element.hpId}`;
  if (element.id !== id) element.id = id;
}

@customElement("hp-alert-dialog")
export class HeadlessAlertDialog extends HeadlessElement {
  private _isOpen = false;
  private _focusTrap: FocusTrap | null = null;
  private _previousScrollPosition = 0;
  private _setupDone = false;
  // The trigger that has the click listener of this alert dialog, and the backdrop
  // that has its state.
  private _boundTrigger: HTMLElement | null = null;
  private _boundBackdrop: HTMLElement | null = null;
  private _registeredCancel: HTMLElement | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog");
    this.addEventListener("hp-close", this._handleCloseRequest);
    this.addEventListener("hp-cancel", this._handleCloseRequest);
    this.addEventListener("hp-action", this._handleCloseRequest);
    this._setup();
    // Inserted again while open (a move): disconnectedCallback released the focus trap
    // and the scroll lock.
    if (this._isOpen) {
      lockPageScroll();
      this._focusTrap?.activate();
      // As when it opens, the focus goes to the cancel control.
      this._registeredCancel?.focus();
    }
    requestAnimationFrame(() => this._setup());
  }

  private _setup() {
    const content = this._content;

    if (content && !this._setupDone) {
      this._setupDone = true;

      // role="alertdialog" is always applied — never let the consumer downgrade it
      content.setAttribute("role", "alertdialog");
      content.setAttribute("aria-modal", "true");
      content.setAttribute("data-hp-overlay-content", "");
      // Inserted again while open (a move), the content stays open.
      content.setAttribute("data-state", this._isOpen ? "open" : "closed");
      if (!this._isOpen) content.setAttribute("aria-hidden", "true");
      content.addEventListener("keydown", this._handleKeyDown);
      this._focusTrap = new FocusTrap(content);
    }

    if (content) {
      (content as HeadlessAlertDialogContent)._linkAria?.();
    }

    this._bindParts();
  }

  // The click listener is on the trigger of the moment, once. The trigger and the
  // backdrop are told apart by reference: a mark in the DOM outlives a move and is
  // copied by cloneNode(), and the listener is not. The trigger also calls this when
  // it connects and when it leaves: it may arrive after the alert dialog, be replaced,
  // or move to another alert dialog.
  private _bindParts() {
    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (backdrop !== this._boundBackdrop) {
      this._boundBackdrop = backdrop;
      if (backdrop) {
        backdrop.setAttribute("data-hp-backdrop", "");
        // A backdrop copied from an open alert dialog says open: it takes the state of this one.
        backdrop.setAttribute("data-state", this._isOpen ? "open" : "closed");
        // No click listener on backdrop — alert dialog requires explicit user action.
      }
    }

    if (trigger !== this._boundTrigger) {
      this._boundTrigger?.removeEventListener("click", this._open);
      this._boundTrigger = trigger;
      trigger?.addEventListener("click", this._open);
      // The same for a trigger copied from an open alert dialog, which says expanded. One
      // that does not say so keeps the aria-controls that its author gave it.
      if (trigger && this._isOpen && content) {
        trigger.setAttribute("aria-expanded", "true");
        trigger.setAttribute("aria-controls", content.id || "");
      } else if (trigger?.getAttribute("aria-expanded") === "true") {
        trigger.setAttribute("aria-expanded", "false");
        trigger.removeAttribute("aria-controls");
      }
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    // The focus trap listens on the document and the scroll lock is on the body, so
    // they outlive the element unless they are released here. The element stays open:
    // connectedCallback takes them again when it was only moved.
    if (this._isOpen) {
      this._focusTrap?.deactivate();
      if (!isAnyOverlayOpen()) unlockPageScroll();
    }
    this._setupDone = false;
    this._content?.removeEventListener("keydown", this._handleKeyDown);
    // The trigger keeps its listener: _bindParts() knows that it has it, so inserting
    // the alert dialog again adds none.
    this.removeEventListener("hp-close", this._handleCloseRequest);
    this.removeEventListener("hp-cancel", this._handleCloseRequest);
    this.removeEventListener("hp-action", this._handleCloseRequest);
  }

  private get _trigger() {
    return ownPart(this, "hp-alert-dialog-trigger");
  }

  private get _content() {
    return ownPart(this, "hp-alert-dialog-content");
  }

  private get _backdrop() {
    return ownPart(this, "hp-alert-dialog-backdrop");
  }

  /** Called by <hp-alert-dialog-cancel> in its connectedCallback */
  _registerCancel(el: HTMLElement) {
    this._registeredCancel = el;
  }
  _unregisterCancel(el: HTMLElement) {
    if (this._registeredCancel === el) this._registeredCancel = null;
  }

  // Also the click listener of the trigger: a disabled one does not open.
  private _open = (event?: Event) => {
    if ((event?.currentTarget as HeadlessAlertDialogTrigger | undefined)?.disabled) return;
    if (this._isOpen) return;
    this._setup();
    this._isOpen = true;

    this._previousScrollPosition = window.scrollY;
    lockPageScroll();

    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (content) {
      content.setAttribute("data-state", "open");
      content.removeAttribute("aria-hidden");
      (content as HeadlessAlertDialogContent)._linkAria?.();
    }
    if (backdrop) backdrop.setAttribute("data-state", "open");
    if (trigger && content) {
      trigger.setAttribute("aria-expanded", "true");
      trigger.setAttribute("aria-controls", content.id || "");
    }

    this._focusTrap?.activate();

    // W3C APG: alert dialog's initial focus should land on the cancel control
    // (the safer/destructive-prevention default). Fall back to the focus trap's
    // first focusable when no cancel was registered.
    if (this._registeredCancel) {
      this._registeredCancel.focus();
    }

    this.emit("open");
  };

  private _close = () => {
    if (!this._isOpen) return;
    this._isOpen = false;

    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    // No dialog, alert dialog or drawer stays open inside a closed one.
    closeOverlaysIn(content);

    if (content) {
      content.setAttribute("data-state", "closed");
      content.setAttribute("aria-hidden", "true");
    }
    if (backdrop) backdrop.setAttribute("data-state", "closed");
    if (trigger) {
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
    }

    // The page stays locked while another dialog or alert dialog is open.
    if (!isAnyDialogOpen()) unlockPageScroll();
    window.scrollTo(0, this._previousScrollPosition);

    this._focusTrap?.deactivate();
    this.emit("close");
  };

  // hp-close, hp-cancel and hp-action bubble, so they also arrive from components
  // nested in the content (a select, another alert dialog). Only this alert dialog
  // and its own cancel and action buttons ask it to close. A button belongs to the
  // first alert dialog on the event path, which also crosses shadow roots and slots.
  private _handleCloseRequest = (event: Event) => {
    const path = event.composedPath() as Element[];
    const part = path[0].localName;
    const isButton = part === "hp-alert-dialog-cancel" || part === "hp-alert-dialog-action";
    if (path[0] !== this && !isButton) return;
    if (path.find((node) => node.localName === "hp-alert-dialog") !== this) return;
    this._close();
  };

  /** Public API */
  open() {
    this._open();
  }
  close() {
    this._close();
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      // Alert dialog never closes on ESC — block default browser dismissal.
      event.preventDefault();
    }
  };
}

@customElement("hp-alert-dialog-trigger")
export class HeadlessAlertDialogTrigger extends HeadlessElement {
  // The alert dialog it reported to. A trigger that leaves it is released there.
  private _root: HeadlessAlertDialog | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._handleKeyDown);
    const root = this.closest<HeadlessAlertDialog>("hp-alert-dialog");
    if (root !== this._root) this._root?.["_bindParts"]?.();
    this._root = root;
    root?.["_bindParts"]?.();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    this._root?.["_bindParts"]?.();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name === "disabled") {
      if (next !== null) {
        this.setAttribute("aria-disabled", "true");
      } else {
        this.removeAttribute("aria-disabled");
      }
      syncTriggerTabindex(this, next !== null);
    }
  }

  private _handleKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this.click();
    }
  };
}

@customElement("hp-alert-dialog-content")
export class HeadlessAlertDialogContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-content");
    syncId(this, "content");
    this._linkAria();
    requestAnimationFrame(() => this._linkAria());
  }

  _linkAria() {
    const root = this.closest("hp-alert-dialog");
    if (!root) return;
    const title = root.querySelector("hp-alert-dialog-title") as HTMLElement | null;
    const description = root.querySelector("hp-alert-dialog-description") as HTMLElement | null;
    if (title?.id) this.setAttribute("aria-labelledby", title.id);
    else this.removeAttribute("aria-labelledby");
    if (description?.id) this.setAttribute("aria-describedby", description.id);
    else this.removeAttribute("aria-describedby");
  }
}

@customElement("hp-alert-dialog-backdrop")
export class HeadlessAlertDialogBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-backdrop");
  }
}

@customElement("hp-alert-dialog-title")
export class HeadlessAlertDialogTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-title");
    syncId(this, "title");
  }
}

@customElement("hp-alert-dialog-description")
export class HeadlessAlertDialogDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-description");
    syncId(this, "description");
  }
}

@customElement("hp-alert-dialog-cancel")
export class HeadlessAlertDialogCancel extends HeadlessElement {
  private _root: HeadlessAlertDialog | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-cancel");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._onClick);
    this.addEventListener("keydown", this._onKeyDown);

    this._root = this.closest("hp-alert-dialog");
    this._root?._registerCancel(this);
    // Re-attempt registration after rAF for slot-projection / hydration cases
    requestAnimationFrame(() => {
      if (!this._root) {
        this._root = this.closest("hp-alert-dialog");
        this._root?._registerCancel(this);
      }
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onClick);
    this.removeEventListener("keydown", this._onKeyDown);
    this._root?._unregisterCancel(this);
    this._root = null;
  }

  private _onClick = () => {
    this.emit("cancel");
  };

  private _onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._onClick();
    }
  };
}

@customElement("hp-alert-dialog-action")
export class HeadlessAlertDialogAction extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-action");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("click", this._onClick);
    this.addEventListener("keydown", this._onKeyDown);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._onClick);
    this.removeEventListener("keydown", this._onKeyDown);
  }

  private _onClick = () => {
    this.emit("action");
  };

  private _onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._onClick();
    }
  };
}
