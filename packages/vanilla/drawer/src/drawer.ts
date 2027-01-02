/**
 * Headless Drawer Primitive
 *
 * Slide-in panel from any edge of the viewport, with backdrop, focus trap,
 * and scroll lock. Uses HeadlessElement (LitElement light DOM) + @customElement
 * + @property decorators. Visibility is driven exclusively by data-state +
 * base.css — no inline visibility styles.
 */
import {
  HeadlessElement,
  Modal,
  customElement,
  ensureId,
  reportPart,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { DrawerPosition } from "./types.js";

// By its mark and not by its tag: a second copy of this package can be registered with another one.
const isDrawer = (node: Partial<Element>) => node.getAttribute?.("data-hp-component") === "drawer";

@customElement("hp-drawer")
export class HeadlessDrawer extends HeadlessElement {
  private _modal = new Modal({
    root: this,
    name: "hp-drawer",
    onSync: (content, backdrop) => {
      content?.setAttribute("role", "dialog");
      content?.setAttribute("data-hp-drawer-content", "");
      content?.setAttribute("data-position", this._position);
      backdrop?.setAttribute("data-hp-drawer-backdrop", "");
    },
    onOpen: () => this.emit("show"),
    onClose: () => this.emit("hide"),
  });

  private _position: DrawerPosition = "left";

  @property({ type: String, reflect: true })
  get position(): DrawerPosition {
    return this._position;
  }
  set position(v: DrawerPosition) {
    this._position = v;
    if (this.isConnected) this._modal.sync();
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer");
    this.addEventListener("hp-hide", this._handleHideRequest);
    this.addEventListener("click", this._markPath, true);
    this.addEventListener("keydown", this._markPath, true);
    this._modal.connect();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._modal.disconnect();
    this.removeEventListener("hp-hide", this._handleHideRequest);
    this.removeEventListener("click", this._markPath, true);
    this.removeEventListener("keydown", this._markPath, true);
  }

  // hp-hide bubbles, so it also arrives from a drawer nested in the content. It asks the first
  // drawer on the event path to hide: the one it was dispatched on, or the one around the element
  // that dispatched it.
  private _handleHideRequest = (event: Event) => {
    if ((event.composedPath() as Element[]).find(isDrawer) === this) this._modal.close();
  };

  // A close button emits no event of its own: an hp-hide from it would reach the
  // listeners of the drawer next to the one that the drawer emits. It calls hide() on
  // the drawer that marked the click or the key press that it handles.
  private _markPath = (event: Event) => {
    drawerOnPath.set(event, this);
  };

  /** Public API */
  show() {
    this._modal.open();
  }

  hide() {
    this._modal.close();
  }

  toggle() {
    if (this._modal.isOpen) this._modal.close();
    else this._modal.open();
  }

  get isOpen() {
    return this._modal.isOpen;
  }
}

@customElement("hp-drawer-trigger")
export class HeadlessDrawerTrigger extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-trigger");
    if (!this.hasAttribute("role")) this.setAttribute("role", "button");
    if (!this.disabled && !this.hasAttribute("tabindex")) this.setAttribute("tabindex", "0");
    this.addEventListener("keydown", this._handleKeyDown);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("keydown", this._handleKeyDown);
    reportPart(this);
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
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-drawer-backdrop")
export class HeadlessDrawerBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-backdrop");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-drawer-title")
export class HeadlessDrawerTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-title");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-drawer-description")
export class HeadlessDrawerDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "drawer-description");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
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
