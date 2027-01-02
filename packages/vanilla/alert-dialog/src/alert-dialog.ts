/**
 * Headless Alert Dialog Primitive
 *
 * Modal overlay for destructive confirmations following the W3C Alert Dialog pattern:
 * https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/
 *
 * Differences vs <hp-dialog>:
 * - role="alertdialog" applied unconditionally on content
 * - ESC key NEVER closes: the layer uses it and stays open
 * - Backdrop click NEVER closes
 * - Initial focus lands on <hp-alert-dialog-cancel> (W3C APG default)
 * - Provides <hp-alert-dialog-cancel> + <hp-alert-dialog-action> with hp-cancel / hp-action events
 *
 * Visibility is driven exclusively by data-state + base.css — no inline visibility styles.
 */
import {
  HeadlessElement,
  Modal,
  customElement,
  ensureId,
  ownParts,
  reportPart,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-alert-dialog")
export class HeadlessAlertDialog extends HeadlessElement {
  private _modal = new Modal({
    root: this,
    name: "hp-alert-dialog",
    // It asks for an answer: a key or a press outside is not one.
    escape: "block",
    outsidePress: "block",
    // Always: the author cannot make it less than an alert.
    onSync: (content) => content?.setAttribute("role", "alertdialog"),
    // W3C APG: on the safer control. With several, the last one.
    initialFocus: () => ownParts(this, "hp-alert-dialog-cancel").at(-1),
    onOpen: () => this.emit("open"),
    onClose: () => this.emit("close"),
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog");
    this.addEventListener("hp-close", this._handleCloseRequest);
    this.addEventListener("hp-cancel", this._handleCloseRequest);
    this.addEventListener("hp-action", this._handleCloseRequest);
    this._modal.connect();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._modal.disconnect();
    this.removeEventListener("hp-close", this._handleCloseRequest);
    this.removeEventListener("hp-cancel", this._handleCloseRequest);
    this.removeEventListener("hp-action", this._handleCloseRequest);
  }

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
    this._modal.close();
  };

  /** Public API */
  open() {
    this._modal.open();
  }
  close() {
    this._modal.close();
  }
}

@customElement("hp-alert-dialog-trigger")
export class HeadlessAlertDialogTrigger extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) disabled = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-trigger");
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

@customElement("hp-alert-dialog-content")
export class HeadlessAlertDialogContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-content");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-alert-dialog-backdrop")
export class HeadlessAlertDialogBackdrop extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-backdrop");
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-alert-dialog-title")
export class HeadlessAlertDialogTitle extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-title");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-alert-dialog-description")
export class HeadlessAlertDialogDescription extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-description");
    ensureId(this);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    reportPart(this);
  }
}

@customElement("hp-alert-dialog-cancel")
export class HeadlessAlertDialogCancel extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "alert-dialog-cancel");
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
