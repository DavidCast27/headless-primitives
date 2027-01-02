import { ColorElement } from "./color-element.js";
import { startDrag } from "./drag.js";
import type { ColorChannels } from "./types.js";

const RANGE_ATTRIBUTE = "data-hp-color-range";

/** Creates the native range input that gives a thumb its semantics and focus. */
export function createRangeInput(): HTMLInputElement {
  const range = document.createElement("input");
  range.type = "range";
  range.min = "0";
  range.step = "1";
  range.setAttribute(RANGE_ATTRIBUTE, "");
  return range;
}

/** The range input created by `createRangeInput()` inside `root`, ignoring any other input. */
export function findRange(root: ParentNode, channel?: string): HTMLInputElement | null {
  const byChannel = channel ? `[data-channel="${channel}"]` : "";
  return root.querySelector<HTMLInputElement>(`input[${RANGE_ATTRIBUTE}]${byChannel}`);
}

export interface RangeState {
  max: number;
  value: number;
  disabled: boolean;
  label: string;
  valueText: string;
}

/** Writes the current state to a range input. */
export function syncRange(range: HTMLInputElement, state: RangeState): void {
  // The limit goes first because the browser clamps the value to it.
  range.max = String(state.max);
  // A form reset goes back to the default, which must be the current color.
  range.defaultValue = String(state.value);
  range.value = String(state.value);
  range.disabled = state.disabled;
  range.setAttribute("aria-label", state.label);
  range.setAttribute("aria-valuetext", state.valueText);
}

/**
 * Base of the elements that edit channels by dragging on a surface, with the keyboard, or
 * through native range inputs. Subclasses only map each interaction to channels. Listeners are
 * on the host, so parts can be created or cloned at any time.
 */
export abstract class ColorRangeElement extends ColorElement {
  private _dragging = false;
  private _editing = false;
  private _stopDrag: (() => void) | null = null;

  constructor() {
    super();
    this.addEventListener("pointerdown", this._onPointerDown);
    this.addEventListener("keydown", this._onKeyDown);
    this.addEventListener("input", this._onRangeInput);
    this.addEventListener("change", this._onRangeChange);
  }

  /** The element that the pointer positions refer to. */
  protected abstract get surface(): HTMLElement | null;

  /** The range input to focus when a drag starts. */
  protected abstract get activeRange(): HTMLInputElement | null;

  /** Channels at a position of the surface, as 0-1 ratios from the top left. */
  protected abstract channelsAt(x: number, y: number): Partial<ColorChannels>;

  /** Channels after a key press, or null when the key is not handled. */
  protected abstract channelsForKey(event: KeyboardEvent): Partial<ColorChannels> | null;

  /** Runs before a handled key is applied, so a subclass can move focus. */
  protected onHandledKey(_channels: Partial<ColorChannels>): void {}

  /** Channels that a native range input stands for. */
  protected abstract channelsFromRange(range: HTMLInputElement): Partial<ColorChannels>;

  override disconnectedCallback() {
    this._stopDrag?.();
    this._stopDrag = null;
    this._setDragging(false);
    if (this._editing) {
      this._editing = false;
      this.owner.colorState.cancelUserChange();
    }
    super.disconnectedCallback();
  }

  /** Subclasses call this first. */
  protected override _sync(): void {
    this.syncHost();
    // Disabled during a gesture: keep and commit what was already applied.
    if (this.isDisabled) this._finish();
  }

  private _apply(channels: Partial<ColorChannels>): void {
    this._editing = true;
    this.owner.colorState.applyUserChange(channels);
  }

  private _finish(): void {
    this._setDragging(false);
    if (!this._editing) return;
    this._editing = false;
    this.owner.colorState.commitUserChange();
  }

  private _setDragging(dragging: boolean): void {
    this._dragging = dragging;
    this.toggleAttribute("data-dragging", dragging);
  }

  private _onPointerDown = (event: PointerEvent) => {
    if (this.isDisabled || this._dragging || event.button !== 0) return;
    const { surface } = this;
    if (!surface?.contains(event.target as Node)) return;

    event.preventDefault();
    this.activeRange?.focus({ preventScroll: true });
    this._setDragging(true);

    // A drag that ended by being disabled is still followed until its pointer is released, to
    // hide its click. Its handlers must do nothing by then.
    this._stopDrag?.();
    this._stopDrag = startDrag(surface, event, {
      onMove: (x, y) => {
        if (this._dragging) this._apply(this.channelsAt(x, y));
      },
      onEnd: () => {
        this._stopDrag = null;
        this._finish();
      },
    });
    // A listener of the first change may have removed this element.
    if (!this.isConnected) {
      this._stopDrag();
      this._stopDrag = null;
    }
  };

  private _onKeyDown = (event: KeyboardEvent) => {
    if (this.isDisabled || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!this._rangeFrom(event)) return;
    const channels = this.channelsForKey(event);
    if (!channels) return;
    event.preventDefault();
    // The pointer owns the gesture until it is released.
    if (this._dragging) return;
    this.onHandledKey(channels);
    this._apply(channels);
    this._finish();
  };

  private _onRangeInput = (event: Event) => {
    const range = this._rangeFrom(event);
    if (range && !this.isDisabled) this._apply(this.channelsFromRange(range));
  };

  private _onRangeChange = (event: Event) => {
    if (this._rangeFrom(event)) this._finish();
  };

  private _rangeFrom(event: Event): HTMLInputElement | null {
    const { target } = event;
    return target instanceof HTMLInputElement && target.hasAttribute(RANGE_ATTRIBUTE)
      ? target
      : null;
  }
}
