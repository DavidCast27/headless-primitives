import { deepActiveElement, isWithin } from "./composed-tree.js";
// That module exports this one too. It works because the class is used only when a modal opens.
import { FocusTrap } from "./index.js";
import { Layer, type LayerOptions } from "./layer.js";
import { ownPart, Parts, setReference } from "./parts.js";
import { lockPageScroll, unlockPageScroll } from "./scroll-lock.js";

export interface ModalOptions extends Pick<LayerOptions, "escape" | "outsidePress"> {
  /** The element of the component. */
  root: HTMLElement;
  /** What the tags of its parts start with. `hp-dialog` has `hp-dialog-content`, for example. */
  name: string;
  /** Writes what only this component has on its parts. It can run again with nothing changed. */
  onSync?(content: HTMLElement | null, backdrop: HTMLElement | null): void;
  /** What gets the focus when it opens. Defaults to the first element inside that takes it. */
  initialFocus?(): HTMLElement | undefined;
  onOpen(): void;
  onClose(): void;
}

function setState(part: HTMLElement | null, isOpen: boolean) {
  part?.setAttribute("data-state", isOpen ? "open" : "closed");
}

function setContentState(content: HTMLElement | null, isOpen: boolean) {
  setState(content, isOpen);
  if (isOpen) content?.removeAttribute("aria-hidden");
  else content?.setAttribute("aria-hidden", "true");
}

function setTriggerState(
  trigger: HTMLElement | null,
  isOpen: boolean,
  content?: HTMLElement | null,
) {
  if (!trigger) return;
  const wasOpen = trigger.getAttribute("aria-expanded") === "true";
  trigger.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) setReference(trigger, "aria-controls", content);
  // Also in a copy of an open one. What the author gave to one that is closed stays.
  else if (wasOpen) trigger.removeAttribute("aria-controls");
}

/**
 * What `hp-dialog`, `hp-alert-dialog` and `hp-drawer` share: it opens and closes, and keeps the
 * state on the parts of the moment, which can arrive, leave or be replaced also while it is open.
 * The parts call `reportPart()`.
 *
 * @internal
 */
export class Modal {
  private readonly _options: ModalOptions;
  private readonly _parts: Parts;
  private readonly _layer: Layer;
  private _isOpen = false;
  /** Out of the page, or back in it and its layer not yet. */
  private _isAway = true;
  private _scrollPosition = 0;
  // The parts of the last sync. They are told apart by reference: a mark in the DOM is copied by
  // cloneNode(), and a listener is not.
  private _trigger: HTMLElement | null = null;
  private _backdrop: HTMLElement | null = null;
  private _content: HTMLElement | null = null;
  /** The content that keeps the focus, with its trap. */
  private _trapped: HTMLElement | null = null;
  private _trap: FocusTrap | null = null;
  /** What had the focus when it opened, if it was the trigger or something in it. */
  private _opener: HTMLElement | null = null;

  constructor(options: ModalOptions) {
    this._options = options;
    const { root, name, escape, outsidePress } = options;
    this._parts = new Parts({
      root,
      names: ["trigger", "backdrop", "content", "title", "description"].map(
        (part) => `${name}-${part}`,
      ),
      onChange: () => {
        this.sync();
        // What is inside a new content connects after it, and cannot take the focus until then.
        if (this._isOpen) queueMicrotask(() => this._syncTrap());
      },
    });
    this._layer = new Layer({
      root,
      // Open before its content arrives, it still uses an Escape.
      content: () => this._content ?? root,
      trigger: () => this._trigger,
      backdrop: () => this._backdrop,
      modal: true,
      escape,
      outsidePress,
      focusOut: "ignore",
      scroll: "ignore",
      // The focus trap gives it back.
      returnFocus: null,
      onClose: () => this.close(),
    });
  }

  get isOpen(): boolean {
    return this._isOpen;
  }

  /** For `connectedCallback()`. One that was moved while open stays open. */
  connect(): void {
    this._parts.connect();
    this.sync();
    // It closes if the layer around it closed in the meantime.
    this._layer.reconnect();
    this._isAway = false;
    if (this._isOpen) {
      lockPageScroll(this._options.root);
      this._syncTrap();
    }
    requestAnimationFrame(() => this.sync());
  }

  /**
   * For `disconnectedCallback()`. The focus trap listens on the document and the scroll lock is on
   * the body, so they would outlive the element.
   */
  disconnect(): void {
    this._parts.disconnect();
    this._layer.disconnect();
    this._isAway = true;
    if (!this._isOpen) return;
    this._syncTrap();
    unlockPageScroll(this._options.root);
  }

  open(): void {
    // Also when it is open: then the press in progress does not close it.
    this._layer.open();
    if (this._isOpen) return;
    this._isOpen = true;
    this.sync();

    const { root, onOpen } = this._options;
    const focused = deepActiveElement(root) as HTMLElement | null;
    this._opener = focused && isWithin(focused, this._trigger) ? focused : null;
    this._scrollPosition = window.scrollY;
    if (!this._isAway) lockPageScroll(root);
    this._syncTrap();
    onOpen();
  }

  close(): void {
    // Closes what is open inside first. A listener of the page that runs then can close it, and
    // open it again.
    this._layer.close();
    if (!this._isOpen || this._layer.isOpen) return;
    this._isOpen = false;
    this.sync();

    unlockPageScroll(this._options.root);
    // The page is not locked while this is away, and the user could scroll.
    if (!this._isAway) window.scrollTo(0, this._scrollPosition);
    this._syncTrap();
    this._returnFocus();
    this._options.onClose();
  }

  /** Writes the state on the parts of the moment. */
  sync(): void {
    const { root, name, onSync } = this._options;
    const isOpen = this._isOpen;
    const part = (of: string) => ownPart(root, `${name}-${of}`);
    const [trigger, backdrop, content] = [part("trigger"), part("backdrop"), part("content")];

    // A part that left is closed: nothing would close it there.
    if (trigger !== this._trigger) {
      this._trigger?.removeEventListener("click", this._handleTriggerClick);
      setTriggerState(this._trigger, false);
      trigger?.addEventListener("click", this._handleTriggerClick);
    }
    if (backdrop !== this._backdrop) setState(this._backdrop, false);
    if (content !== this._content) setContentState(this._content, false);
    [this._trigger, this._backdrop, this._content] = [trigger, backdrop, content];

    backdrop?.setAttribute("data-hp-backdrop", "");
    setState(backdrop, isOpen);
    if (content) {
      content.setAttribute("aria-modal", "true");
      content.setAttribute("data-hp-overlay-content", "");
      setReference(content, "aria-labelledby", part("title"));
      setReference(content, "aria-describedby", part("description"));
      setContentState(content, isOpen);
    }
    setTriggerState(trigger, isOpen, content);
    onSync?.(content, backdrop);
  }

  private _handleTriggerClick = (event: Event) => {
    const { disabled } = event.currentTarget as HTMLElement & { disabled?: boolean };
    if (!disabled) this.open();
  };

  /** Keeps the focus in the content of the moment while it is open in the page. */
  private _syncTrap() {
    const content = this._isOpen && !this._isAway ? this._content : null;
    if (content === this._trapped) return;
    const { root, initialFocus } = this._options;
    const old = this._trap;
    // When the content is replaced, another modal that opened over this one can have the focus.
    const over = old && (deepActiveElement(root) as HTMLElement | null);
    this._trapped = content;
    this._trap = content && new FocusTrap(content);
    old?.deactivate();

    const focused = deepActiveElement(root);
    this._trap?.activate();
    // A focus handler of the page can close it, or open it again.
    if (!content || this._trapped !== content) return;
    const holder = over?.closest('[aria-modal="true"][data-state="open"]');
    if (holder && !isWithin(content, holder)) return over!.focus({ preventScroll: true });
    initialFocus?.()?.focus();
    // Nothing inside took it. Left behind, the keys would go to what is there.
    const isStill = focused === deepActiveElement(root);
    if (isStill && !(focused && isWithin(focused, content))) content.focus({ preventScroll: true });
  }

  /** For what the trap cannot do: the opener was replaced, or the content came with the focus. */
  private _returnFocus() {
    const opener = this._opener;
    if (!opener || this._isOpen) return;
    const focused = deepActiveElement(this._options.root);
    const isLost = !focused || focused === document.body || isWithin(focused, this._content);
    if (!opener.isConnected) this._trigger?.focus({ preventScroll: true });
    else if (isLost) opener.focus({ preventScroll: true });
  }
}
