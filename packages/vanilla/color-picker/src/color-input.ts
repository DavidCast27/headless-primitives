import { customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import { syncAutoLabel } from "./auto-label.js";
import { ColorElement } from "./color-element.js";
import { formatColor, isColorFormat, isSameHex } from "./color.js";
import type { ColorFormat } from "./types.js";

const INPUT_ATTRIBUTE = "data-hp-color-input";
/** Marks an input disabled by the component, not by the consumer. Also works in cloned markup. */
const DISABLED_MARKER = "data-hp-auto-disabled";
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
  private _isMarkedInvalid = false;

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

  override get outputFormat(): ColorFormat {
    if (this._format) return this._format;
    return this.owner === this ? "hex" : this.owner.outputFormat;
  }

  override connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "color-input");
  }

  override disconnectedCallback() {
    // Not every browser fires blur on removal, so an edit still pending here is dropped.
    this._syncedText = null;
    super.disconnectedCallback();
  }

  protected override _sync(): void {
    this.syncHost();
    const input = this._resolveInput();
    syncAutoLabel(input, this._label, Boolean(input.labels?.length));
    this._syncDisabled(input);

    if (this._isPending) return;
    this._syncedText = this._currentText;
    input.value = this._syncedText;
    this._markInvalid(false);
  }

  private get _currentText(): string {
    return formatColor(this.owner.colorState.channels, this.outputFormat);
  }

  /** True while the input holds an edit that was neither applied nor discarded. */
  private get _isPending(): boolean {
    return !this.isDisabled && this._syncedText !== null && this._input?.value !== this._syncedText;
  }

  private _resolveInput(): HTMLInputElement {
    const inputs = Array.from(this.querySelectorAll("input"));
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
      this._isMarkedInvalid = false;
      input.setAttribute(INPUT_ATTRIBUTE, "");
      if (!input.hasAttribute("spellcheck")) input.setAttribute("spellcheck", "false");
      if (!input.hasAttribute("autocomplete")) input.setAttribute("autocomplete", "off");
    }
    return input;
  }

  private _syncDisabled(input: HTMLInputElement): void {
    if (this.isDisabled && !input.disabled) {
      input.disabled = true;
      input.setAttribute(DISABLED_MARKER, "");
    } else if (!this.isDisabled && input.hasAttribute(DISABLED_MARKER)) {
      input.disabled = false;
      input.removeAttribute(DISABLED_MARKER);
    }
  }

  private _markInvalid(invalid: boolean): void {
    if (invalid === this._isMarkedInvalid) return;
    this._isMarkedInvalid = invalid;
    if (invalid) this._input?.setAttribute("aria-invalid", "true");
    else this._input?.removeAttribute("aria-invalid");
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

    // Another notation of the shown color must not replace its unrounded channels.
    const isSameColor =
      isSameHex(next, previous) && formatColor(next, this.outputFormat) === this._currentText;
    this._discardEdit();
    if (!isSameColor) {
      owner.applyUserChange(next);
      owner.commitUserChange();
    }
    return true;
  }

  private _onInput = (event: Event) => {
    if (event.target === this._input) this._markInvalid(false);
  };

  private _onKeyDown = (event: KeyboardEvent) => {
    const input = this._input;
    if (!input || event.target !== input || event.isComposing || !this._isPending) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!this._commitEdit(input.value)) this._markInvalid(true);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      this._discardEdit();
    }
  };

  private _onFocusOut = (event: FocusEvent) => {
    const input = this._input;
    if (!input || event.target !== input) return;
    if (!this._isPending || !this._commitEdit(input.value)) this._discardEdit();
  };
}
