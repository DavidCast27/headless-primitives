/**
 * Headless Drawer Primitive
 *
 * Slide-in panel from any edge of the viewport, with backdrop, focus trap,
 * and scroll lock. Uses HeadlessElement (LitElement light DOM) + @customElement
 * + @property decorators. Visibility is driven exclusively by data-state +
 * base.css — no inline visibility styles.
 */
import {
  FocusTrap,
  HeadlessElement,
  Layer,
  ownPart,
  customElement,
  lockPageScroll,
  syncTriggerTabindex,
  unlockPageScroll,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { DrawerPosition } from "./types.js";

// The whole shape and not just the prefix, which a consumer may use too.
const GENERATED_ID = /^hp-drawer-(?:content|title|description)-hp-[\da-f-]{36}$/;

/** Sets an id based on `hpId`, also over the one that a clone copied, but not over a consumer's. */
function syncId(element: HeadlessElement, part: "content" | "title" | "description") {
  if (element.id && !GENERATED_ID.test(element.id)) return;
  const id = `hp-drawer-${part}-${element.hpId}`;
  if (element.id !== id) element.id = id;
}

// By its mark and not by its tag: a second copy of this package can be registered with another one.
const isDrawer = (node: Partial<Element>) => node.getAttribute?.("data-hp-component") === "drawer";

@customElement("hp-drawer")
export class HeadlessDrawer extends HeadlessElement {
  private _isOpen = false;
  private _focusTrap: FocusTrap | null = null;
  private _previousScrollPosition = 0;
  /** Out of the page, and until its layer is back. */
  private _isAway = false;
  private _setupDone = false;
  // The trigger that has the click listener of this drawer, and the backdrop that has its state.
  private _boundTrigger: HTMLElement | null = null;
  private _boundBackdrop: HTMLElement | null = null;
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape.
    content: () => this._content ?? this,
    trigger: () => this._trigger,
    backdrop: () => this._backdrop,
    modal: true,
    focusOut: "ignore",
    scroll: "ignore",
    // The focus trap gives it back.
    returnFocus: null,
    onClose: () => this._hide(),
  });

  private _position: DrawerPosition = "left";

  @property({ type: String, reflect: true })
  get position(): DrawerPosition {
    return this._position;
  }
  set position(v: DrawerPosition) {
    this._position = v;
    this._syncPosition();
  }

  // show()/hide()/toggle() are the public API.
  // _isOpen is the source of truth and is updated synchronously to avoid
  // Lit async update cycles that happy-dom does not run.

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("click", this._markPath, true);
    this.addEventListener("keydown", this._markPath, true);
    this.setAttribute("data-hp-component", "drawer");
    this.addEventListener("hp-hide", this._hide);
    this._setup();
    // Inserted again while open (a move): it stays open, unless the layer around it closed in
    // the meantime. disconnectedCallback released the focus trap and the scroll lock.
    this._layer.reconnect();
    this._isAway = false;
    if (this._isOpen) {
      lockPageScroll(this);
      this._focusTrap?.activate();
    }
    requestAnimationFrame(() => this._setup());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._layer.disconnect();
    this._isAway = true;
    // The focus trap listens on the document and the scroll lock is on the body, so
    // they outlive the element unless they are released here. The element stays open:
    // connectedCallback takes them again when it was only moved.
    if (this._isOpen) {
      this._focusTrap?.deactivate();
      unlockPageScroll(this);
    }
    this._setupDone = false;
    this.removeEventListener("click", this._markPath, true);
    this.removeEventListener("keydown", this._markPath, true);
    // The trigger keeps its listener: _bindParts() knows that it has it, so inserting the
    // drawer again adds none.
    this.removeEventListener("hp-hide", this._hide);
  }

  private _setup() {
    const content = this._content;

    if (content && !this._setupDone) {
      this._setupDone = true;

      content.setAttribute("role", "dialog");
      content.setAttribute("aria-modal", "true");
      content.setAttribute("data-hp-overlay-content", "");
      content.setAttribute("data-hp-drawer-content", "");
      // Inserted again while open (a move), the content stays open.
      content.setAttribute("data-state", this._isOpen ? "open" : "closed");
      if (!this._isOpen) content.setAttribute("aria-hidden", "true");
      this._focusTrap = new FocusTrap(content);
      this._syncPosition();
    }

    this._bindParts();
  }

  // The click listener is on the trigger of the moment, once. The trigger and the backdrop
  // are told apart by reference: a mark in the DOM outlives a move and is copied by
  // cloneNode(), and the listener is not. The trigger also calls this when it
  // connects and when it leaves: it may arrive after the drawer, be replaced, or move
  // to another drawer.
  private _bindParts() {
    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (backdrop !== this._boundBackdrop) {
      this._boundBackdrop = backdrop;
      if (backdrop) {
        backdrop.setAttribute("data-hp-backdrop", "");
        backdrop.setAttribute("data-hp-drawer-backdrop", "");
        // A backdrop copied from an open drawer says open: it takes the state of this one.
        backdrop.setAttribute("data-state", this._isOpen ? "open" : "closed");
      }
    }

    if (trigger !== this._boundTrigger) {
      this._boundTrigger?.removeEventListener("click", this._show);
      this._boundTrigger = trigger;
      trigger?.addEventListener("click", this._show);
      // The same for a trigger copied from an open drawer, which says expanded. One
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

  private _syncPosition() {
    const content = this._content;
    if (content) {
      content.setAttribute("data-position", this._position);
    }
  }

  private get _trigger() {
    return ownPart(this, "hp-drawer-trigger");
  }

  private get _content() {
    return ownPart(this, "hp-drawer-content");
  }

  private get _backdrop() {
    return ownPart(this, "hp-drawer-backdrop");
  }

  // Also the click listener of the trigger: a disabled one does not open.
  private _show = (event?: Event) => {
    if ((event?.currentTarget as HeadlessDrawerTrigger | undefined)?.disabled) return;
    // Also when it is open: then the press in progress does not close it.
    this._layer.open();
    if (this._isOpen) return;
    this._setup();
    this._isOpen = true;

    this._previousScrollPosition = window.scrollY;
    lockPageScroll(this);

    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (content) {
      content.setAttribute("data-state", "open");
      content.removeAttribute("aria-hidden");
    }
    if (backdrop) backdrop.setAttribute("data-state", "open");
    if (trigger && content) {
      trigger.setAttribute("aria-expanded", "true");
      trigger.setAttribute("aria-controls", content.id || "");
    }

    this._focusTrap?.activate();
    this.emit("show");
  };

  // Also the listener of hp-hide, which bubbles and so arrives from a drawer nested in the
  // content too. It asks the first drawer on the event path to hide: the one it was
  // dispatched on, or the one around the close button or the element that dispatched it.
  private _hide = (event?: Event) => {
    const path = event?.composedPath() as Element[] | undefined;
    if (path && path.find(isDrawer) !== this) return;
    // Closes what is open inside first. A listener of the page that runs then can close it, and
    // open it again.
    this._layer.close();
    if (!this._isOpen || this._layer.isOpen) return;
    this._isOpen = false;

    const content = this._content;
    const backdrop = this._backdrop;
    const trigger = this._trigger;

    if (content) {
      content.setAttribute("data-state", "closed");
      content.setAttribute("aria-hidden", "true");
    }
    if (backdrop) backdrop.setAttribute("data-state", "closed");
    if (trigger) {
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
    }

    unlockPageScroll(this);
    // The page is not locked while this is away, and the user could scroll.
    if (!this._isAway) window.scrollTo(0, this._previousScrollPosition);

    this._focusTrap?.deactivate();
    this.emit("hide");
  };

  // A close button emits no event of its own: an hp-hide from it would reach the
  // listeners of the drawer next to the one that the drawer emits. It calls hide() on
  // the drawer that marked the click or the key press that it handles.
  private _markPath = (event: Event) => {
    drawerOnPath.set(event, this);
  };

  /** Public API */
  show() {
    this._show();
  }

  hide() {
    this._hide();
  }

  toggle() {
    if (this._isOpen) {
      this._hide();
    } else {
      this._show();
    }
  }

  get isOpen() {
    return this._isOpen;
  }
}

@customElement("hp-drawer-trigger")
export class HeadlessDrawerTrigger extends HeadlessElement {
  // The drawer it reported to. A trigger that leaves it is released there.
  private _root: HeadlessDrawer | null = null;

  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._handleKeyDown);
    const root = this.closest<HeadlessDrawer>("hp-drawer");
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

@customElement("hp-drawer-content")
export class HeadlessDrawerContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-content");
    syncId(this, "content");
    this._linkAria();
    requestAnimationFrame(() => this._linkAria());
  }

  _linkAria() {
    const root = this.closest("hp-drawer");
    if (!root) return;
    const title = root.querySelector("hp-drawer-title") as HTMLElement | null;
    const description = root.querySelector("hp-drawer-description") as HTMLElement | null;
    if (title?.id) this.setAttribute("aria-labelledby", title.id);
    else this.removeAttribute("aria-labelledby");
    if (description?.id) this.setAttribute("aria-describedby", description.id);
    else this.removeAttribute("aria-describedby");
  }
}

@customElement("hp-drawer-backdrop")
export class HeadlessDrawerBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-backdrop");
  }
}

@customElement("hp-drawer-title")
export class HeadlessDrawerTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-title");
    syncId(this, "title");
  }
}

@customElement("hp-drawer-description")
export class HeadlessDrawerDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-description");
    syncId(this, "description");
  }
}

// The drawer that a close button hides: the closest one that its click or key press
// went through on the way down. Every drawer on the path writes itself here in the
// capture phase, so the last one to write is the closest to the button, also across
// shadow roots and slots, open or closed.
const drawerOnPath = new WeakMap<Event, HeadlessDrawer>();

@customElement("hp-drawer-close")
export class HeadlessDrawerClose extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-close");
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
    drawerOnPath.get(event)?.hide();
  };

  private _onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      this._onClick(e);
    }
  };
}
