import {
  FormAssociatedElement,
  HeadlessElement,
  Layer,
  customElement,
  isComposing,
  positionOverlay,
  startPositionLoop,
  uid,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ComboboxChangeDetail, ComboboxHighlightDetail } from "./types.js";

/** Distance in px between the field and the list. */
const GAP = 6;

const HIGHLIGHT_KEYS = ["ArrowDown", "ArrowUp", "Home", "End"];
const CONTROLS = "a[href], button, input, select, textarea, label";
/** What takes its own press inside the field: also what the page makes focusable. */
const PRESSABLE = `${CONTROLS}, summary, [tabindex], [contenteditable], [role="button"]`;

/** The inputs in which the user writes text. The browser says "text" for a type that is not valid. */
const TEXT_TYPES = ["text", "search", "email", "tel", "url"];

/** The attributes that only the input in use has. */
const WRITTEN = [
  "role",
  "aria-expanded",
  "aria-autocomplete",
  "aria-controls",
  "aria-activedescendant",
  "aria-disabled",
];

/** Holds the `aria-labelledby` that the component wrote in the input. A copy has it too. */
const LABELS_MARK = "data-hp-combobox-labels";

const CUTS = /auto|scroll|hidden|clip|overlay/;

/** The properties that can make an element hold the `position: fixed` ones in it, when unset. */
const UNSET = {
  transform: "none",
  translate: "none",
  scale: "none",
  rotate: "none",
  perspective: "none",
  filter: "none",
  backdropFilter: "none",
  contain: "none",
  contentVisibility: "visible",
  containerType: "normal",
  willChange: "auto",
} as const;

/** Some values of them do not. Then a container counts that does not cut the list. */
function holdsFixed(style: CSSStyleDeclaration): boolean {
  return Object.entries(UNSET).some(([name, unset]) => {
    const value = style[name as keyof typeof UNSET];
    return !!value && value !== unset;
  });
}

function textInputsOf(element: Element): HTMLInputElement[] {
  return Array.from(element.querySelectorAll("input")).filter((input) =>
    TEXT_TYPES.includes(input.type),
  );
}

/** What a press inside `around` is on, from the inside out, also in a shadow root. */
function pressedIn(event: MouseEvent, around: Element): Element[] {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(around))
    .filter((node): node is Element => node instanceof Element);
}

/** Whether a press inside `option` is on a control in it. */
function isOnControl(event: MouseEvent, option: Element): boolean {
  return pressedIn(event, option).some((element) => element.matches(CONTROLS));
}

const LABEL_ID = "hp-combobox-label";
const labelsWithId = new WeakSet<Element>();

/** The id of a label of the page: its own, or a new one. A copy comes with the one of the original. */
function idOfLabel(label: Element): string {
  const isCopied = label.id.startsWith(`${LABEL_ID}-`) && !labelsWithId.has(label);
  if (!label.id || isCopied) {
    label.id = uid(LABEL_ID);
    labelsWithId.add(label);
  }
  return label.id;
}

/** Leaves the `aria-labelledby` that the page wrote. */
function removeLabels(input: HTMLInputElement) {
  const ids = input.getAttribute(LABELS_MARK);
  if (ids !== null && ids === input.getAttribute("aria-labelledby")) {
    input.removeAttribute("aria-labelledby");
  }
  input.removeAttribute(LABELS_MARK);
}

@customElement("hp-combobox-input")
export class HeadlessComboboxInput extends HeadlessElement {
  private _input: HTMLInputElement | null = null;
  /** The input that this element added, which gives way to one of the page. */
  private _addedInput: HTMLInputElement | null = null;
  private _observer: MutationObserver = new MutationObserver(() => this._syncInput());
  private _disabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    const wasDisabled = this._disabled;
    this._disabled = Boolean(v);
    this._sync();
    this.closest<HeadlessCombobox>("hp-combobox")?.["_syncDisabled"]?.(wasDisabled);
  }

  connectedCallback() {
    super.connectedCallback();
    this._observer.observe(this, { childList: true, subtree: true, attributeFilter: ["type"] });
    this._useInput(this._findInput());
    // The parser and some frameworks add the children after the element.
    queueMicrotask(() => this._syncInput());
    document.addEventListener("DOMContentLoaded", () => this._syncInput(), { signal: this.signal });
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._observer.disconnect();
  }

  /** The `<input>` in which the user writes. `null` while the one of the page can still arrive. */
  get nativeInput(): HTMLInputElement | null {
    return this._input;
  }

  private _findInput(): HTMLInputElement | null {
    const inputs = textInputsOf(this);
    return inputs.find((input) => input !== this._addedInput) ?? inputs[0] ?? null;
  }

  private _syncInput() {
    if (!this.isConnected) return;
    let input = this._findInput();
    if (!input && document.readyState !== "loading") {
      input = this._addedInput = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      this.append(input);
    }
    if (input !== this._input) this._useInput(input);
  }

  private _useInput(input: HTMLInputElement | null) {
    if (input !== this._addedInput) {
      this._addedInput?.remove();
      this._addedInput = null;
    }
    this._input = input;
    this._sync();
    this.closest<HeadlessCombobox>("hp-combobox")?.["_syncParts"]?.();
  }

  private _sync() {
    if (!this._input) return;
    this._input.disabled = this.disabled;
    this._input.setAttribute("aria-disabled", String(this.disabled));
  }
}

@customElement("hp-combobox-content")
export class HeadlessComboboxContent extends HeadlessElement {}

@customElement("hp-combobox-option")
export class HeadlessComboboxOption extends HeadlessElement {
  private _value = "";
  private _disabled = false;

  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v;
  }

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = Boolean(v);
    // hp-combobox writes the attribute first; keep it current from then on.
    if (this.hasAttribute("aria-disabled")) {
      this.setAttribute("aria-disabled", String(this._disabled));
    }
  }
}

@customElement("hp-combobox")
export class HeadlessCombobox extends FormAssociatedElement {
  private _inputControl: HeadlessComboboxInput | null = null;
  private _inputElement: HTMLInputElement | null = null;
  private _content: HeadlessComboboxContent | null = null;
  private _options: HeadlessComboboxOption[] = [];
  private _filteredOptions: HeadlessComboboxOption[] = [];
  private _open = false;
  private _value: string | null = null;
  /** The value when it first connects. `undefined` until then. */
  private _defaultValue: string | null | undefined;
  private _inputValue = "";
  /** Whether the text has to change to the one of `value`, whose option has not arrived. */
  private _awaitsOption = false;
  /** Whether the user wrote the text, and has not chosen an option since. */
  private _isTyped = false;
  /** Whether the text filters the list: only one that the user wrote or chose. */
  private _isFilter = true;
  /** Looks for that option, once a frame: the parser adds the options one by one. */
  private _optionObserver: MutationObserver = new MutationObserver(() => {
    this._frame ??= requestAnimationFrame(() => {
      this._frame = null;
      if (this._awaitsOption && this.isConnected) this._syncParts();
    });
  });
  private _frame: number | null = null;
  private _highlightedIndex = -1;
  private _highlighted: HeadlessComboboxOption | null = null;
  /**
   * The option that the keys or `openCombobox()` reached, also while the list is closed. Null once
   * something else decides the highlight: see `_restingIndex()`.
   */
  private _reached: HeadlessComboboxOption | null = null;
  /** The option that the keys highlighted, while the list is open and the text is the same. */
  private _keyChoice: HeadlessComboboxOption | null = null;
  /** Stops the position loop, while there is one. */
  private _positioning: AbortController | null = null;
  /**
   * The containers that the list starts level with, because it is too wide for them. Its options
   * are inside its border, and a scroll to one would move the container by that much with each key.
   */
  private _boxesInPlace: Element[] = [];
  /** Options that the page changes while the list is open can give it another size. */
  private _contentObserver: MutationObserver = new MutationObserver(() => {
    if (this._open) this._resetPosition();
  });
  private _boundInput: HTMLInputElement | null = null;
  private _isContentBound = false;
  private _isSelecting = false;
  private _suppressFocusOpen = false;
  /** Whether the window lost the focus while the input had it, and has not got it back. */
  private _isWindowAway = false;
  /** The last Tab, during its task: the browser moves the focus in it. */
  private _tab: KeyboardEvent | null = null;
  /** During the task of an Escape in the input: what it changes does not open the list. */
  private _isEscaping = false;
  private _prevOpen = false;
  /**
   * What contained the combobox, and was not closed, at a press that began in it. Null once
   * the press has its click.
   */
  private _pressPath: EventTarget[] | null = null;
  private _layer: Layer = new Layer({
    root: this,
    // Open before its content arrives, it still closes with an Escape or a scroll.
    content: () => this._content ?? this,
    trigger: () => this._inputElement,
    // Also the controls that the page puts beside the input, such as a button that clears it.
    isInside: (path) => path.includes(this),
    // Not when `open` is set to false, which moves the focus nowhere.
    returnFocus: () => {
      if (this._open) this._focusInput();
    },
    onClose: (reason) => {
      // A listener of hp-change can move the focus. hp-close comes after every one of them.
      if (reason !== "focus-out" || !this._isSelecting) this.open = false;
    },
  });

  private _wasDisabled = false;
  private _placeholder = "";

  @property({ type: String, reflect: true, useDefault: true })
  get placeholder(): string {
    return this._placeholder;
  }
  set placeholder(v: string) {
    this._placeholder = v ?? "";
    this._syncInputProps();
  }

  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }
  set open(v: boolean) {
    this._open = Boolean(v);
    // Also when it is open: then the press in progress does not close it.
    if (this._open) this._layer.open();
    else this._layer.close();
    // What closes with it can run code of the page, which can open it again.
    this._open = this._layer.isOpen;
    if (!this._open) this._keyChoice = null;
    this._sync();
  }

  @property({ type: String, reflect: true })
  get value(): string | null {
    return this._value;
  }
  set value(v: string | null) {
    // React clears a property with null or undefined.
    const value = v ?? null;
    // The same one again, as Vue writes on each render, leaves the list and what the user wrote.
    if (value !== null && value !== this._value) {
      this._isFilter = false;
      this._isTyped = false;
      this._reached = null;
    }
    if (value !== this._value || !this._isTyped) this._awaitsOption = value !== null;
    this._value = value;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("pointerdown", this._onPress, { capture: true });
    document.addEventListener("click", this._onClick, { capture: true });
    window.addEventListener("blur", this._onWindowBlur);
    window.addEventListener("focus", this._onWindowFocus);
    window.addEventListener("keydown", this._onWindowKeyDown, { capture: true });
    this.addEventListener("mousedown", this._onMouseDown);
    this.addEventListener("click", this._onLabelClick);
    this.addEventListener("input", this._onInputCapture, { capture: true });
    this.getRootNode().addEventListener("reset", this._onReset, { signal: this.signal });
    this.setAttribute("data-hp-component", "combobox");
    // The attribute follows the value, so it does not keep the default.
    if (this._defaultValue === undefined) this._defaultValue = this._value;
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
    this._syncParts();
    // A fieldset can disable it from the start, or where it is moved to.
    this.formDisabledCallback();
    requestAnimationFrame(() => this._syncParts());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("pointerdown", this._onPress, { capture: true });
    document.removeEventListener("click", this._onClick, { capture: true });
    window.removeEventListener("blur", this._onWindowBlur);
    window.removeEventListener("focus", this._onWindowFocus);
    window.removeEventListener("keydown", this._onWindowKeyDown, { capture: true });
    this._isWindowAway = false;
    this._pressPath = null;
    this._layer.disconnect();
    this._stopPositioning();
    this._optionObserver.disconnect();
  }

  override formDisabledCallback() {
    const wasDisabled = this._wasDisabled;
    this._wasDisabled = this.isDisabled;
    this._syncFormValue();
    this._syncDisabled(wasDisabled);
  }

  // As with a native control, neither of these reports a change. The browser has already put the
  // default text of the input in it.
  formResetCallback() {
    this._show(this._defaultValue ?? null, null);
  }

  formStateRestoreCallback(state: string, mode?: "restore" | "autocomplete") {
    const [value, text] = mode === "autocomplete" ? [state, null] : JSON.parse(state);
    this._show(value, text);
  }

  /** Without a text, it is the one of the option. */
  private _show(value: string | null, text: string | null) {
    this._inputValue = text ?? "";
    this._keyChoice = null;
    this._reached = null;
    this._isTyped = false;
    this.value = value;
    this._isFilter = false;
    if (text !== null) {
      this._awaitsOption = false;
      this._isTyped = true;
      this._inputValue = text;
    }
    this._sync();
  }

  // The input can be in another form than the combobox, with `form="id"`. The reset of that one
  // leaves the input empty, and the value as it is.
  private _onReset = (event: Event) => {
    if (event.target === this.form || event.target !== this._inputElement?.form) return;
    setTimeout(() => this._writeText());
  };

  private _setupRefs() {
    this._inputControl = this.querySelector("hp-combobox-input");
    this._content = this.querySelector("hp-combobox-content");
    this._options = Array.from(this.querySelectorAll("hp-combobox-option"));
    this._inputElement = this._inputControl
      ? (this._inputControl.nativeInput ?? null)
      : (textInputsOf(this)[0] ?? null);
  }

  /** Called by hp-combobox-input too, when it has another input. */
  private _syncParts() {
    this._setupRefs();
    this._bind();
    this._sync();
    this._syncLabel();
  }

  // A `<label>` around the combobox, or with its id, is the one of the combobox for the browser,
  // and what the user reaches is the input.
  private _syncLabel() {
    const input = this._inputElement;
    if (!input) return;
    const current = input.getAttribute("aria-labelledby");
    const isOwn = current === input.getAttribute(LABELS_MARK);
    const isNamed = !isOwn || input.hasAttribute("aria-label") || !!input.labels?.length;
    const labels = isNamed ? [] : Array.from(this.internals?.labels ?? []);
    const ids = labels.map((label) => idOfLabel(label as Element)).join(" ");
    if (!ids) {
      removeLabels(input);
    } else if (ids !== current) {
      input.setAttribute("aria-labelledby", ids);
      input.setAttribute(LABELS_MARK, ids);
    }
  }

  private _bind() {
    if (this._inputElement !== this._boundInput) {
      const listeners = {
        input: this._onInput,
        keydown: this._onInputKeyDown,
        focus: this._onInputFocus,
        click: this._onInputClick,
      };
      // The browser would offer its own list over this one.
      if (this._inputElement && !this._inputElement.hasAttribute("autocomplete")) {
        this._inputElement.autocomplete = "off";
      }
      for (const [name, listener] of Object.entries(listeners) as [string, EventListener][]) {
        this._boundInput?.removeEventListener(name, listener);
        this._inputElement?.addEventListener(name, listener);
      }
      // The one of before can stay in the page, for example when its type is no longer one of text.
      if (this._boundInput) {
        for (const name of WRITTEN) this._boundInput.removeAttribute(name);
        removeLabels(this._boundInput);
      }
      this._boundInput = this._inputElement;
    }

    if (this._content && !this._isContentBound) {
      this._content.addEventListener("click", this._onOptionClick as EventListener);
      this._content.addEventListener("mousedown", this._onContentMouseDown);
      this._isContentBound = true;
    }
  }

  /**
   * What the user sees as the field, or null while it is not rendered. Without `base.css`,
   * `hp-combobox-input` is inline, and smaller than the input in it.
   */
  private _fieldRect(): DOMRect | null {
    const rects = [this._inputControl, this._inputElement].flatMap((part) =>
      part && part.getClientRects().length > 0 ? [part.getBoundingClientRect()] : [],
    );
    if (rects.length === 0) return null;
    const left = Math.min(...rects.map((rect) => rect.left));
    const top = Math.min(...rects.map((rect) => rect.top));
    const right = Math.max(...rects.map((rect) => rect.right));
    const bottom = Math.max(...rects.map((rect) => rect.bottom));
    return new DOMRect(left, top, right - left, bottom - top);
  }

  // The same rules as in `hp-select`, and the side stays while the user types.
  private _computePosition() {
    const content = this._content;
    const rect = this._fieldRect();
    if (!rect || !content) return;
    const root = this.getBoundingClientRect();
    const margin = getComputedStyle(content);
    // `offsetWidth` is an integer: less than 1px is rounding.
    const isScaled = this.offsetWidth > 0 && Math.abs(root.width - this.offsetWidth) >= 1;
    const scale = isScaled ? root.width / this.offsetWidth : 1;
    const width = content.offsetWidth * scale;
    const height = content.offsetHeight * scale;
    // No option matches the text. It keeps its side for the next ones.
    if (height === 0 && content.hasAttribute("data-side")) return;
    const windowWidth = document.documentElement.clientWidth;

    // `positionOverlay` cancels the margins that the page gives the list: they are added here.
    const start = rect.left + (parseFloat(margin.marginLeft) || 0);
    const below = rect.bottom + GAP + (parseFloat(margin.marginTop) || 0);
    const above = rect.top - GAP - (parseFloat(margin.marginBottom) || 0);

    // Its gap is also the distance to the sides of the window, where a list as wide as its field
    // needs none. The list may leave the window as far as the combobox does, and no further. Moved
    // more than that, it would have more room in `hp-combobox` and its text would make it wider in
    // each frame.
    let gap = Math.min(0, root.left, windowWidth - root.right);
    const staysBelow = content.dataset.side !== "top" && window.innerHeight - below >= height;
    const fitsBeside = windowWidth - gap - start >= width;
    const clip = staysBelow && fitsBeside ? { top: 0, left: 0, boxes: [] } : this._clip(content);
    // No scroll gets to what a container cuts at its start. The list does not move past it: it goes
    // on out of the window on the other side, as its text does.
    const limit = Math.min(start, clip.left);
    if (windowWidth - gap - width < limit) gap = limit;
    this._boxesInPlace = gap === limit && limit < start ? clip.boxes : [];
    // `positionOverlay` chooses the side by the room, so the other one gets none.
    const isAbove = !staysBelow && height > 0 && above - height > clip.top;
    const top = isAbove ? above + gap : gap;
    const bottom = isAbove ? window.innerHeight - gap : below - gap;
    const around = { left: start, right: rect.right, top, bottom } as DOMRect;
    positionOverlay({
      anchor: { getClientRects: () => [around], getBoundingClientRect: () => around },
      content,
      align: "start",
      gap,
    });
  }

  /** Places the list as if it had never moved: how far it is changes the room that its text has. */
  private _resetPosition() {
    if (this._content) this._content.style.left = "0px";
    this._computePosition();
  }

  /** The containers that cut the list, and where they start. */
  private _clip(content: HTMLElement) {
    const clip = { top: 0, left: 0, boxes: [] as Element[] };
    let { position } = getComputedStyle(content);
    let node: Node | null = content;
    while ((node = (node as Element).assignedSlot ?? node.parentNode)) {
      if (node instanceof ShadowRoot) node = node.host;
      if (!(node instanceof Element) || node === document.body) break;
      const style = getComputedStyle(node);
      // What is out of the flow is not cut by what is between it and the element that holds it.
      const isHeld =
        position === "fixed" || (position === "absolute" && style.position === "static")
          ? holdsFixed(style)
          : true;
      if (!isHeld) continue;
      position = style.position;
      const rect = node.getBoundingClientRect();
      if (CUTS.test(style.overflowY)) clip.top = Math.max(clip.top, rect.top + node.clientTop);
      if (!CUTS.test(style.overflowX)) continue;
      clip.left = Math.max(clip.left, rect.left + node.clientLeft);
      clip.boxes.push(node);
    }
    return clip;
  }

  private _startPositioning() {
    if (this._positioning || !this.isConnected) return;
    this._positioning = new AbortController();
    startPositionLoop(() => this._computePosition(), this._positioning.signal);
    this._contentObserver.observe(this, { childList: true, characterData: true, subtree: true });
  }

  private _stopPositioning() {
    this._positioning?.abort();
    this._positioning = null;
    this._contentObserver.disconnect();
  }

  private _noteText(input: HTMLInputElement) {
    this._inputValue = input.value;
    this._awaitsOption = false;
    this._isTyped = true;
    this._isFilter = true;
    this._keyChoice = null;
    this._reached = null;
  }

  // A listener of the page on the input can be before the one of the component, and write the value
  // again, as Vue does when it renders. Without this, that brings the text of before back.
  private _onInputCapture = (event: Event) => {
    const input = this._inputElement;
    if (!input || event.target !== input) return;
    // That write filters the list too: see `_onInput`.
    if (this._open) this._layer.ignoreScroll(() => this._noteText(input));
    else this._noteText(input);
  };

  private _onInput = () => {
    if (!this._inputElement) return;
    // Again, as a listener of the page can change it.
    this._noteText(this._inputElement);
    if (!this._open && !this._isEscaping) {
      this.open = true;
    } else {
      // With fewer options the page may not be as tall, and scrolls back.
      this._layer.ignoreScroll(() => this._sync());
    }
  };

  private _onInputFocus = (event: FocusEvent) => {
    // The page can add a label later, and the browser does not tell.
    this._syncLabel();
    if (this.isDisabled || this._suppressFocusOpen || this._isWindowAway) return;
    if (this._isGivenBack(event)) return;
    this.open = true;
  };

  // The input that has the focus already gets no `focus` with a press.
  private _onInputClick = () => {
    if (!this._open) this.open = true;
  };

  // What the user sees as the field is hp-combobox-input, with its padding. A press around the
  // input is one on it: without this, the browser would take the focus to the page.
  private _onMouseDown = (event: MouseEvent) => {
    const field = this._inputControl;
    const input = this._inputElement;
    if (event.defaultPrevented || this._isBlocked) return;
    if (!field || !input || !event.composedPath().includes(field)) return;
    const isOnOther = pressedIn(event, field).some(
      (element) =>
        element.matches(PRESSABLE) &&
        !(element instanceof HTMLLabelElement && element.control === input),
    );
    if (isOnOther) return;
    event.preventDefault();
    this._pressInput(input, event.button);
  };

  // The browser and hp-label send the click on a label to the combobox itself.
  private _onLabelClick = (event: MouseEvent) => {
    const input = this._inputElement;
    if (event.target !== this || !input || this._isBlocked || this._isOnBackground(event)) return;
    this._pressInput(input);
  };

  /** Whether the user clicked the combobox itself. The click of a label has the point of the label. */
  private _isOnBackground({ isTrusted, clientX, clientY }: MouseEvent): boolean {
    const root = this.getRootNode() as Document | ShadowRoot;
    return isTrusted && this.contains(root.elementFromPoint(clientX, clientY));
  }

  private _pressInput(input: HTMLInputElement, button = 0) {
    input.focus({ preventScroll: true });
    // As with a click on the input, which opens the list also when it has the focus already.
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    if (button === 0 && activeElement === input && !this._open) this.open = true;
  }

  // The browser sends `focus` to the input again when the user comes back to the window, right
  // after the one of the window.
  private _onWindowBlur = () => {
    const root = this.getRootNode() as Document | ShadowRoot;
    this._isWindowAway = root.activeElement === this._inputElement;
  };

  private _onWindowFocus = () => {
    setTimeout(() => {
      this._isWindowAway = false;
    });
  };

  private _onWindowKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    this._tab = event;
    setTimeout(() => {
      if (this._tab === event) this._tab = null;
    });
  };

  // A menu or a modal that closes gives the focus back to what had it. The user did not go to
  // the input. A native `<dialog>` has already lost its `open` by then.
  private _isGivenBack(event: FocusEvent): boolean {
    const { relatedTarget } = event;
    if (!(relatedTarget instanceof Element)) return false;
    // The browser moves the focus with Tab after every listener of the key, if none cancels it.
    // Before that, it is the menu that moves it.
    const tab = this._tab;
    if (tab && !tab.defaultPrevented && tab.eventPhase === Event.NONE) return false;
    const layer = relatedTarget.closest('[role="menu"], [aria-modal="true"], dialog:not([open])');
    return layer !== null && !event.composedPath().includes(layer);
  }

  private _onInputKeyDown = (event: KeyboardEvent) => {
    // The browser removes the text of a search input with Escape, and sends `input` in this task.
    this._isEscaping = event.key === "Escape";
    if (this._isEscaping) setTimeout(() => (this._isEscaping = false));
    if (this.isDisabled || isComposing(event)) return;
    const key = event.key;
    if (key === "ArrowDown") {
      event.preventDefault();
      if (!this._open) {
        this.open = true;
        return;
      }
      this._moveActive(1);
    } else if (key === "ArrowUp") {
      event.preventDefault();
      if (!this._open) {
        this.open = true;
        return;
      }
      this._moveActive(-1);
    } else if (key === "Home") {
      event.preventDefault();
      this._moveToEdge("first");
    } else if (key === "End") {
      event.preventDefault();
      this._moveToEdge("last");
    } else if (key === "Enter") {
      if (this._open && this._highlightedIndex >= 0) {
        const option = this._filteredOptions[this._highlightedIndex];
        // It has the value already, and can not be chosen: as with no highlight, it is for the form.
        if (option?.disabled && option.value === this._value) return;
        event.preventDefault();
        if (option && !option.disabled) {
          this._selectOption(option);
        }
      }
    } else if (key === "Tab") {
      this._leaveWithTab(event);
    }
    if (this._open && HIGHLIGHT_KEYS.includes(key)) {
      this._keyChoice = this._filteredOptions[this._highlightedIndex] ?? null;
    }
  };

  // The browser moves the focus on from the input, so the event stays untouched. The highlighted
  // option is selected, as with Enter, only when the keys took the highlight there. Where the
  // list put it, on opening or while the user types, is not a choice of the user.
  private _leaveWithTab(event: KeyboardEvent) {
    // Ctrl+Tab and Meta+Tab are shortcuts of the browser or the system: the focus stays here.
    // Alt+Tab is not one of them: on macOS it moves the focus as Tab does.
    if (!this._open || event.defaultPrevented || event.ctrlKey || event.metaKey) return;
    const highlighted = this._filteredOptions[this._highlightedIndex];
    if (highlighted && !highlighted.disabled && highlighted === this._keyChoice) {
      this._selectOption(highlighted);
    } else {
      this.close();
    }
    // A listener of hp-change or hp-close can move the focus to another control. The browser
    // would go on from there, and so would the focus trap of a modal, which hears the key on the
    // document and does not look at whether it is cancelled.
    const { activeElement } = this.getRootNode() as Document | ShadowRoot;
    const isElsewhere = activeElement !== this._inputElement;
    if (isElsewhere && document.activeElement && document.activeElement !== document.body) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private _onOptionClick = (event: MouseEvent) => {
    const target = (event.target as HTMLElement).closest(
      "hp-combobox-option",
    ) as HeadlessComboboxOption | null;
    if (!target || target.disabled || this._isBlocked) return;
    // A label around the combobox would click the input, and that opens the list again. The
    // browser does not do it for a click on a control, which needs its click.
    if (this.closest("label") && !isOnControl(event, target)) event.preventDefault();
    // The press on an option took focus out of the input. It goes back before
    // hp-change, so that a listener can send it out of the combobox.
    try {
      this._focusInput();
    } finally {
      // Also when the input fails to take focus.
      this._selectOption(target);
    }
  };

  // A press on a disabled option would take the focus from the input, for example to the modal
  // around the combobox. From there, the next Tab would leave the list open.
  private _onContentMouseDown = (event: MouseEvent) => {
    const target = event.target as Element;
    const isOnDisabled = this._options.some((option) => {
      if (!option.disabled) return false;
      if (option.contains(target)) return !isOnControl(event, option);
      // `base.css` gives it `pointer-events: none`: the press goes to what is behind.
      if (!target.contains(option)) return false;
      const { left, right, top, bottom } = option.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      return x >= left && x < right && y >= top && y < bottom;
    });
    if (isOnDisabled) event.preventDefault();
  };

  /** Gives the input the text of `value`, if its option is there and has one. */
  private _showOption() {
    if (this._awaitsOption) {
      const option = this._options.find((option) => option.value === this._value);
      const text = option?.textContent?.trim();
      if (text !== undefined) this._inputValue = text;
      // The parser adds the option before its text.
      this._awaitsOption = !text;
    }
    if (!this._awaitsOption || !this.isConnected) this._optionObserver.disconnect();
    else
      this._optionObserver.observe(this, { childList: true, characterData: true, subtree: true });
  }

  private _filterOptions() {
    const search = this._isFilter ? this._inputValue.trim().toLowerCase() : "";
    this._filteredOptions = this._options.filter((option) => {
      const label = option.textContent?.trim().toLowerCase() || "";
      return search.length === 0 || label.includes(search);
    });
  }

  /**
   * Where the highlight is while the list is open. The only place that decides it, at every sync,
   * from options and never from a position that the list had before:
   *
   * 1. At the option that the user reached, or the one that is in its place if it has gone.
   * 2. With a text that the user wrote, at the first match.
   * 3. At the option of the value, so that Enter keeps it. At none if the value has no option.
   * 4. With no value and no text, at the first option.
   */
  private _restingIndex(): number {
    const options = this._filteredOptions;
    const isWritten = this._isTyped && this._isFilter;
    const hasValue = !isWritten && Boolean(this._value || this._inputValue);
    // To open the list again is to start again from the value.
    if (!this._prevOpen && hasValue) this._reached = null;
    if (this._reached) {
      const index = options.indexOf(this._reached);
      return index < 0 ? Math.min(this._highlightedIndex, options.length - 1) : index;
    }
    const first = options.length > 0 ? 0 : -1;
    if (isWritten) return first;
    const index = options.findIndex((option) => option.value === this._value);
    return index < 0 && !hasValue ? first : index;
  }

  private _syncOptions() {
    for (const option of this._options) {
      const visible = this._filteredOptions.includes(option);
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(option.value === this._value));
      option.setAttribute("aria-disabled", String(option.disabled));
      option.setAttribute("aria-hidden", String(!visible));
      option.setAttribute("data-state", visible ? "visible" : "hidden");
    }

    if (this._open) {
      // After the filter, which gives the list its size, and before the highlight, which scrolls to
      // where its option is.
      this._resetPosition();
      const index = this._restingIndex();
      const option = this._filteredOptions[index] ?? null;
      if (this._reached) this._reached = option;
      if (index !== this._highlightedIndex && option !== this._highlighted) {
        this._setActiveIndex(index);
      } else {
        // The same option, in another place, or in a list that is back at its start.
        const isMoved = index !== this._highlightedIndex || !this._prevOpen;
        this._highlightedIndex = index;
        if (option && isMoved) this._scrollToHighlighted(option);
      }
    }
    this._syncHighlighted();
  }

  // data-highlighted is on the option that aria-activedescendant names while the list
  // is open. While it is closed, neither of them is there. Focus stays in the input, so
  // data-highlighted is what the page styles.
  private _syncHighlighted() {
    const active = this._open ? (this._filteredOptions[this._highlightedIndex] ?? null) : null;
    if (active) {
      if (!active.id) active.id = `hp-combobox-option-${active.hpId}`;
      this._inputElement?.setAttribute("aria-activedescendant", active.id);
    } else {
      this._inputElement?.removeAttribute("aria-activedescendant");
    }
    if (active !== this._highlighted) this._highlighted?.removeAttribute("data-highlighted");
    active?.setAttribute("data-highlighted", "");
    this._highlighted = active;
  }

  private _setActiveIndex(index: number) {
    if (index < 0 || index >= this._filteredOptions.length) {
      this._highlightedIndex = -1;
      this._syncHighlighted();
      return;
    }

    this._highlightedIndex = index;
    const active = this._filteredOptions[index];
    if (!active) return;

    this._syncHighlighted();

    this._scrollToHighlighted(active);
    this._emitHighlight();
  }

  // The scroll may reach the page or a container of the input. It is instant so that it does
  // not last longer than the frames in which the layer ignores it, also where the page sets
  // `scroll-behavior: smooth`.
  private _scrollToHighlighted(option: HeadlessComboboxOption) {
    this._layer.ignoreScroll(() => {
      const boxes = this._boxesInPlace.map((box) => [box, box.scrollLeft] as const);
      option.scrollIntoView({ block: "nearest", behavior: "instant" });
      for (const [box, left] of boxes) box.scrollTo({ left, behavior: "instant" });
    });
  }

  private _moveActive(delta: number) {
    const { length } = this._filteredOptions;
    if (length === 0) return;
    // With no highlight, the last one is the one before the first.
    const from = this._highlightedIndex < 0 && delta < 0 ? 0 : this._highlightedIndex;
    this._setActiveIndex((from + delta + length) % length);
    this._reached = this._filteredOptions[this._highlightedIndex] ?? null;
  }

  private _moveToEdge(edge: "first" | "last") {
    if (this._filteredOptions.length === 0) return;
    const index = edge === "first" ? 0 : this._filteredOptions.length - 1;
    this._setActiveIndex(index);
    this._reached = this._filteredOptions[index] ?? null;
  }

  private _selectOption(option: HeadlessComboboxOption) {
    const label = option.textContent?.trim() || "";
    this._value = option.value;
    this._inputValue = label;
    this._awaitsOption = false;
    this._isTyped = false;
    this._isFilter = true;
    this._syncSelection();
    this._isSelecting = true;
    this._emitChange();
    this._isSelecting = false;
    this.close();
  }

  private _syncSelection() {
    for (const option of this._options) {
      option.setAttribute("aria-selected", String(option.value === this._value));
    }

    this._writeText();
    this._syncFormValue();
  }

  private _syncFormValue() {
    // An empty value is the one of an option, such as "None", or what the page writes to clear it.
    const isEmpty = this._value === "" && !this._options.some((option) => option.value === "");
    const entry = this.isDisabled || isEmpty ? null : this._value;
    // The text too: it can be another one than that of the value, which the user has not changed.
    const text = this._awaitsOption ? null : this._inputValue;
    this.setFormValue(entry, JSON.stringify([this._value, text]));
  }

  // Not the text that is already there: an email or a URL gives its text without the space that
  // the user has just typed at its end, and writing that would remove it.
  private _writeText() {
    const input = this._inputElement;
    if (input && input.value !== this._inputValue) input.value = this._inputValue;
  }

  /** Whether the user can not use it: the combobox or its field is disabled. */
  private get _isBlocked(): boolean {
    return this.isDisabled || Boolean(this._inputControl?.disabled);
  }

  // Called by hp-combobox-input too. The page can write again the value that it had.
  private _syncDisabled(wasDisabled: boolean) {
    this._syncInputProps();
    if (this._open && this._isBlocked && !wasDisabled) this.open = false;
  }

  private _syncInputProps() {
    if (!this._inputElement) return;
    const disabled = this._isBlocked;
    this._inputElement.disabled = disabled;
    this._inputElement.placeholder = this._placeholder;
    this._inputElement.setAttribute("aria-disabled", String(disabled));
  }

  private _sync() {
    this._setupRefs();
    this._showOption();
    this._syncFormValue();
    this._filterOptions();

    if (this._inputElement) {
      this._syncInputProps();
      this._inputElement.setAttribute("role", "combobox");
      this._inputElement.setAttribute("aria-expanded", String(this._open));
      this._inputElement.setAttribute("aria-autocomplete", "list");
      this._inputElement.setAttribute("aria-controls", this._content?.id || "");
      this._writeText();
    }

    if (this._content) {
      this._content.setAttribute("role", "listbox");
      this._content.setAttribute("data-state", this._open ? "open" : "closed");
      this._content.setAttribute("aria-hidden", String(!this._open));
      if (!this._content.id) {
        this._content.id = `hp-combobox-content-${this.hpId}`;
      }
      if (this._inputElement) {
        this._inputElement.setAttribute("aria-controls", this._content.id);
      }
    }

    this._syncOptions();

    if (this._open) {
      this._startPositioning();
      if (!this._prevOpen) this.emit("open");
    } else {
      this._stopPositioning();
      // The chosen option filters the list, which gets shorter and still fades out next to the field.
      if (this._prevOpen) this._computePosition();
      this._content?.removeAttribute("data-side");
      this._content?.removeAttribute("data-align");
      if (this._prevOpen) this.emit("close");
    }
    this._prevOpen = this._open;
  }

  // A press that began in the combobox closes no layer, but its click may hide a panel of the
  // page around the combobox. The list closes with it, once every listener of the click has
  // run.
  private _onClick = (event: MouseEvent) => {
    const pressPath = this._pressPath;
    this._pressPath = null;
    if (!pressPath || !this._open) return;
    if (event.composedPath().includes(this)) return;
    setTimeout(() => {
      if (this._open && this._isContainerClosed(pressPath)) this.open = false;
    });
  };

  // Every press, so that the one of a click is always the last one recorded: no click follows
  // a press that ends in a drag or that the browser cancels.
  private _onPress = (event: Event) => {
    const path = event.composedPath();
    const index = path.indexOf(this);
    // Not what is closed already: the trigger of a context menu, for example, has that state
    // while its content is visible.
    this._pressPath =
      index < 0
        ? null
        : path
            .slice(index + 1)
            .filter((node) => !(node instanceof Element && node.matches('[data-state="closed"]')));
  };

  // `data-state` first: a panel of the library is still visible while it fades out.
  private _isContainerClosed(path: EventTarget[]): boolean {
    return (
      path.some((node) => node instanceof Element && node.matches('[data-state="closed"]')) ||
      this._inputElement?.checkVisibility?.({ checkVisibilityCSS: true }) === false
    );
  }

  openCombobox(edge?: "first" | "last") {
    if (this.isDisabled) return;
    this.open = true;
    if (edge) this._moveToEdge(edge);
  }

  /**
   * Closes the list. Focus goes back to the input when it is inside the combobox, and
   * stays where it is when it is anywhere else: a call from code never takes it.
   */
  close() {
    try {
      // Before hp-close, so that a listener can send focus somewhere else.
      if (this._hasFocus()) this._focusInput();
    } finally {
      // The list closes also when the input fails to take focus.
      this.open = false;
    }
  }

  private _hasFocus(): boolean {
    // Inside a shadow root, document.activeElement is only the host.
    const root = this.getRootNode() as Document | ShadowRoot;
    return this.contains(root.activeElement ?? null);
  }

  private _focusInput() {
    // The input opens the list when it takes focus.
    this._suppressFocusOpen = true;
    try {
      this._inputElement?.focus({ preventScroll: true });
    } finally {
      this._suppressFocusOpen = false;
    }
  }

  toggle() {
    this.open = !this.open;
  }

  select(value: string) {
    const item = this._options.find((option) => option.value === value);
    if (item && !item.disabled) {
      this._selectOption(item);
    }
  }

  clear() {
    this._value = null;
    this._inputValue = "";
    this._awaitsOption = false;
    this._syncSelection();
    this._emitChange();
  }

  private _emitChange() {
    const item = this._options.find((option) => option.value === this._value) || null;
    const detail: ComboboxChangeDetail = {
      value: this._value,
      label: item?.textContent?.trim() || null,
      item,
    };
    this.emit("change", detail);
  }

  private _emitHighlight() {
    const active = this._filteredOptions[this._highlightedIndex] || null;
    const detail: ComboboxHighlightDetail = {
      value: active?.value || null,
      label: active?.textContent?.trim() || null,
      item: active,
    };
    this.emit("highlight", detail);
  }
}
