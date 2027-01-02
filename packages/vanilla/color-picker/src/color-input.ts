import { customElement, isComposing } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { syncAutoLabel } from "./auto-label.js";
import { ColorElement } from "./color-element.js";
import { formatColor, isColorFormat, notationOf } from "./color.js";
import type { ColorFormat } from "./types.js";

const INPUT_ATTRIBUTE = "data-hp-color-input";
/** Marks an input disabled by the component, not by the consumer. Also works in cloned markup. */
const DISABLED_MARKER = "data-hp-auto-disabled";
/** Matches an input whose `disabled` was written by an `hp-fieldset`, which will remove it. */
const DISABLED_BY_FIELDSET = "[data-hp-fieldset-disabled~='disabled']";
/** Marks an input whose `aria-invalid` is ours, and holds the value of the consumer, if any. */
const INVALID_MARKER = "data-hp-auto-invalid";
/** Types worth adopting. Others hold no free text, and some erase a color written to them. */
const TEXT_TYPES = new Set(["text", "search"]);
const DEFAULT_LABEL = "Color";

/** Text field for the color. The text is applied on Enter and blur, never while typing. */
@customElement("hp-color-input")
export class HeadlessColorInput extends ColorElement {
  private _format: ColorFormat | null = null;
  private _label = DEFAULT_LABEL;
  private _input: HTMLInputElement | null = null;
  /** The input made by this element, which gives way to one from the consumer. */
  private _createdInput: HTMLInputElement | null = null;
  /** Last text written to the input. Null when the next sync must write it again. */
  private _syncedText: string | null = null;
  /** True from an Enter that applied the text until the next key press. */
  private _isEnterSpent = false;

  constructor() {
    super();
    this.addEventListener("input", this._onInput);
    this.addEventListener("keydown", this._onKeyDown);
    this.addEventListener("focusout", this._onFocusOut);
  }

  /** Format of the text. Null uses the format of the picker. */
  @property({ type: String })
  get format(): ColorFormat | null {
    return this._format;
  }
  set format(value: ColorFormat | null) {
    this._format = isColorFormat(value) ? value : null;
    this.refresh();
  }

  /** Accessible name of an input that has no label of its own. */
  @property({ type: String })
  get label(): string {
    return this._label;
  }
  set label(value: string) {
    this._label = value || DEFAULT_LABEL;
    this.refresh();
  }

  /** @internal */
  override get outputFormat(): ColorFormat {
    if (this._format) return this._format;
    return this.owner === this ? "hex" : this.owner.outputFormat;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-input");
    document.addEventListener("reset", this._onFormReset);
  }

  override disconnectedCallback() {
    // Not every browser fires blur on removal, so an edit still pending here is dropped.
    this._syncedText = null;
    document.removeEventListener("reset", this._onFormReset);
    super.disconnectedCallback();
  }

  protected override _sync(): void {
    this.syncHost();
    const input = this._resolveInput();
    syncAutoLabel(input, this._label, Boolean(input.labels?.length));
    this._syncDisabled(input);

    if (this._isPending) return;
    this._syncedText = this._currentText;
    // A form reset goes back to the default, which must be the shown color.
    input.defaultValue = this._syncedText;
    input.value = this._syncedText;
    this._clearInvalid(input);
  }

  private get _currentText(): string {
    return formatColor(this.owner.colorState.channels, this.outputFormat);
  }

  /** True while the input holds an edit that was neither applied nor discarded. */
  private get _isPending(): boolean {
    return !this.isDisabled && this._syncedText !== null && this._input?.value !== this._syncedText;
  }

  private _resolveInput(): HTMLInputElement {
    const inputs = Array.from(this.querySelectorAll("input")).filter((input) =>
      TEXT_TYPES.has(input.type),
    );
    const adopted = inputs.find((input) => input !== this._createdInput);
    if (adopted) {
      this._createdInput?.remove();
      this._createdInput = null;
    } else if (inputs.length === 0) {
      this._createdInput = document.createElement("input");
      this._createdInput.type = "text";
      this.append(this._createdInput);
    }

    const input = adopted ?? this._createdInput!;
    if (input !== this._input) {
      this._input = input;
      this._syncedText = null;
      input.setAttribute(INPUT_ATTRIBUTE, "");
      if (!input.hasAttribute("spellcheck")) input.setAttribute("spellcheck", "false");
      if (!input.hasAttribute("autocomplete")) input.setAttribute("autocomplete", "off");
    }
    return input;
  }

  private _syncDisabled(input: HTMLInputElement): void {
    if (this.isDisabled && (!input.disabled || input.matches(DISABLED_BY_FIELDSET))) {
      // Also when it is already disabled: hp-fieldset sees the write and keeps it.
      input.disabled = true;
      input.setAttribute(DISABLED_MARKER, "");
    } else if (!this.isDisabled && input.hasAttribute(DISABLED_MARKER)) {
      input.disabled = false;
      input.removeAttribute(DISABLED_MARKER);
    }
  }

  private _markInvalid(input: HTMLInputElement): void {
    if (input.hasAttribute(INVALID_MARKER)) return;
    input.setAttribute(INVALID_MARKER, input.getAttribute("aria-invalid") ?? "");
    input.setAttribute("aria-invalid", "true");
  }

  private _clearInvalid(input: HTMLInputElement): void {
    const previous = input.getAttribute(INVALID_MARKER);
    if (previous === null) return;
    input.removeAttribute(INVALID_MARKER);
    if (previous) input.setAttribute("aria-invalid", previous);
    else input.removeAttribute("aria-invalid");
  }

  /** Ends the edit and shows the current color. */
  private _discardEdit(): void {
    this._syncedText = null;
    this._sync();
  }

  /** Applies the pending text. Returns false, leaving it as it is, when it is not a color. */
  private _commitEdit(text: string): boolean {
    // Kept because a listener of the first event may remove this element.
    const { owner } = this;
    const previous = owner.colorState.channels;
    const next = owner.colorState.resolve(text);
    if (!next) return false;

    // Typed text is as rounded as its notation, so the comparison must be too. Otherwise typing
    // the shown color again would replace its unrounded channels.
    const notation = notationOf(text);
    const isSameColor = formatColor(next, notation) === formatColor(previous, notation);
    this._discardEdit();
    if (!isSameColor) {
      owner.colorState.applyUserChange(next);
      owner.colorState.commitUserChange();
    }
    return true;
  }

  /** Runs before the browser resets the fields. */
  private _onFormReset = (event: Event) => {
    if (event.defaultPrevented || !this._input) return;
    // With form="id", the picker is in another form than the input.
    const forms = [this._input.form, this.owner.form];
    if (forms.includes(event.target as HTMLFormElement)) this._discardEdit();
  };

  private _onInput = (event: Event) => {
    if (this._input && event.target === this._input) this._clearInvalid(this._input);
  };

  private _onKeyDown = (event: KeyboardEvent) => {
    const input = this._input;
    if (!input || event.target !== input || isComposing(event)) return;
    if (!event.repeat) this._isEnterSpent = false;

    if (event.key === "Enter") {
      // Holding the key that applied the text must not go on to submit the form.
      if (this._isEnterSpent) event.preventDefault();
      if (!this._isPending) return;
      event.preventDefault();
      this._isEnterSpent = this._commitEdit(input.value);
      if (!this._isEnterSpent) this._markInvalid(input);
    } else if (event.key === "Escape" && this._isPending) {
      event.stopPropagation();
      // Keeps native dialogs and auto popovers open.
      event.preventDefault();
      this._discardEdit();
    }
  };

  private _onFocusOut = (event: FocusEvent) => {
    const input = this._input;
    if (!input || event.target !== input) return;
    if (!this._isPending || !this._commitEdit(input.value)) this._discardEdit();
  };
}
