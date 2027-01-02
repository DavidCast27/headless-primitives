import {
  HeadlessElement,
  ListFocus,
  ListNavigation,
  Parts,
  customElement,
  oneOf,
  ownParts,
  reportPart,
  toNumber,
  type ListOptions,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { StepCompleteDetail, StepState } from "./types.js";

const isSelected = (step: Element) => step.getAttribute("aria-selected") === "true";

/** In linear mode, a step after the next one. */
const isUnreachable = (step: Element) => step.getAttribute("aria-disabled") === "true";

/** Whether the focus is on the step or on something inside it. */
const hasFocus = (step: Element) =>
  step.contains((step.getRootNode() as Document | ShadowRoot).activeElement);

/** Enter or Space with nothing else, and that the page has not cancelled. */
function isSelectKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
  return event.key === "Enter" || event.key === " ";
}

// ---------------------------------------------------------------------------
// hp-stepper — root container
// ---------------------------------------------------------------------------

@customElement("hp-stepper")
export class Stepper extends HeadlessElement {
  /** 0-based index of the currently active step */
  private _value = 0;

  /** The index that `hp-change` reported last. */
  private _reported = 0;
  /** The last index assigned that no step has yet. It is used if that step arrives. */
  private _pending: number | null = null;
  /** True while there are no items, and then until the step that has to be active arrives. */
  private _filling = true;
  /** The items of the last sync. */
  private _items: HTMLElement[] = [];

  private _parts = new Parts({
    root: this,
    names: [],
    // The root hears once about all that changed: with half of the steps gone, it would leave the
    // active one. The list and Finish report too, because they write their own state.
    observed: ["list", "item", "panel", "prev", "next", "finish"].map(
      (name) => `hp-stepper-${name}`,
    ),
    onChange: () => this._sync(),
  });

  private _list: ListOptions = {
    root: this,
    items: () => ownParts(this, "hp-stepper-item"),
    // The four arrows move in both orientations.
    orientation: () => "both",
    isDisabled: isUnreachable,
  };
  private _navigation = new ListNavigation(this._list);
  private _focus = new ListFocus({
    list: this._list,
    mode: () => "tab-stop",
    entry: () => this._activeStep,
    // When the focused step leaves or cannot be reached any more, the focus goes to the one that
    // has the same value as it had: the active one, if it can be used.
    itemValue: (step) => (isSelected(step) || hasFocus(step) ? "active" : null),
  });

  @property({ type: Number })
  get value(): number {
    return this._value;
  }
  set value(v: number) {
    // Without a value the first step is the active one, like the default.
    const index = toNumber(v, 0);
    if (!Number.isInteger(index) || index < 0) return;
    this._pending = index;
    // Without steps there is nothing to check an index against, so it is taken as it is.
    if (this._totalSteps() === 0) this._value = index;
    this._sync();
  }

  /**
   * Total number of steps. When set as a number the stepper creates that many
   * anonymous step slots. When children provide `hp-stepper-item` elements the
   * count is derived automatically from the DOM.
   */
  private _steps = 0;

  @property({ type: Number })
  get steps(): number {
    return this._steps;
  }
  set steps(v: number) {
    this._steps = toNumber(v, 0);
    this._sync();
  }

  /** Layout orientation of the step list. */
  private _orientation: "horizontal" | "vertical" = "horizontal";

  @property({ type: String, reflect: true })
  get orientation(): "horizontal" | "vertical" {
    return this._orientation;
  }
  set orientation(v: "horizontal" | "vertical") {
    this._orientation = oneOf(v, ["horizontal", "vertical"], "horizontal");
    this._sync();
  }

  /**
   * When true, the user can only navigate forward one step at a time (no
   * jumping ahead). Going back is always allowed.
   */
  private _linear = false;

  @property({ type: Boolean, reflect: true })
  get linear(): boolean {
    return this._linear;
  }
  set linear(v: boolean) {
    // Null or undefined would reach aria-disabled as text.
    this._linear = Boolean(v);
    this._sync();
  }

  /** True after complete() is called — all steps show as completed. */
  private _done = false;
  /** The value that complete() left. With it no step is active, also if more steps arrive. */
  private _doneValue: number | null = null;

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "group");
    this.setAttribute("data-hp-component", "stepper");
    this.setAttribute("data-orientation", this._orientation);

    this.addEventListener("keydown", this._handleKeyDown, { signal: this.signal });

    // In this order: when the steps change, they are up to date before the focus looks at them.
    this._parts.connect();
    this._focus.connect();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._parts.disconnect();
    this._focus.disconnect();
  }

  attributeChangedCallback(name: string, old: string | null, next: string | null) {
    super.attributeChangedCallback(name, old, next);
    if (
      (name === "value" || name === "steps" || name === "linear") &&
      old !== next &&
      this.isConnected
    ) {
      this._sync();
    }
  }

  // ---------------------------------------------------------------------------
  // Public navigation API
  // ---------------------------------------------------------------------------

  /**
   * Mark the wizard as fully completed. All steps become "completed",
   * the root gets data-state="completed", and hp-complete is emitted.
   * Calling next() or goTo() after this is a no-op.
   */
  complete() {
    if (this._done) return;
    this._done = true;
    const total = this._totalSteps();
    this._pending = null;
    this._value = this._reported = this._doneValue = total; // beyond last index so all items read as completed
    this._sync();
    this.emit("complete", { steps: total } satisfies StepCompleteDetail);
  }

  /** Move to the next step if one exists. */
  next() {
    if (this._done) return;
    const total = this._totalSteps();
    if (this._value < total - 1) {
      this.value = this._value + 1;
    }
  }

  /** Move to the previous step if one exists. */
  prev() {
    if (this._done) return;
    if (this._value > 0) {
      this.value = this._value - 1;
    }
  }

  /**
   * Jump to any step by index. Respects `linear` mode — when linear is true
   * the user can only jump forward to steps that are already completed+1.
   */
  goTo(index: number) {
    if (this._done) return;
    const step = toNumber(index, -1);
    if (step < 0 || step >= this._totalSteps()) return;
    if (this._linear && step > this._value + 1) return;
    this.value = step;
  }

  // ---------------------------------------------------------------------------
  // Internal helpers
  // ---------------------------------------------------------------------------

  private _totalSteps(): number {
    const items = ownParts(this, "hp-stepper-item");
    return items.length > 0 ? items.length : Math.max(0, Math.floor(this._steps));
  }

  private get _activeStep(): HTMLElement | undefined {
    return ownParts(this, "hp-stepper-item").find(isSelected);
  }

  /** Makes `_value` the index of a step, if there are steps. Returns whether to report it. */
  private _settleValue(): boolean {
    const items = ownParts(this, "hp-stepper-item");
    // None of the ones of before is left. The ones that took their place may be only some of the
    // steps, so the active one can still arrive.
    if (!items.some((item) => this._items.includes(item))) this._filling = true;
    this._items = items;
    const hasItems = items.length > 0;
    const total = this._totalSteps();
    if (total === 0) return false;
    if (this._pending !== null && this._pending < total) {
      this._value = this._pending;
      this._pending = null;
      this._doneValue = null;
    } else if (this._done) {
      return false;
    } else if (this._reported < total) {
      this._value = this._reported;
    } else {
      this._value = total - 1;
      // The active step was removed, unless the steps are still arriving.
      return !this._filling || !hasItems;
    }
    if (hasItems) this._filling = false;
    return true;
  }

  private _sync() {
    const canReport = this._settleValue();
    try {
      this.setAttribute("data-orientation", this._orientation);

      const list = ownParts(this, "hp-stepper-list")[0];
      if (list) list.setAttribute("aria-orientation", this._orientation);

      const current = this._value === this._doneValue ? Infinity : this._value;
      const items = this._items;
      const panels = ownParts(this, "hp-stepper-panel");

      items.forEach((item, i) => {
        const state: StepState = i < current ? "completed" : i === current ? "active" : "pending";
        const isActive = i === current && !this._done;
        item.setAttribute("data-state", state);
        item.setAttribute("data-index", String(i));
        item.setAttribute("aria-selected", String(i === current));

        // APG: aria-current="step" identifies the active step in the workflow
        if (isActive) {
          item.setAttribute("aria-current", "step");
        } else {
          item.removeAttribute("aria-current");
        }

        // In linear mode, steps beyond current+1 are unreachable
        const isDisabled = this._linear && i > current + 1;
        item.setAttribute("aria-disabled", String(isDisabled));
        // `_focus` would remove it, and a click gives the focus to the others that are disabled.
        if (isDisabled && item.getAttribute("tabindex") === "0") {
          item.setAttribute("tabindex", "-1");
        }
      });
      this._focus.sync();

      panels.forEach((panel, i) => {
        const isActive = i === current;
        panel.setAttribute("data-state", isActive ? "active" : "hidden");
        panel.setAttribute("aria-hidden", String(!isActive));
        panel.setAttribute("data-index", String(i));
      });

      // Root done state
      if (this._done) {
        this.setAttribute("data-state", "completed");
      } else {
        this.removeAttribute("data-state");
      }

      // Sync prev/next/finish buttons
      const prevBtns = ownParts(this, "hp-stepper-prev");
      const nextBtns = ownParts(this, "hp-stepper-next");
      const finishBtns = ownParts(this, "hp-stepper-finish");
      const total = this._totalSteps();
      const isLast = current >= total - 1;

      prevBtns.forEach((btn) => {
        const disabled = current === 0 || this._done;
        btn.setAttribute("aria-disabled", String(disabled));
        btn.toggleAttribute("disabled", disabled);
      });

      nextBtns.forEach((btn) => {
        const disabled = isLast || this._done;
        btn.setAttribute("aria-disabled", String(disabled));
        btn.toggleAttribute("disabled", disabled);
      });

      finishBtns.forEach((btn) => {
        const disabled = !isLast || this._done;
        btn.setAttribute("aria-disabled", String(disabled));
        btn.toggleAttribute("disabled", disabled);
      });
    } catch {
      // Defensive: DOM timing safety
    }
    if (canReport && this._value !== this._reported) {
      const prev = this._reported;
      this._reported = this._value;
      this.emit("change", { value: this._value, prev });
    }
  }

  private _handleKeyDown = (event: KeyboardEvent) => {
    // Only the keys of this stepper's own steps. The rest belong to whatever has the focus: a
    // field in a panel, or a stepper inside a panel.
    const current = this._focus.itemOf(event);
    if (!current) return;
    // The focus can be on a step that is not active. A key of a button in the step is its own.
    const selects = event.target === current && isSelectKey(event) && !isUnreachable(current);
    const next = selects ? current : this._navigation.next(event, current);
    if (next === undefined) return;
    event.preventDefault();
    if (next) this._goToAndFocus(next);
  };

  private _goToAndFocus(step: HTMLElement) {
    const index = ownParts(this, "hp-stepper-item").indexOf(step);
    this.goTo(index);
    // In hp-change the page can render the steps again, or send the user to another one.
    const steps = ownParts(this, "hp-stepper-item");
    const target = [step, steps[index], this._activeStep].find(
      (each) => each && steps.includes(each) && this._navigation.isUsable(each),
    );
    if (target) this._focus.move(target);
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-list — step indicator list
// ---------------------------------------------------------------------------

@customElement("hp-stepper-list")
export class StepperList extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tablist");
    this.setAttribute("aria-orientation", "horizontal");
    this.setAttribute("data-hp-component", "stepper-list");
    this.setAttribute("data-hp-stepper-list", "");
    reportPart(this);
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-item — individual step indicator
// ---------------------------------------------------------------------------

@customElement("hp-stepper-item")
export class StepperItem extends HeadlessElement {
  private _index = 0;

  @property({ type: Number, reflect: true })
  get index(): number {
    return this._index;
  }
  set index(v: number) {
    this._index = toNumber(v, 0);
    this._sync();
  }

  private _boundHandleClick = this._handleClick.bind(this);

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tab");
    this.setAttribute("data-hp-component", "stepper-item");
    this.setAttribute("data-hp-stepper-item", "");

    if (!this.hasAttribute("tabindex")) {
      // The stepper corrects it in the next frame. Until then the page can already look for what
      // takes the focus, as a dialog that opens does.
      this.setAttribute("tabindex", isSelected(this) ? "0" : "-1");
    }

    this.addEventListener("click", this._boundHandleClick);
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._boundHandleClick);
  }

  private _sync() {
    if (!this.hasAttribute("data-state")) {
      this.setAttribute("data-state", "pending");
    }
    if (!this.hasAttribute("aria-selected")) {
      this.setAttribute("aria-selected", "false");
    }
  }

  private _handleClick() {
    if (this.getAttribute("aria-disabled") === "true") return;
    const root = this.closest<Stepper>("hp-stepper");
    if (!root) return;

    // Determine real index from data-index attribute (set by root during sync)
    const idx = Number(this.getAttribute("data-index") ?? this._index);
    root.goTo(idx);
    this.focus();
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-panel — content panel for a step
// ---------------------------------------------------------------------------

@customElement("hp-stepper-panel")
export class StepperPanel extends HeadlessElement {
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("role", "tabpanel");
    this.setAttribute("data-hp-component", "stepper-panel");
    this.setAttribute("data-hp-stepper-panel", "");

    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "0");
    }

    if (!this.hasAttribute("data-state")) {
      this.setAttribute("data-state", "hidden");
    }
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-prev — previous step button
// ---------------------------------------------------------------------------

@customElement("hp-stepper-prev")
export class StepperPrev extends HeadlessElement {
  private _boundHandleClick = this._handleClick.bind(this);

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "stepper-prev");
    this.setAttribute("data-hp-stepper-nav", "prev");
    this.addEventListener("click", this._boundHandleClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._boundHandleClick);
  }

  private _handleClick() {
    if (this.hasAttribute("disabled") || this.getAttribute("aria-disabled") === "true") return;
    const root = this.closest<Stepper>("hp-stepper");
    root?.prev();
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-next — next step button
// ---------------------------------------------------------------------------

@customElement("hp-stepper-next")
export class StepperNext extends HeadlessElement {
  private _boundHandleClick = this._handleClick.bind(this);

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "stepper-next");
    this.setAttribute("data-hp-stepper-nav", "next");
    this.addEventListener("click", this._boundHandleClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._boundHandleClick);
  }

  private _handleClick() {
    if (this.hasAttribute("disabled") || this.getAttribute("aria-disabled") === "true") return;
    const root = this.closest<Stepper>("hp-stepper");
    root?.next();
  }
}

// ---------------------------------------------------------------------------
// hp-stepper-finish — completes the stepper on the last step
// ---------------------------------------------------------------------------

@customElement("hp-stepper-finish")
export class StepperFinish extends HeadlessElement {
  private _boundHandleClick = this._handleClick.bind(this);

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "stepper-finish");
    this.setAttribute("data-hp-stepper-nav", "finish");
    this.addEventListener("click", this._boundHandleClick);
    // Initial state — disabled until the root syncs
    this.setAttribute("aria-disabled", "true");
    this.toggleAttribute("disabled", true);
    reportPart(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("click", this._boundHandleClick);
  }

  private _handleClick() {
    if (this.hasAttribute("disabled") || this.getAttribute("aria-disabled") === "true") return;
    const root = this.closest<Stepper>("hp-stepper");
    root?.complete();
  }
}
