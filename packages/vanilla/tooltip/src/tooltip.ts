/**
 * Headless Tooltip Primitive
 *
 * Accessible floating label shown on hover and on the focus of the keyboard.
 * Uses HeadlessElement (LitElement light DOM) + @customElement + @property decorators.
 * Visibility driven by data-state + base.css [data-hp-tooltip-content].
 */
import {
  HeadlessElement,
  Layer,
  customElement,
  hasFocusRing,
  syncTriggerTabindex,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

/** Elements that take the focus with no tabindex. */
const NATIVE_CONTROLS =
  "a[href], area[href], button, input:not([type='hidden']), select, textarea, summary, iframe, " +
  "audio[controls], video[controls], [contenteditable]:not([contenteditable='false'])";

/** Elements that Tab can stop on, going by their markup alone. */
const TAB_STOPS = `${NATIVE_CONTROLS}, [tabindex]`;

/** `[disabled]` is for the engines that do not answer `:disabled`. */
const DISABLED =
  ":disabled, button[disabled], input[disabled], select[disabled], textarea[disabled]";

/**
 * Widgets that keep one tab stop and write `tabindex="-1"` on the rest of their items,
 * which the arrow keys reach.
 */
const COMPOSITES =
  "[role='toolbar'], [role='tablist'], [role='radiogroup'], [role='menubar'], [role='menu'], " +
  "[role='listbox'], [role='tree'], [role='grid'], [role='treegrid'], hp-toggle-group";

/**
 * What a composite takes for one of its items: a native control, or an element with the
 * role of one. Arrow keys do not reach any other element with a negative tabindex.
 */
const COMPOSITE_ITEMS =
  `${NATIVE_CONTROLS}, ` +
  ["button", "checkbox", "radio", "switch", "combobox", "tab", "option", "treeitem", "gridcell"]
    .concat(["menuitem", "menuitemcheckbox", "menuitemradio", "link", "slider", "spinbutton"])
    .map((role) => `[role='${role}']`)
    .join(", ");

/** Content that opens over the page. What is inside it is not what the trigger wraps. */
const POPUPS =
  "[role='menu'], [role='listbox'], [role='dialog'], [role='alertdialog'], [role='tooltip'], " +
  "dialog, [popover], [data-hp-overlay-content], hp-select-content, hp-dropdown-menu-content, " +
  "hp-combobox-content, hp-context-menu-content, hp-navigation-menu-content";

/** What tells that the pointer moved. Into an iframe or out of the window, there is no mousemove. */
const POINTER_MOVES = ["mousemove", "mouseover", "mouseout"] as const;

/** Whether styles let the element show. Without `checkVisibility`, it is taken to. */
const isRendered = (el: Element) => el.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;

/** Whether an element between `trigger` and `el` matches. Above the trigger, none counts. */
function isBelow(trigger: HTMLElement, el: Element | null, selector: string) {
  const found = el?.closest(selector);
  return !!found && found !== trigger && trigger.contains(found);
}

/** The tabindex that the markup gives, or NaN. */
const tabindexOf = (el: Element) => parseInt(el.getAttribute("tabindex") ?? "", 10);

/** Whether the keyboard reaches the element: with Tab, or as an item of a composite. */
function isKeyboardStop(el: HTMLElement) {
  if (el.matches(DISABLED)) return false;
  const tabindex = tabindexOf(el);
  if (Number.isNaN(tabindex)) return el.matches(NATIVE_CONTROLS);
  // Only code can focus an element with a negative tabindex, unless it is an item of a
  // composite around it.
  if (tabindex >= 0) return true;
  return el.matches(COMPOSITE_ITEMS) && !!el.parentElement?.closest(COMPOSITES);
}

/**
 * The controls that the trigger wraps: the elements inside it that the keyboard reaches.
 * With one inside, the trigger is no tab stop, and they are the elements that the tooltip
 * describes.
 *
 * What is inside an element with `hidden` or `inert`, or inside a popup that a control of
 * the trigger opens, is not a control of the trigger. Neither is what styles do not render.
 */
function wrappedControls(trigger: HTMLElement, styles = true): HTMLElement[] {
  const candidates = Array.from(trigger.querySelectorAll<HTMLElement>(TAB_STOPS)).filter(
    (el) =>
      isKeyboardStop(el) &&
      !isBelow(trigger, el, "[hidden], [inert]") &&
      // A popup that Tab stops on is a control itself; what is inside it is not.
      !isBelow(trigger, tabindexOf(el) >= 0 ? el.parentElement : el, POPUPS),
  );
  // Styles tell nothing inside a trigger that is not rendered itself, as in a closed dialog.
  if (!styles || !candidates.length || !isRendered(trigger)) return candidates;
  return candidates.filter(isRendered);
}

const describedBy = (el: Element) =>
  (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);

function setDescribedBy(el: Element, ids: string[]) {
  if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
  else el.removeAttribute("aria-describedby");
}

@customElement("hp-tooltip")
export class HeadlessTooltip extends HeadlessElement {
  /** Delay in ms before showing the tooltip on hover. */
  @property({ type: Number, attribute: "show-delay" }) showDelay = 300;
  /** Delay in ms before hiding the tooltip after hover/blur. */
  @property({ type: Number, attribute: "hide-delay" }) hideDelay = 150;

  private _isVisible = false;
  private _showTimeout: number | null = null;
  private _hideTimeout: number | null = null;
  // Cache trigger ref so disconnectedCallback can safely remove listeners
  private _triggerEl: HTMLElement | null = null;
  /** The elements that got the id of the content in their aria-describedby. */
  private _described: { el: HTMLElement; id: string }[] = [];
  /** Whether the focus that is in the trigger has already shown the tooltip. */
  private _hasFocusShown = false;
  /** Focused when the window lost the focus: its return is not a new focus. */
  private _awayFrom: EventTarget | null = null;
  /** The last event of the pointer while it is on the trigger. */
  private _pointer: MouseEvent | null = null;
  /** The last event of the pointer since it went from the trigger onto the content, which then stays. */
  private _pointerOnContent: MouseEvent | null = null;
  private _layer: Layer = new Layer({
    root: this,
    // Shown before its content arrives, it still closes with an Escape.
    content: () => this._content ?? this,
    // The delays of the component decide about the pointer and the focus.
    focusOut: "ignore",
    outsidePress: "ignore",
    scroll: "ignore",
    returnFocus: null,
    closesWithOthers: true,
    holdsParent: false,
    // A container can hide the trigger while the tooltip is still open: the hide is pending, or
    // no mouseleave came. Nothing is on screen to dismiss, so the key is not used.
    isActive: () => this._isTriggerRendered,
    onClose: () => {
      this._clearTimeouts();
      this._hide();
    },
  });

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip");
    // Shown while it was out of the document.
    this._layer.reconnect();
    // Sync attach for tests (children already connected when parent fires connectedCallback
    // if they were appended before the parent was inserted into the document)
    this._attachTriggerListeners();
    // Double rAF covers VitePress/SSR hydration where children may arrive later
    requestAnimationFrame(() => {
      requestAnimationFrame(() => this._attachTriggerListeners());
    });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._clearTimeouts();
    // Removed or moved, it comes back closed: the pointer and the focus have left it.
    if (this._isVisible) {
      this._layer.close();
      this._setVisible(false);
    }
    this._hasFocusShown = false;
    this._awayFrom = null;
    this._pointer = null;
    this._triggerEl = null;
  }

  private _attachTriggerListeners() {
    const trigger = this.querySelector<HTMLElement>("hp-tooltip-trigger");
    if (!trigger || this._triggerEl === trigger) return; // already wired
    this._triggerEl = trigger;
    const opts = { signal: this.signal };
    trigger.addEventListener("mouseenter", this._handleMouseEnter, opts);
    trigger.addEventListener("mousemove", this._handleMouseMove, opts);
    trigger.addEventListener("mouseleave", this._handleMouseLeave, opts);
    // focus and blur do not bubble. Taken on capture, the trigger also sees them for the
    // elements inside it, such as a wrapped button.
    const focusOpts = { ...opts, capture: true };
    trigger.addEventListener("focus", this._handleFocus, focusOpts);
    trigger.addEventListener("blur", this._handleBlur, focusOpts);
    this._syncDescription();
  }

  /** @internal The content calls it when it connects, with the signal of that connection. */
  _attachContent(content: HTMLElement, signal: AbortSignal) {
    if (content !== this._content) return;
    content.addEventListener("mouseenter", this._handleContentEnter, { signal });
    content.addEventListener("mousemove", this._handleContentMove, { signal });
    content.addEventListener("mouseleave", this._handleContentLeave, { signal });
    // The entry animation moves it.
    content.addEventListener("animationend", this._checkStillPointer, { signal });
    content.addEventListener("click", this._handleContentClick, { signal });
    // Removed under the pointer, it gets no mouseleave.
    signal.addEventListener("abort", this._handleContentRemoved, { once: true });
    if (!this._isVisible) return;
    this._setVisible(true);
    // It can take the place of the one that the pointer was on. Safari tells it so only when the
    // pointer moves.
    if (!this._pointerOnContent || this._isOverContent(this._pointerOnContent)) return;
    this._forgetPointerOnContent();
    this._scheduleHide();
  }

  private get _content() {
    return this.querySelector<HTMLElement>("hp-tooltip-content");
  }

  private _clearTimeouts() {
    if (this._showTimeout) {
      clearTimeout(this._showTimeout);
      this._showTimeout = null;
    }
    if (this._hideTimeout) {
      clearTimeout(this._hideTimeout);
      this._hideTimeout = null;
    }
  }

  private get _isTriggerDisabled() {
    return Boolean((this._triggerEl as HeadlessTooltipTrigger | null)?.disabled);
  }

  /** Focus that moves between the trigger and the elements inside it neither shows nor hides. */
  private _staysInTrigger(event: FocusEvent) {
    const other = event.relatedTarget;
    return other instanceof Node && Boolean(this._triggerEl?.contains(other));
  }

  private _handleMouseMove = (event: MouseEvent) => {
    this._pointer = event;
  };

  private _handleMouseEnter = (event: MouseEvent) => {
    this._pointer = event;
    if (this._isTriggerDisabled) return;
    this._forgetPointerOnContent();
    this._clearTimeouts();
    this._showTimeout = window.setTimeout(() => {
      // It may have been disabled during the delay
      if (!this._isTriggerDisabled) this._show();
    }, this.showDelay);
  };

  private _handleMouseLeave = (event: MouseEvent) => {
    this._pointer = null;
    this._content?.removeAttribute("data-hp-covers-trigger");
    this._scheduleHide();
    // One jump from under the text to another part of it: the browser still saw through it.
    if (!this._isVisible || !this._isOverContent(event)) return;
    this._handleContentEnter(event);
    this._startPointerCheck();
  };

  private _handleContentRemoved = () => {
    if (this._pointerOnContent) this._startPointerCheck();
  };

  /** The content gets a mouseleave only after a move on it. Until then, the window tells. */
  private _startPointerCheck() {
    for (const type of POINTER_MOVES) {
      window.addEventListener(type, this._checkPointer, { capture: true, signal: this.signal });
    }
  }

  /** Runs until the pointer is off both the text and the trigger, or their own events tell. */
  private _checkPointer = (event: MouseEvent) => {
    // Out of the window, there is no element for it to go to.
    const isOut = event.type === "mouseout" && !event.relatedTarget;
    const under = isOut ? null : this._elementUnder(event);
    const isOnEither = [this._content, this._triggerEl].some((el) => under && el?.contains(under));
    if (!isOnEither) this._handleContentLeave(event);
  };

  private _endPointerCheck() {
    for (const type of POINTER_MOVES) {
      window.removeEventListener(type, this._checkPointer, true);
    }
  }

  private _forgetPointerOnContent() {
    this._pointerOnContent = null;
    this._endPointerCheck();
  }

  /** By its place: the event does not tell what it is on inside a closed shadow root. */
  private _elementUnder({ clientX, clientY }: MouseEvent) {
    const root = this.getRootNode() as Partial<DocumentOrShadowRoot>;
    return root.elementFromPoint?.(clientX, clientY) ?? null;
  }

  private _isOverContent(event: MouseEvent) {
    const under = this._elementUnder(event);
    return !!under && !!this._content?.contains(under);
  }

  private _scheduleHide() {
    this._clearTimeouts();
    this._hideTimeout = window.setTimeout(() => this._hide(), this.hideDelay);
  }

  /**
   * The pointer can move from the trigger onto the text (WCAG 1.4.13). One that only crosses the
   * text, without a pending hide, changes nothing.
   */
  private _handleContentEnter = (event: MouseEvent) => {
    this._endPointerCheck();
    this._letTriggerGetPointer(event);
    if (!this._isVisible || !this._hideTimeout) return;
    this._clearTimeouts();
    this._pointerOnContent = event;
  };

  private _handleContentMove = (event: MouseEvent) => {
    if (this._pointerOnContent) this._pointerOnContent = event;
    this._letTriggerGetPointer(event);
  };

  private _handleContentLeave = (event: MouseEvent) => {
    // From where it covers the trigger to a place with neither of the two.
    if (!this._triggerEl?.contains(event.relatedTarget as Node | null)) {
      this._content?.removeAttribute("data-hp-covers-trigger");
    }
    if (!this._pointerOnContent) return;
    this._forgetPointerOnContent();
    this._scheduleHide();
  };

  /** The text is no part of a label around the tooltip: a click on it is not for the control. */
  private _handleContentClick = (event: MouseEvent) => {
    const isOnControl = (event.target as Element).closest(NATIVE_CONTROLS);
    const path = event.composedPath();
    // The label can be outside the shadow root that holds the tooltip.
    const isInLabel = path
      .slice(path.indexOf(this))
      .some((el) => (el as Partial<Element>).localName === "label");
    if (isInLabel && !isOnControl) event.preventDefault();
  };

  /** The content can open under a pointer that does not move, which then sends no event. */
  private _checkStillPointer = () => {
    if (this._pointer) this._letTriggerGetPointer(this._pointer);
  };

  /**
   * With no place of its own, the content can cover the trigger. Where it does, the pointer goes
   * through it until it leaves the trigger, so that a click gets to what is under it.
   */
  private _letTriggerGetPointer = ({ clientX, clientY }: MouseEvent) => {
    const content = this._content;
    if (!content || !this._isVisible) return;
    const root = this.getRootNode() as Partial<DocumentOrShadowRoot>;
    const stack = root.elementsFromPoint?.(clientX, clientY) ?? [];
    const under = stack.find((el) => !content.contains(el));
    if (under !== stack[0] && this._triggerEl?.contains(under ?? null)) {
      content.setAttribute("data-hp-covers-trigger", "");
    }
  };

  private _handleFocus = (event: FocusEvent) => {
    const target = event.target as HTMLElement;
    const isBack = target === this._awayFrom;
    this._awayFrom = null;
    if (isBack) return;
    const staysInTrigger = this._staysInTrigger(event);
    // A trigger that held the focus gives up its tab stop as the focus moves on to the
    // control that it wraps: the description goes with it.
    if (staysInTrigger) this._syncDescription();
    if (this._isTriggerDisabled || !hasFocusRing(target)) return;
    // A click can have brought the focus in without showing it, and then the keyboard moves it to
    // another control. Not into the menu that one of them opened, or back from it.
    const isMenuMove = [target, event.relatedTarget].some((el) =>
      isBelow(this._triggerEl!, el as Element | null, POPUPS),
    );
    if (staysInTrigger && (this._hasFocusShown || isMenuMove)) return;
    this._hasFocusShown = true;
    this._clearTimeouts();
    this._show();
  };

  private _handleBlur = (event: FocusEvent) => {
    if (this._staysInTrigger(event)) return;
    // Still the active element: the window lost the focus, not the element.
    if (this._isActiveElement(event.target)) {
      this._awayFrom = event.target;
      window.addEventListener("focus", this._handleWindowFocus, {
        once: true,
        signal: this.signal,
      });
      return;
    }
    this._leaveFocus();
  };

  /** The page can move the focus while the window does not have it, with no event. */
  private _handleWindowFocus = () => {
    if (!this._awayFrom || this._isActiveElement(this._awayFrom)) return;
    this._awayFrom = null;
    this._leaveFocus();
  };

  private _leaveFocus() {
    this._hasFocusShown = false;
    // A press on the text, to select it, also takes the focus from the trigger.
    if (!this._pointerOnContent) this._scheduleHide();
  }

  private _isActiveElement(target: EventTarget | null) {
    return (this.getRootNode() as Partial<DocumentOrShadowRoot>).activeElement === target;
  }

  /**
   * Points `aria-describedby` at the content while the tooltip is visible: from every
   * control that the trigger wraps, and from the trigger if it wraps none or is a tab stop
   * itself. It does not follow the focus, which can move on into a menu that a control
   * opened.
   *
   * @internal The trigger calls it when what it wraps changes.
   */
  _syncDescription() {
    const trigger = this._triggerEl;
    const content = this._content;
    if (trigger && content && this._isVisible) {
      this._describe(this._elementsToDescribe(trigger), content.id);
    } else this._describe([]);
  }

  /**
   * Leaves the id of the content on `targets` and takes it from every other element that
   * got it from this tooltip. Only that id is added and removed, so what the author wrote
   * in the attribute stays.
   */
  private _describe(targets: HTMLElement[], id?: string) {
    this._described = this._described.filter((entry) => {
      if (entry.id === id && targets.includes(entry.el)) return true;
      setDescribedBy(
        entry.el,
        describedBy(entry.el).filter((other) => other !== entry.id),
      );
      return false;
    });
    if (!id) return;
    for (const el of targets) {
      const ids = describedBy(el);
      // Already there. If the author wrote it, it is not taken away on hide.
      if (ids.includes(id)) continue;
      setDescribedBy(el, [...ids, id]);
      if (!this._described.some((entry) => entry.el === el)) this._described.push({ el, id });
    }
  }

  private _elementsToDescribe(trigger: HTMLElement) {
    // Styles may have changed what the trigger wraps since it last looked.
    (trigger as Partial<HeadlessTooltipTrigger>)._syncTabindex?.();
    const controls = wrappedControls(trigger);
    const isTabStop = Number(trigger.getAttribute("tabindex") ?? -1) >= 0;
    return controls.length && !isTabStop ? controls : [trigger, ...controls];
  }

  /** Whether the trigger is on screen. Without `checkVisibility`, it is taken to be. */
  private get _isTriggerRendered() {
    return this._triggerEl?.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;
  }

  private _show() {
    if (this._isVisible) return;
    this._setVisible(true);
    this._checkStillPointer();
    this._layer.open();
    this.emit("open");
  }

  private _hide() {
    if (!this._isVisible) return;
    // First, so that a listener of what closes with it cannot get here again.
    this._isVisible = false;
    this._layer.close();
    this._setVisible(false);
    this.emit("close");
  }

  private _setVisible(visible: boolean) {
    this._isVisible = visible;
    const content = this._content;
    content?.setAttribute("data-state", visible ? "open" : "closed");
    content?.setAttribute("aria-hidden", String(!visible));
    if (visible) content?.removeAttribute("data-hp-unopened");
    else {
      content?.removeAttribute("data-hp-covers-trigger");
      this._forgetPointerOnContent();
    }
    this._syncDescription();
  }

  /** Public API */
  show() {
    this._show();
  }
  hide() {
    this._hide();
  }
}

/** Attributes that change whether an element inside the trigger is one of its controls. */
const OBSERVED_ATTRIBUTES = [
  "tabindex",
  "href",
  "disabled",
  "contenteditable",
  "controls",
  "type",
  "hidden",
  "inert",
  "role",
  "popover",
];

/** The connected triggers. */
const triggers = new Set<HeadlessTooltipTrigger>();

/** Styles change what a trigger wraps with no notice: each one looks again before Tab moves. */
function syncTriggersBeforeTab(event: KeyboardEvent) {
  if (event.key !== "Tab") return;
  for (const trigger of triggers) trigger._syncTabindex();
}

@customElement("hp-tooltip-trigger")
export class HeadlessTooltipTrigger extends HeadlessElement {
  @property({ type: Boolean, reflect: true }) disabled = false;

  private _observer: MutationObserver | null = null;
  /** Whether the page wrote or removed the tabindex: the trigger then leaves it alone. */
  private _authored = false;
  /** Whether the tabindex taken away while disabled was one of the author. */
  private _authorTabindexSaved = false;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip-trigger");
    if (!this._observer) {
      // What the markup brings is the author's.
      this._authored = this.hasAttribute("tabindex");
      // Kept for the life of the element: a tabindex written while it is detached counts.
      this._observer = new MutationObserver((records) => {
        this._readTabindexRecords(records);
        this._syncTabindex();
        // An open tooltip describes what the trigger wraps now.
        this.closest<HeadlessTooltip>("hp-tooltip")?._syncDescription?.();
      });
      this._observer.observe(this, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: OBSERVED_ATTRIBUTES,
      });
    }
    // By the markup alone: asking for styles here makes the browser compute them once for
    // every trigger that connects. They are looked at in the next frame.
    this._updateTabindex(false);
    requestAnimationFrame(this._syncTabindex);
    // With `disabled` set before `tabindex`, the attribute callback ran too early
    if (this.disabled) this._leaveTabSequence();

    // Styles change what the trigger wraps with no mutation to observe. It looks again
    // when the pointer or the focus reaches it, and before Tab moves the focus.
    const options = { signal: this.signal };
    this.addEventListener("mouseenter", this._syncTabindex, options);
    this.addEventListener("focus", this._syncTabindex, { ...options, capture: true });
    this.addEventListener("blur", this._syncTabindex, { ...options, capture: true });
    if (!triggers.size) document.addEventListener("keydown", syncTriggersBeforeTab, true);
    triggers.add(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    triggers.delete(this);
    if (!triggers.size) document.removeEventListener("keydown", syncTriggersBeforeTab, true);
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (name !== "disabled" || (old === null) === (next === null)) return;
    if (next !== null) {
      this.setAttribute("aria-disabled", "true");
      this._leaveTabSequence();
    } else {
      this.removeAttribute("aria-disabled");
      this._enterTabSequence();
    }
  }

  /** A tabindex that anyone else writes or removes on the trigger is theirs from then on. */
  private _readTabindexRecords(records = this._observer?.takeRecords() ?? []) {
    if (records.some((r) => r.target === this && r.attributeName === "tabindex")) {
      this._authored = true;
    }
  }

  private get _hasFocus() {
    return (this.getRootNode() as Partial<Document>).activeElement === this;
  }

  /** @internal hp-tooltip calls it before it describes what the trigger wraps. */
  _syncTabindex = () => this._updateTabindex(true);

  /**
   * A tab stop for the trigger only while it wraps no control, so that Tab stops once: on
   * the control, which is also the element that the tooltip describes.
   */
  private _updateTabindex(styles: boolean) {
    // The property and the attribute change at different times: either one counts.
    if (this.disabled || this.hasAttribute("disabled")) return;
    this._readTabindexRecords();
    if (this._authored) return;
    const needed = wrappedControls(this, styles).length === 0;
    if (needed === this.hasAttribute("tabindex")) return;
    // Taking it from the element with the focus would drop the focus to the page. It goes
    // when the focus leaves: the blur brings this method back.
    if (!needed && this._hasFocus) return;
    if (needed) this.setAttribute("tabindex", "0");
    else this.removeAttribute("tabindex");
    this._observer?.takeRecords();
  }

  private _leaveTabSequence() {
    this._readTabindexRecords();
    // Before the first connection, whatever is there came with the markup.
    if (this.hasAttribute("tabindex") && (this._authored || !this._observer)) {
      this._authorTabindexSaved = true;
    }
    syncTriggerTabindex(this, true);
    this._observer?.takeRecords();
  }

  private _enterTabSequence() {
    this._readTabindexRecords();
    // One written while it was disabled is the author's too
    const fromAuthor = this._authorTabindexSaved || this.hasAttribute("tabindex");
    this._authorTabindexSaved = false;
    syncTriggerTabindex(this, false);
    this._observer?.takeRecords();
    // The "0" that came back by default is given up again around a control. Any other
    // value is the one that hp-toolbar keeps for its items.
    this._authored = fromAuthor || this.getAttribute("tabindex") !== "0";
    this._syncTabindex();
  }
}

@customElement("hp-tooltip-content")
export class HeadlessTooltipContent extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "tooltip-content");
    this.setAttribute("data-hp-tooltip-content", "");
    this.setAttribute("role", "tooltip");
    this.setAttribute("data-state", "closed");
    // Tells base.css that there is no exit animation to wait for
    this.setAttribute("data-hp-unopened", "");
    this.setAttribute("aria-hidden", "true");
    if (!this.id) this.id = `hp-tooltip-${this.hpId}`;
    // It can arrive in a tooltip that is already shown.
    this.closest<HeadlessTooltip>("hp-tooltip")?._attachContent?.(this, this.signal);
  }
}
