import { composedPathOf, deepActiveElement, isWithin, shadowRootsAround } from "./composed-tree.js";
import {
  enterLayer,
  focusedAt,
  handleRootKeyDown,
  hasHoldingLayersInside,
  isInCurrentPress,
  keepOpenInPress,
  layerRegistry,
  layersInside,
  leaveLayer,
  listenForPresses,
  type LayerCloseReason,
  type LayerRecord,
} from "./layer-stack.js";
import {
  closeOldLayersIn,
  dismissOldModal,
  hasOldLayerInside,
  hasOldModalInside,
  oldModalOnTopIn,
  watchOldLayersInside,
} from "./old-layers.js";
import { isRendered } from "./rendered.js";
import { isScrollContainer } from "./scroll-container.js";

export type { LayerCloseReason } from "./layer-stack.js";

/** The open content of a modal that is not a layer: one of the page, or of an older package. */
const OPEN_MODAL = '[aria-modal="true"][data-state="open"]';

export interface LayerOptions {
  /** The element of the component. The `disabled` attribute on it closes an open layer. */
  root: HTMLElement;
  /**
   * What the layer shows. Read on each use, so a replaced part needs no new layer. If the layer
   * can open before its content arrives, return `root` until then: with `null` it does not open.
   */
  content(): HTMLElement | null;
  /** Counts as inside, and gets the focus back. */
  trigger?(): HTMLElement | null;
  /** A press on it closes the layer. Only with `modal`. */
  backdrop?(): HTMLElement | null;
  /**
   * The layer has closed: the component writes its state and emits its own event here. It can
   * open the layer again. Never runs for `close()`.
   */
  onClose(reason: LayerCloseReason, event?: Event): void;
  /** The last layer inside has closed or left. Runs in a microtask. */
  onLayersInsideClosed?(): void;

  /** Takes every press outside, and only one on a backdrop closes it. Defaults to `false`. */
  modal?: boolean;
  /**
   * With `"block"`, the layer uses the key and stays open. Defaults to `"close"`. The key is not
   * for the layer while a native modal `<dialog>` is open over it or inside it.
   *
   * With the focus inside, an element of the layer can cancel the key to keep the layer open.
   * Above `root` the key is already cancelled: there only `stopPropagation()` keeps it open.
   */
  escape?: "close" | "block";
  /**
   * With `"block"`, the layer stays open and so do the ones below. With `"ignore"`, the press is
   * only for the ones below. Defaults to `"close"`.
   */
  outsidePress?: "close" | "block" | "ignore";
  /**
   * `"click"`, the default, closes after the handlers of the click, and only if the press starts
   * and ends outside. `"pointerdown"` closes when it starts: see `isClosedByPress`.
   */
  pressEvent?: "click" | "pointerdown";
  /** With `"close"`, the default, it closes when the focus goes from inside to an element outside. */
  focusOut?: "close" | "ignore";
  /**
   * With `"close"`, the default, it closes when the page or a container that the user can scroll
   * moves the trigger, or when the window is resized.
   */
  scroll?: "close" | "ignore";
  /** Defaults to the content or the trigger. */
  isInside?(path: readonly EventTarget[]): boolean;
  /**
   * Gives the focus back, without a scroll. Runs before `onClose`, and only when the focus is
   * inside and not on the trigger, or nowhere after an Escape. Defaults to focusing the trigger.
   * With `null`, the focus does not move.
   */
  returnFocus?: (() => void) | null;
  /**
   * Whether it can use an Escape now. Defaults to whether the content is rendered. It never uses
   * one, whatever this says, while its content is inside an element with `inert`, or while it has
   * such a layer inside. One with `holdsParent: false` does not count.
   */
  isActive?(): boolean;
  /**
   * Also closes with an Escape that something else uses, so it takes the key before the elements
   * inside. Defaults to `false`.
   */
  closesWithOthers?: boolean;
  /** Whether it counts in `hasLayersInside` of the layers around it. Defaults to `true`. */
  holdsParent?: boolean;
}

/**
 * Decides when something that opens over the page closes: Escape, a press outside, the focus
 * leaving, a scroll, or the layer around it. All the open layers of the page share one order,
 * so that one key or one press closes only what it should.
 */
export class Layer {
  private _options: LayerOptions;
  /** This opening. An element that leaves the document while it is open keeps it. */
  private _record: LayerRecord | null = null;
  /** Ends every listener of this opening. Without it, the layer is not in the shared order. */
  private _scope: AbortController | null = null;
  private _isClosing = false;
  /** The last opening, if a press outside closed it. */
  private _closedByPress: LayerRecord | null = null;
  private _gaveFocusBack = false;
  /** Whether the focus was last inside. */
  private _hadFocus = false;
  /**
   * Whether the `disabled` property was set when it opened in the document, until its attribute has
   * come. `null` before that.
   */
  private _openedDisabled: boolean | null = null;
  private _ignoredScroll: object | null = null;

  constructor(options: LayerOptions) {
    this._options = options;
    listenForPresses();
  }

  /** Also `true` while the element is out of the document. */
  get isOpen(): boolean {
    return this._record !== null;
  }

  /** Whether a layer is open inside, of the ones with `holdsParent`. */
  get hasLayersInside(): boolean {
    const record = this._record;
    if (!record) return false;
    return (
      hasHoldingLayersInside(record) || hasOldLayerInside(record.content(), layerRegistry().open)
    );
  }

  /**
   * Whether a modal is open inside: a layer with `modal`, or content of the page with
   * `aria-modal="true"` and `data-state="open"`.
   */
  get hasModalInside(): boolean {
    const record = this._record;
    if (!record) return false;
    return (
      layersInside(record).some((inner) => inner.modal) ||
      !!record.content()?.querySelector(OPEN_MODAL)
    );
  }

  /**
   * Whether the press in progress has closed it, up to the handlers of its click. For a method
   * that toggles, with `pressEvent: "pointerdown"`: a button of the page that calls it on `click`
   * finds the layer closed by its own press, and opening it again would make it impossible to
   * close from there.
   */
  get isClosedByPress(): boolean {
    return !this._record && !!this._closedByPress && isInCurrentPress(this._closedByPress);
  }

  /**
   * Call it when the content is visible. With no content it does nothing. On a layer that is
   * already open, it says that the press in progress must not close it: call it only when
   * something asks to open.
   */
  open(): void {
    if (this._record) return keepOpenInPress(this._record);
    if (!this._options.content()) return;
    this._record = this._createRecord();
    this._closedByPress = null;
    this._hadFocus = false;
    this._openedDisabled = null;
    this._enter();
  }

  /**
   * For a close that the component decides. Closes the layers inside and gives the focus back,
   * so call it before the content is hidden. Does not call `onClose`.
   */
  close(): void {
    // From a callback of a close in progress, this one ends it.
    if (this._record && this._prepareToClose(this._record)) this._end();
  }

  /** Runs an action whose scroll must not close the layer, or the ones around it. */
  ignoreScroll(action: () => void): void {
    const token = {};
    this._ignoredScroll = token;
    try {
      action();
    } finally {
      // The browser sends the event of the scroll in the next frame, before its callbacks.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (this._ignoredScroll === token) this._ignoredScroll = null;
        });
      });
    }
  }

  /** For `disconnectedCallback`. An open layer keeps its state. */
  disconnect(): void {
    this._leave();
  }

  /**
   * For `connectedCallback`. An open layer goes back to its place in the order, or closes if the
   * one around it has closed in the meantime.
   */
  reconnect(): void {
    if (!this._record || this._scope) return;
    const { root } = this._options;
    const isParentClosed = [...this._record.around].some(
      (outer) => !outer.isOpen() && isWithin(root, outer.content()),
    );
    this._enter();
    if (isParentClosed) this._closeFor("parent");
  }

  private _createRecord(): LayerRecord {
    const options = this._options;
    const record: LayerRecord = {
      root: options.root,
      modal: options.modal ?? false,
      escape: options.escape ?? "close",
      outsidePress: options.outsidePress ?? "close",
      pressEvent: options.pressEvent ?? "click",
      closesWithOthers: options.closesWithOthers ?? false,
      holdsParent: options.holdsParent ?? true,
      order: layerRegistry().opened++,
      around: new Set(),
      content: () => options.content(),
      backdrop: () => options.backdrop?.() ?? null,
      isOpen: () => this._record === record,
      isActive: () => this._isActive(),
      ignoresScroll: () => this._ignoredScroll !== null,
      contains: (path) => this._contains(path),
      requestClose: (reason, event) => {
        if (this._record !== record) return;
        // The copy that decides on a press looks for an old modal first, but an older one does not.
        const isOnBackdrop = record.modal && reason === "outside-press";
        const old = isOnBackdrop && oldModalOnTopIn(record, layerRegistry().open);
        if (old) dismissOldModal(old.root);
        else this._closeNow(reason, event);
      },
      layersInsideClosed: () => {
        if (!this.hasLayersInside) runSafely(() => options.onLayersInsideClosed?.());
      },
    };
    return record;
  }

  /** Whether it waits for an old modal inside, which is not above it in the shared order. */
  private _isUnderOldModal(): boolean {
    const { content, onLayersInsideClosed } = this._options;
    return !!onLayersInsideClosed && hasOldModalInside(content(), layerRegistry().open);
  }

  private _isActive(): boolean {
    if (this._isUnderOldModal()) return false;
    if (this._options.isActive) return this._options.isActive();
    const content = this._options.content();
    return content !== null && isRendered(content);
  }

  private _contains(path: readonly EventTarget[]): boolean {
    const options = this._options;
    if (this._isUnderOldModal()) return true;
    if (options.isInside) return options.isInside(path);
    return [options.content(), options.trigger?.()].some((part) => part && path.includes(part));
  }

  private _enter() {
    const record = this._record;
    const { root, focusOut = "close", scroll = "close" } = this._options;
    if (!record || !root.isConnected) return;

    this._scope = new AbortController();
    const { signal } = this._scope;
    enterLayer(record);

    root.addEventListener("keydown", (event) => handleRootKeyDown(record, event), { signal });

    this._openedDisabled ??= (root as { disabled?: unknown }).disabled === true;
    // The page can write again the value that it had when the layer opened.
    let wasDisabled = root.hasAttribute("disabled") || this._openedDisabled;
    if (this._openedDisabled) {
      // Lit writes the attribute in a microtask, so by the next task it is there or never comes.
      setTimeout(() => {
        this._openedDisabled = false;
        wasDisabled = root.hasAttribute("disabled");
      });
    }
    const disabled = new MutationObserver(() => {
      const isDisabled = root.hasAttribute("disabled");
      if (isDisabled && !wasDisabled) this._closeFor("disabled");
      wasDisabled = isDisabled;
    });
    disabled.observe(root, { attributeFilter: ["disabled"] });
    signal.addEventListener("abort", () => disabled.disconnect());

    if (this._options.onLayersInsideClosed) {
      watchOldLayersInside(record, layerRegistry().open, () => record.layersInsideClosed(), signal);
    }

    // A focus that moves inside one shadow root, and every scroll in it, never leave it.
    const shadowRoots = shadowRootsAround(root);
    const options = { capture: true, signal };
    if (focusOut === "close") {
      const focused = deepActiveElement(root);
      if (focused && this._holdsFocus(record, composedPathOf(focused))) this._hadFocus = true;
      const closedHosts = shadowRoots.flatMap(({ mode, host }) => (mode === "closed" ? host : []));
      for (const scope of [document, ...shadowRoots]) {
        const handle = (event: Event) => {
          const path = event.composedPath();
          // From outside a closed shadow root it can be anything in it. The listener there knows.
          if (closedHosts.includes(path[0] as Element)) return;
          this._handleFocusIn(record, event, path);
        };
        scope.addEventListener("focusin", handle, options);
      }
    }
    if (scroll === "close") {
      for (const scope of [window, ...shadowRoots]) {
        scope.addEventListener("scroll", (event) => this._handleScroll(event), options);
      }
      window.addEventListener("resize", (event) => this._closeForMovement("resize", event), {
        signal,
      });
    }
  }

  private _leave() {
    this._scope?.abort();
    this._scope = null;
    if (this._record) leaveLayer(this._record);
  }

  private _end() {
    this._leave();
    this._record = null;
    this._isClosing = false;
    this._gaveFocusBack = false;
  }

  /** For what the layer hears by itself. Out of the document, it keeps its state. */
  private _closeFor(reason: LayerCloseReason, event?: Event) {
    // The signal has ended the listeners by then, but an old happy-dom does not know signals.
    if (this._scope) this._closeNow(reason, event);
  }

  private _closeNow(reason: LayerCloseReason, event?: Event) {
    const record = this._record;
    if (!record || this._isClosing) return;
    if (!this._prepareToClose(record, reason, event)) return;
    this._end();
    this._closedByPress = reason === "outside-press" ? record : null;
    runSafely(() => this._options.onClose(reason, event));
  }

  /** Returns whether the close goes on. A callback can end it with `close()`, and open again. */
  private _prepareToClose(record: LayerRecord, reason?: LayerCloseReason, event?: Event): boolean {
    this._isClosing = true;
    // Twice, because closing one can open another.
    for (let pass = 0; pass < 2; pass++) {
      for (const inner of layersInside(record)) {
        if (this._record !== record) return false;
        inner.requestClose("parent", event);
      }
    }
    if (this._record === record) runSafely(() => closeOldLayersIn(record.content()));
    if (this._record === record) this._giveFocusBack(record, reason, event);
    return this._record === record;
  }

  private _giveFocusBack(record: LayerRecord, reason?: LayerCloseReason, event?: Event) {
    const { returnFocus } = this._options;
    if (returnFocus === null || this._gaveFocusBack) return;
    // The press takes the focus to where it is.
    if (reason === "outside-press" && record.pressEvent === "pointerdown") return;

    const trigger = this._options.trigger?.() ?? null;
    const focused = deepActiveElement(record.root);
    if (!focused || focused === document.body) {
      if (reason !== "escape") return;
    } else {
      // The trigger stays visible, so the focus is not lost there.
      const path = composedPathOf(focused);
      if (!record.contains(path) || (trigger && path.includes(trigger))) return;
    }
    this._gaveFocusBack = true;
    // An overlay inside that closes with the click can take the focus from what was pressed.
    const pressed = focusedAt(event, record);
    if (pressed instanceof HTMLElement && pressed !== document.body) {
      if (!record.contains(composedPathOf(pressed))) return pressed.focus({ preventScroll: true });
    }
    runSafely(returnFocus ?? (() => trigger?.focus({ preventScroll: true })));
  }

  private _holdsFocus(record: LayerRecord, path: readonly EventTarget[]): boolean {
    return record.contains(path) || layersInside(record).some((inner) => inner.contains(path));
  }

  private _handleFocusIn(record: LayerRecord, event: Event, path: readonly EventTarget[]) {
    const hadFocus = this._hadFocus;
    const { press } = layerRegistry();
    this._hadFocus = this._holdsFocus(record, path);
    if (this._hadFocus) press?.focusLeft.delete(record);
    if (this._hadFocus || !hadFocus) return;
    // A listener that got the event first can have moved the focus back, as a focus guard does.
    // The event of that move came before this one.
    const focused = deepActiveElement(record.root);
    if (focused && this._holdsFocus(record, composedPathOf(focused))) {
      this._hadFocus = true;
      return;
    }
    // A press outside closes the layer with its click, if it has to.
    if (press?.holdsFocus) press.focusLeft.add(record);
    else this._closeFor("focus-out", event);
  }

  private _handleScroll(event: Event) {
    const [scroller] = event.composedPath();
    const anchor = this._options.trigger?.() ?? this._options.root;
    // The anchor does not move when it is what scrolls, as a field with a long text.
    const isMoved =
      !(scroller instanceof Element) ||
      (scroller !== anchor && isWithin(anchor, scroller) && isScrollContainer(scroller));
    if (isMoved) this._closeForMovement("scroll", event);
  }

  private _closeForMovement(reason: "scroll" | "resize", event: Event) {
    const record = this._record;
    if (!record) return;
    const inside = layersInside(record);
    if (reason === "scroll" && [record, ...inside].some((layer) => layer.ignoresScroll())) return;
    // The modal would be hidden with the layer.
    if (this.hasModalInside) return;
    this._closeFor(reason, event);
  }
}

/** An error in a callback is reported and does not stop the close of the other layers. */
function runSafely(callback: () => void) {
  try {
    callback();
  } catch (error) {
    setTimeout(() => {
      throw error;
    });
  }
}
