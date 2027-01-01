import { HeadlessElement, Layer, customElement, isComposing } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { ComboboxChangeDetail, ComboboxHighlightDetail } from "./types.js";

const HIGHLIGHT_KEYS = ["ArrowDown", "ArrowUp", "Home", "End"];
const CONTROLS = "a[href], button, input, select, textarea, label";

/** Whether a press inside `option` is on a control in it, also in a shadow root. */
function isOnControl(event: MouseEvent, option: Element): boolean {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(option))
    .some((node) => node instanceof Element && node.matches(CONTROLS));
}

@customElement("hp-combobox-input")
export class HeadlessComboboxInput extends HeadlessElement {
  private _input: HTMLInputElement | null = null;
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
    this._ensureInput();
    this._sync();
  }

  get nativeInput(): HTMLInputElement | null {
    return this._input;
  }

  private _ensureInput() {
    if (this._input) return;
    const input = this.querySelector("input[type='text']") as HTMLInputElement | null;
    if (input) {
      this._input = input;
      return;
    }

    const created = document.createElement("input");
    created.type = "text";
    created.autocomplete = "off";
    this.appendChild(created);
    this._input = created;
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
export class HeadlessCombobox extends HeadlessElement {
  private _inputControl: HeadlessComboboxInput | null = null;
  private _inputElement: HTMLInputElement | null = null;
  private _content: HeadlessComboboxContent | null = null;
  private _options: HeadlessComboboxOption[] = [];
  private _filteredOptions: HeadlessComboboxOption[] = [];
  private _open = false;
  private _value: string | null = null;
  private _inputValue = "";
  private _highlightedIndex = -1;
  private _highlighted: HeadlessComboboxOption | null = null;
  /** The option that the keys highlighted, while the list is open and the text is the same. */
  private _keyChoice: HeadlessComboboxOption | null = null;
  private _rafId: number | null = null;
  private _isInputBound = false;
  private _isContentBound = false;
  private _isSelecting = false;
  private _suppressFocusOpen = false;
  /** Whether the window lost the focus while the input had it, and has not got it back. */
  private _isWindowAway = false;
  /** The last Tab, during its task: the browser moves the focus in it. */
  private _tab: KeyboardEvent | null = null;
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

  private _disabled = false;
  private _placeholder = "";

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    const wasDisabled = this._disabled;
    this._disabled = Boolean(v);
    this._syncDisabled(wasDisabled);
  }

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
    this._value = v;
    if (v !== null) {
      const item = this._options.find((option) => option.value === v);
      if (item) {
        this._inputValue = item.textContent?.trim() || "";
      }
    }
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener("pointerdown", this._onPress, { capture: true });
    document.addEventListener("click", this._onClick, { capture: true });
    window.addEventListener("blur", this._onWindowBlur);
    window.addEventListener("focus", this._onWindowFocus);
    window.addEventListener("keydown", this._onWindowKeyDown, { capture: true });
    this.setAttribute("data-hp-component", "combobox");
    this._setupRefs();
    this._bind();
    // Moved, or removed and added again, while open: it stays open.
    this._layer.reconnect();
    this._sync();
    requestAnimationFrame(() => {
      this._setupRefs();
      this._bind();
      this._sync();
    });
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
    this._stopPositionLoop();
  }

  private _setupRefs() {
    this._inputControl = this.querySelector("hp-combobox-input");
    this._content = this.querySelector("hp-combobox-content");
    this._options = Array.from(this.querySelectorAll("hp-combobox-option"));
    this._inputElement =
      this._inputControl?.nativeInput ||
      (this.querySelector("input[type='text']") as HTMLInputElement | null);
  }

  private _bind() {
    if (this._inputElement && !this._isInputBound) {
      this._inputElement.addEventListener("input", this._onInput);
      this._inputElement.addEventListener("keydown", this._onInputKeyDown);
      this._inputElement.addEventListener("focus", this._onInputFocus);
      this._inputElement.addEventListener("click", this._onInputClick);
      this._isInputBound = true;
    }

    if (this._content && !this._isContentBound) {
      this._content.addEventListener("click", this._onOptionClick as EventListener);
      this._content.addEventListener("mousedown", this._onContentMouseDown);
      this._isContentBound = true;
    }
  }

  private _computePosition() {
    if (!this._inputElement || !this._content) return;
    const rootRect = this.getBoundingClientRect();
    const inputRect = this._inputElement.getBoundingClientRect();
    const left = inputRect.left - rootRect.left;
    const top = inputRect.top - rootRect.top + inputRect.height + 6;
    this._content.style.left = `${left}px`;
    this._content.style.top = `${top}px`;
    this._content.style.minWidth = `${inputRect.width}px`;
  }

  private _startPositionLoop() {
    if (this._rafId !== null || !this.isConnected) return;
    const loop = () => {
      if (!this._open) return;
      this._computePosition();
      this._rafId = requestAnimationFrame(loop);
    };
    this._rafId = requestAnimationFrame(loop);
  }

  private _stopPositionLoop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  private _onInput = () => {
    if (!this._inputElement) return;
    this._inputValue = this._inputElement.value;
    this._keyChoice = null;
    if (!this._open) {
      this.open = true;
    } else {
      // With fewer options the page may not be as tall, and scrolls back.
      this._layer.ignoreScroll(() => this._sync());
    }
  };

  private _onInputFocus = (event: FocusEvent) => {
    if (this.disabled || this._suppressFocusOpen || this._isWindowAway) return;
    if (this._isGivenBack(event)) return;
    this.open = true;
  };

  // The input that has the focus already gets no `focus` with a press.
  private _onInputClick = () => {
    if (!this._open) this.open = true;
  };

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
    if (this.disabled || isComposing(event)) return;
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
        event.preventDefault();
        const option = this._filteredOptions[this._highlightedIndex];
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
    if (!target || target.disabled || this._isDisabled) return;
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

  private _filterOptions() {
    const search = this._inputValue.trim().toLowerCase();
    this._filteredOptions = this._options.filter((option) => {
      const label = option.textContent?.trim().toLowerCase() || "";
      return search.length === 0 || label.includes(search);
    });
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
      if (this._filteredOptions.length === 0) {
        this._highlightedIndex = -1;
      } else if (
        this._highlightedIndex < 0 ||
        this._highlightedIndex >= this._filteredOptions.length
      ) {
        this._setActiveIndex(0);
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
      option.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  }

  private _moveActive(delta: number) {
    if (this._filteredOptions.length === 0) return;
    const nextIndex =
      (this._highlightedIndex + delta + this._filteredOptions.length) %
      this._filteredOptions.length;
    this._setActiveIndex(nextIndex);
  }

  private _moveToEdge(edge: "first" | "last") {
    if (this._filteredOptions.length === 0) return;
    const index = edge === "first" ? 0 : this._filteredOptions.length - 1;
    this._setActiveIndex(index);
  }

  private _selectOption(option: HeadlessComboboxOption) {
    const label = option.textContent?.trim() || "";
    this._value = option.value;
    this._inputValue = label;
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

    if (this._inputElement) {
      this._inputElement.value = this._inputValue;
    }
  }

  private get _isDisabled(): boolean {
    return this._disabled || Boolean(this._inputControl?.disabled);
  }

  // Called by hp-combobox-input too. The page can write again the value that it had.
  private _syncDisabled(wasDisabled: boolean) {
    this._syncInputProps();
    if (this._open && this._isDisabled && !wasDisabled) this.open = false;
  }

  private _syncInputProps() {
    if (!this._inputElement) return;
    const disabled = this._isDisabled;
    this._inputElement.disabled = disabled;
    this._inputElement.placeholder = this._placeholder;
    this._inputElement.setAttribute("aria-disabled", String(disabled));
  }

  private _sync() {
    this._setupRefs();
    this._filterOptions();

    if (this._inputElement) {
      this._syncInputProps();
      this._inputElement.setAttribute("role", "combobox");
      this._inputElement.setAttribute("aria-expanded", String(this._open));
      this._inputElement.setAttribute("aria-autocomplete", "list");
      this._inputElement.setAttribute("aria-controls", this._content?.id || "");
      this._inputElement.value = this._inputValue;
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

    // Before the highlight, which scrolls to where its option is.
    if (this._open) this._computePosition();
    this._syncOptions();

    if (this._open) {
      this._startPositionLoop();
      if (!this._prevOpen) this.emit("open");
    } else {
      this._stopPositionLoop();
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
    if (this.disabled) return;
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
