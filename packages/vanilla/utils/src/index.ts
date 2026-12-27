export * from "./headless-element.js";
export * from "./uid.js";
export * from "./custom-element.js";
export * from "./overlay-position.js";
export * from "./nested-overlays.js";
export * from "./menu-controller.js";
export * from "./trigger-tabindex.js";
export * from "./scroll-lock.js";

/**
 * Handles roving tabindex for a group of elements.
 */
export class RovingTabindex {
  private _elements: HTMLElement[] = [];
  private _onSelect: (el: HTMLElement) => void;

  constructor(elements: HTMLElement[], onSelect: (el: HTMLElement) => void) {
    this._elements = elements;
    this._onSelect = onSelect;
  }

  updateElements(elements: HTMLElement[]) {
    this._elements = elements;
  }

  handleKeyDown(event: KeyboardEvent, currentElement: HTMLElement) {
    const currentIndex = this._elements.indexOf(currentElement);
    let nextIndex = -1;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        nextIndex = (currentIndex + 1) % this._elements.length;
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        nextIndex = (currentIndex - 1 + this._elements.length) % this._elements.length;
        break;
      case "Home":
        event.preventDefault();
        nextIndex = 0;
        break;
      case "End":
        event.preventDefault();
        nextIndex = this._elements.length - 1;
        break;
    }

    if (nextIndex !== -1) {
      const nextElement = this._elements[nextIndex];
      this._focusElement(nextElement);
      this._onSelect(nextElement);
    }
  }

  private _focusElement(el: HTMLElement) {
    this._elements.forEach((item) => {
      item.setAttribute("tabindex", "-1");
    });
    el.setAttribute("tabindex", "0");
    el.focus();
  }
}

/**
 * Whether the `tabindex` attribute takes the element out of the Tab order. It reads the
 * attribute because `tabIndex` is -1 for elements that are tab stops without it, such as
 * `contenteditable` ones.
 */
function hasNegativeTabindex(element: Element): boolean {
  const tabindex = element.getAttribute("tabindex");
  return tabindex !== null && Number.parseInt(tabindex, 10) < 0;
}

/**
 * Marks the container of an active trap. `hp-dialog`, `hp-alert-dialog` and `hp-drawer`
 * each bundle their own copy of `FocusTrap`, so a trap finds the one that holds an
 * element in the DOM.
 */
const ACTIVE_TRAP_ATTRIBUTE = "data-hp-focus-trap";

/**
 * Where the copies of `FocusTrap` share the containers of the active traps, in the order
 * in which they were activated. The DOM does not tell which of two traps side by side is
 * the newer one.
 */
const ACTIVE_TRAPS_KEY = Symbol.for("headless-primitives.active-focus-traps");

function activeTrapContainers(): HTMLElement[] {
  const shared = globalThis as { [ACTIVE_TRAPS_KEY]?: HTMLElement[] };
  return (shared[ACTIVE_TRAPS_KEY] ??= []);
}

/**
 * What keeps the focus for itself: an active trap, or a modal. The versions of those
 * components that predate the mark already set `aria-modal`.
 */
const FOCUS_HOLDER_SELECTOR = `[${ACTIVE_TRAP_ATTRIBUTE}], [aria-modal="true"]`;

/** The parent of `node`, which for a shadow root is its host. */
function composedParent(node: Node): Node | null {
  return node.parentNode ?? (node as ShadowRoot).host ?? null;
}

/** `Node.contains` that also finds `node` inside the shadow roots under `ancestor`. */
function composedContains(ancestor: Node, node: Node | null): boolean {
  for (let current = node; current; current = composedParent(current)) {
    if (current === ancestor) return true;
  }
  return false;
}

/** The focused element. For one inside a shadow root, `document.activeElement` is the host. */
function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/**
 * Focus Trap utility for containing focus within a container.
 */
export class FocusTrap {
  private _container: HTMLElement;
  private _active = false;
  private _previouslyFocusedElement: HTMLElement | null = null;
  private _focusableElements: HTMLElement[] = [];
  private _untabbableElements: HTMLElement[] = [];
  private _isMovingFocus = false;
  private _madeContainerFocusable = false;

  constructor(container: HTMLElement) {
    this._container = container;
  }

  activate() {
    if (this._active) return;
    this._active = true;
    this._container.setAttribute(ACTIVE_TRAP_ATTRIBUTE, "");
    activeTrapContainers().push(this._container);

    // A click on text focuses the nearest focusable element around it. Without one, the
    // focus goes to the body, where the key handlers of the container do not get the keys.
    if (!this._container.hasAttribute("tabindex")) {
      this._container.setAttribute("tabindex", "-1");
      this._madeContainerFocusable = true;
    }

    // Save the currently focused element
    this._previouslyFocusedElement = deepActiveElement() as HTMLElement;

    // Get all focusable elements within the container
    this._updateFocusableElements();

    // Focus the first focusable element
    this._focusFirstElement();

    // Listen for focus events
    document.addEventListener("focusin", this._handleFocusIn);
    document.addEventListener("keydown", this._handleKeyDown);
  }

  deactivate() {
    if (!this._active) return;
    this._active = false;
    this._container.removeAttribute(ACTIVE_TRAP_ATTRIBUTE);
    const containers = activeTrapContainers();
    const index = containers.lastIndexOf(this._container);
    if (index !== -1) containers.splice(index, 1);

    if (this._madeContainerFocusable) {
      this._container.removeAttribute("tabindex");
      this._madeContainerFocusable = false;
    }

    document.removeEventListener("focusin", this._handleFocusIn);
    document.removeEventListener("keydown", this._handleKeyDown);

    // Restore previous focus
    if (this._previouslyFocusedElement) {
      this._previouslyFocusedElement.focus();
    }
  }

  private _updateFocusableElements() {
    const focusableSelectors = [
      "a[href]",
      "button:not([disabled])",
      "textarea:not([disabled])",
      "input:not([disabled]):not([type='hidden'])",
      "select:not([disabled])",
      "[tabindex]",
      "[contenteditable='true']",
    ];

    const matches = Array.from(
      this._container.querySelectorAll(focusableSelectors.join(", ")),
    ) as HTMLElement[];

    // A negative tabindex takes any element out of the Tab order, native controls included.
    this._focusableElements = matches.filter((element) => !hasNegativeTabindex(element));
    this._untabbableElements = matches.filter(hasNegativeTabindex);
  }

  /**
   * The focused element as the container sees it: one in its own document or shadow
   * root, or the host of a child component that holds the focus. The lists of the trap
   * have these elements, while `document.activeElement` is the host of the container.
   */
  private get _activeElement(): Element | null {
    const root = this._container.getRootNode() as Document | ShadowRoot;
    return root.activeElement ?? null;
  }

  /**
   * Focuses the first of `elements` that takes focus. Hidden, inert and disabled elements
   * do not take it, and only the browser knows which ones those are.
   */
  private _focusFirstOf(elements: HTMLElement[]): boolean {
    // A focus event inside the container says that the focus moved, even when a handler
    // of the page then sends it somewhere else or the focused element keeps it.
    let tookFocus = false;
    const onFocus = () => {
      tookFocus = true;
    };
    this._container.addEventListener("focus", onFocus, true);
    // Another trap can take the focus back at once. Answering that from here would make
    // the two take turns without end.
    this._isMovingFocus = true;
    try {
      for (const element of elements) {
        element.focus();
        // A focus or blur handler of the page can deactivate the trap, which gives the
        // focus back. The move ends there.
        if (!this._active) return true;
        // There is no event when the element already had the focus.
        if (tookFocus || this._activeElement === element) return true;
      }
      return false;
    } finally {
      this._isMovingFocus = false;
      this._container.removeEventListener("focus", onFocus, true);
    }
  }

  /**
   * Moves focus to the first tab stop. A container without one still needs the focus to
   * get the keyboard, so it then goes to the first element out of the Tab order.
   */
  private _focusFirstElement() {
    if (!this._focusFirstOf(this._focusableElements)) {
      this._focusFirstOf(this._untabbableElements);
    }
  }

  /**
   * Whether a trap or modal that is not around this container holds `node`: one nested
   * in it, or one beside it. That one handles the focus there, not this trap.
   */
  private _isHeldElsewhere(node: Node | null): boolean {
    let holder = node;
    while (holder && !(holder as Partial<Element>).matches?.(FOCUS_HOLDER_SELECTOR)) {
      holder = composedParent(holder);
    }
    return !!holder && !composedContains(holder, this._container);
  }

  /** Whether the focus is outside the container, where no other trap or modal holds it. */
  private _hasLostFocus(node: Node | null): boolean {
    return !composedContains(this._container, node) && !this._isHeldElsewhere(node);
  }

  /**
   * Whether this trap is the one on top: the one that was activated last or, when other
   * traps are nested in that one, the innermost of them. A dialog that is closed and
   * opened again while one nested in it stays open is activated after it, and is still
   * under it. A container that left the document with its trap still active does not count.
   */
  private _isTopTrap(): boolean {
    const connected = activeTrapContainers().filter((container) => container.isConnected);
    const nestedIn = (container: HTMLElement) =>
      connected.findLast((other) => other !== container && composedContains(container, other));
    let top = connected.at(-1);
    for (let nested = top && nestedIn(top); nested; nested = nestedIn(nested)) top = nested;
    return top === this._container;
  }

  /** How many tab stops come before `node` in the document. */
  private _countTabStopsBefore(node: Node | null): number {
    if (!node) return 0;
    return this._focusableElements.filter(
      (element) => node.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING,
    ).length;
  }

  private _handleFocusIn = (event: FocusEvent) => {
    if (!this._active || this._isMovingFocus) return;

    // For an element inside a shadow root, the target of the event is the host.
    const target = (event.composedPath()[0] ?? event.target) as Node | null;
    if (this._hasLostFocus(target)) {
      // Focus is outside the container, bring it back
      this._updateFocusableElements();
      this._focusFirstElement();
    }
  };

  private _handleKeyDown = (event: KeyboardEvent) => {
    if (!this._active || event.key !== "Tab") return;
    const focused = deepActiveElement();
    if (this._isHeldElsewhere(focused)) return;
    // With the focus in no trap, every active trap gets here. Only the one on top brings
    // it in: another one would keep it, or move it a second time for the same key.
    if (!composedContains(this._container, focused) && !this._isTopTrap()) return;

    event.preventDefault();

    // The tab stops can change while the trap is active: a roving tabindex moves them.
    this._updateFocusableElements();

    const activeElement = this._activeElement;
    const currentIndex = this._focusableElements.indexOf(activeElement as HTMLElement);
    let previousIndex = currentIndex - 1;
    let followingIndex = currentIndex + 1;

    if (currentIndex === -1) {
      // Focus is on an element that is not a tab stop, such as a control with
      // tabindex="-1" that was clicked or focused from code. Tab continues from its
      // place in the document.
      followingIndex = this._countTabStopsBefore(activeElement);
      previousIndex = followingIndex - 1;
    }

    // Every tab stop once, from the nearest one in the direction of travel, wrapping
    // around. Focus goes to the first that takes it.
    const count = this._focusableElements.length;
    const startIndex = event.shiftKey ? previousIndex : followingIndex;
    const step = event.shiftKey ? -1 : 1;
    const inTabOrder = this._focusableElements.map(
      (_, offset) => this._focusableElements[(startIndex + step * offset + count) % count],
    );

    this._focusFirstOf(inTabOrder);

    // The focus can be outside now: no tab stop took it, or a handler of the page sent
    // it away while this trap was not listening. It comes in as it does on activation,
    // unless one of those handlers deactivated the trap.
    if (this._active && this._hasLostFocus(deepActiveElement())) this._focusFirstElement();
  };
}
