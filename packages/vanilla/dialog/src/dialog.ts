/**
 * Headless Dialog Primitive
 *
 * Modal overlay with focus trap and scroll lock.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility is driven exclusively by data-state + base.css — no inline visibility styles.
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

@customElement("hp-dialog")
export class HeadlessDialog extends HeadlessElement {
  private _modal = new Modal({
    root: this,
    name: "hp-dialog",
    onSync: (content) => {
      if (content && !content.hasAttribute("role")) content.setAttribute("role", "dialog");
    },
    onOpen: () => this.emit("open"),
    onClose: () => this.emit("close"),
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog");
    this.addEventListener("hp-close", this._handleCloseRequest);
    this.addEventListener("click", this._markPath, true);
    this.addEventListener("keydown", this._markPath, true);
    this._modal.connect();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._modal.disconnect();
    this.removeEventListener("hp-close", this._handleCloseRequest);
    this.removeEventListener("click", this._markPath, true);
    this.removeEventListener("keydown", this._markPath, true);
  }

  // hp-close bubbles, so it also arrives from components nested in the content
  // (a select, another dialog). Only one dispatched on this dialog asks it to close.
  private _handleCloseRequest = (event: Event) => {
    if (event.target === this) this._modal.close();
  };

  // A close button emits no event of its own: an hp-close from it would reach the
  // listeners of the dialog next to the one that the dialog emits. It calls close() on
  // the dialog that marked the click or the key press that it handles.
  private _markPath = (event: Event) => {
    dialogOnPath.set(event, this);
  };

  /** Public API */
  open() {
    this._modal.open();
  }
  close() {
    this._modal.close();
  }
}

@customElement("hp-dialog-trigger")
export class HeadlessDialogTrigger extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-trigger");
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

@customElement("hp-dialog-content")
export class HeadlessDialogContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-content");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-dialog-backdrop")
export class HeadlessDialogBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-backdrop");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-dialog-title")
export class HeadlessDialogTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-title");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-dialog-description")
export class HeadlessDialogDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "dialog-description");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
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
