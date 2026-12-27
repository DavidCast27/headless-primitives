/**
 * Headless Dialog Primitive
 *
 * Modal overlay with focus trap and scroll lock.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility is driven exclusively by data-state + base.css — no inline visibility styles.
 */
import {
  FocusTrap,
  HeadlessElement,
  closeOverlaysIn,
  dismissOverlayOnTopIn,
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

// What keeps the page locked when an open dialog leaves the document. A drawer
// counts too: `isAnyDialogOpen()` does not look at drawers when a dialog closes.
const OPEN_OVERLAY_CONTENT = `${OPEN_DIALOG_CONTENT}, hp-drawer-content[data-state="open"]`;
const CLOSED_OVERLAY_CONTENT = `${CLOSED_DIALOG_CONTENT}, hp-drawer-content[data-state="closed"]`;

function isAnyOverlayOpen() {
  return Array.from(document.querySelectorAll(OPEN_OVERLAY_CONTENT)).some(
    (content) => !content.closest(CLOSED_OVERLAY_CONTENT),
  );
}

// The whole shape and not just the prefix, which a consumer may use too.
const GENERATED_ID = /^hp-dialog-(?:content|title|description)-hp-[\da-f-]{36}$/;

/** Sets an id based on `hpId`, also over the one that a clone copied, but not over a consumer's. */
function syncId(element: HeadlessElement, part: "content" | "title" | "description") {
  if (element.id && !GENERATED_ID.test(element.id)) return;
  const id = `hp-dialog-${part}-${element.hpId}`;
  if (element.id !== id) element.id = id;
}

@customElement("hp-dialog")
export class HeadlessDialog extends HeadlessElement {
  private _isOpen = false;
  private _focusTrap: FocusTrap | null = null;
  private _previousScrollPosition = 0;
  private _setupDone = false;
  // The trigger and the backdrop that have the click listener of this dialog.
  private _boundTrigger: HTMLElement | null = null;
  private _boundBackdrop: HTMLElement | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog");
    this.addEventListener("hp-close", this._handleCloseRequest);
    this.addEventListener("click", this._markPath, true);
    this.addEventListener("keydown", this._markPath, true);
    // _setup() runs synchronously — in happy-dom and real browsers, children appended
    // before appendChild(parent) are already connected when connectedCallback fires.
    // We also schedule a rAF pass for the VitePress/SSR hydration case where children
    // may arrive after the parent (e.g. slot projection).
    this._setup();
    // Inserted again while open (a move): disconnectedCallback released the focus trap
    // and the scroll lock.
    if (this._isOpen) {
      lockPageScroll();
      this._focusTrap?.activate();
    }
    requestAnimationFrame(() => this._setup());
  }

  private _setup() {
    // Guard: only wire up listeners once per child set
    const content = this._content;

    if (content && !this._setupDone) {
      this._setupDone = true;

      if (!content.hasAttribute("role")) {
        content.setAttribute("role", "dialog");
      }
      content.setAttribute("aria-modal", "true");
      content.setAttribute("data-hp-overlay-content", "");
      // Inserted again while open (a move), the content stays open.
      content.setAttribute("data-state", this._isOpen ? "open" : "closed");
      if (!this._isOpen) content.setAttribute("aria-hidden", "true");
      content.addEventListener("keydown", this._handleKeyDown);
      this._focusTrap = new FocusTrap(content);
    }

    if (content) {
      (content as HeadlessDialogContent)._linkAria?.();
    }

    this._bindParts();
  }

  // The click listeners are on the trigger and the backdrop of the moment, once. The
  // two are told apart by reference: a mark in the DOM outlives a move and is copied
  // by cloneNode(), and the listeners are not. The trigger also calls this when it
  // connects and when it leaves: it may arrive after the dialog, be replaced, or move
  // to another dialog.
  private _bindParts() {
    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (backdrop !== this._boundBackdrop) {
      this._boundBackdrop?.removeEventListener("click", this._handleBackdropClick);
      this._boundBackdrop = backdrop;
      if (backdrop) {
        backdrop.setAttribute("data-hp-backdrop", "");
        // A backdrop copied from an open dialog says open: it takes the state of this one.
        backdrop.setAttribute("data-state", this._isOpen ? "open" : "closed");
        backdrop.addEventListener("click", this._handleBackdropClick);
      }
    }

    if (trigger !== this._boundTrigger) {
      this._boundTrigger?.removeEventListener("click", this._open);
      this._boundTrigger = trigger;
      trigger?.addEventListener("click", this._open);
      // The same for a trigger copied from an open dialog, which says expanded. One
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
    // The trigger and the backdrop keep their listener: _bindParts() knows that they
    // have it, so inserting the dialog again adds none.
    this.removeEventListener("hp-close", this._handleCloseRequest);
    this.removeEventListener("click", this._markPath, true);
    this.removeEventListener("keydown", this._markPath, true);
  }

  private get _trigger() {
    return ownPart(this, "hp-dialog-trigger");
  }

  private get _content() {
    return ownPart(this, "hp-dialog-content");
  }

  private get _backdrop() {
    return ownPart(this, "hp-dialog-backdrop");
  }

  // Also the click listener of the trigger: a disabled one does not open.
  private _open = (event?: Event) => {
    if ((event?.currentTarget as HeadlessDialogTrigger | undefined)?.disabled) return;
    if (this._isOpen) return;
    // Ensure setup ran (covers the case where open() is called programmatically
    // before the rAF fires in SSR/hydration scenarios)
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
      (content as HeadlessDialogContent)._linkAria?.();
    }
    if (backdrop) backdrop.setAttribute("data-state", "open");
    if (trigger && content) {
      trigger.setAttribute("aria-expanded", "true");
      trigger.setAttribute("aria-controls", content.id || "");
    }

    this._focusTrap?.activate();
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

  // hp-close bubbles, so it also arrives from components nested in the content
  // (a select, another dialog). Only one dispatched on this dialog asks it to close.
  private _handleCloseRequest = (event: Event) => {
    if (event.target !== this) return;
    this._close();
  };

  // A close button emits no event of its own: an hp-close from it would reach the
  // listeners of the dialog next to the one that the dialog emits. It calls close() on
  // the dialog that marked the click or the key press that it handles.
  private _markPath = (event: Event) => {
    dialogOnPath.set(event, this);
  };

  /** Public API */
  open() {
    this._open();
  }
  close() {
    this._close();
  }

  // A click outside the content. With a dialog, an alert dialog or a drawer open inside
  // this one, the click is for the one on top: its backdrop is only as big as this content.
  private _handleBackdropClick = () => {
    if (!dismissOverlayOnTopIn(this._content)) this._close();
  };

  private _handleKeyDown = (event: KeyboardEvent) => {
    // A component nested in the content (an open select, another dialog) cancels
    // the Escape that it uses to close itself.
    if (event.key === "Escape" && !event.defaultPrevented) {
      event.preventDefault();
      this._close();
    }
  };
}

@customElement("hp-dialog-trigger")
export class HeadlessDialogTrigger extends HeadlessElement {
  // The dialog it reported to. A trigger that leaves it is released there.
  private _root: HeadlessDialog | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._handleKeyDown);
    const root = this.closest<HeadlessDialog>("hp-dialog");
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

@customElement("hp-dialog-content")
export class HeadlessDialogContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-content");
    syncId(this, "content");
    this._linkAria();
    requestAnimationFrame(() => this._linkAria());
  }

  _linkAria() {
    const root = this.closest("hp-dialog");
    if (!root) return;
    const title = root.querySelector("hp-dialog-title") as HTMLElement | null;
    const description = root.querySelector("hp-dialog-description") as HTMLElement | null;
    if (title?.id) this.setAttribute("aria-labelledby", title.id);
    else this.removeAttribute("aria-labelledby");
    if (description?.id) this.setAttribute("aria-describedby", description.id);
    else this.removeAttribute("aria-describedby");
  }
}

@customElement("hp-dialog-backdrop")
export class HeadlessDialogBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-backdrop");
  }
}

@customElement("hp-dialog-title")
export class HeadlessDialogTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-title");
    syncId(this, "title");
  }
}

@customElement("hp-dialog-description")
export class HeadlessDialogDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-description");
    syncId(this, "description");
  }
}

// The dialog that a close button closes: the closest one that its click or key press
// went through on the way down. Every dialog on the path writes itself here in the
// capture phase, so the last one to write is the closest to the button, also across
// shadow roots and slots, open or closed.
const dialogOnPath = new WeakMap<Event, HeadlessDialog>();

@customElement("hp-dialog-close")
export class HeadlessDialogClose extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-close");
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

  private _onClick = (event: Event) => {
    dialogOnPath.get(event)?.close();
  };

  private _onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._onClick(e);
    }
  };
}
