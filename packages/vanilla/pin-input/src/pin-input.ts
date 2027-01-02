import {
  FormAssociatedElement,
  customElement,
  mirrorAttribute,
  toNumber,
} from "@headless-primitives/utils";
import { property } from "lit/decorators.js";
import type { PinInputType } from "./types.js";

const DEFAULT_LENGTH = 4;
const DEFAULT_PLACEHOLDER = "○";
/** Marks a box whose `form` attribute is ours, and not the author's. Also works in a copy. */
const FORM_MARKER = "data-hp-auto-form";

/** Vue clears a number with 0, and no boxes is not a length: below 1 it is the default. */
function toLength(value: unknown): number {
  const length = Math.floor(toNumber(value, DEFAULT_LENGTH));
  return length > 0 ? length : DEFAULT_LENGTH;
}

@customElement("hp-pin-input")
export class HeadlessPinInput extends FormAssociatedElement {
  private _length = DEFAULT_LENGTH;
  private _type: PinInputType = "numeric";
  private _placeholder = DEFAULT_PLACEHOLDER;
  private _slots: HTMLInputElement[] = [];

  constructor() {
    super();
    // It is read-only: one that the page assigned before the definition would hide it.
    Reflect.deleteProperty(this, "value");
    this.addEventListener("mouseup", this._onMouseup);
    this.addEventListener("click", this._onClick);
  }

  // The attribute takes the number that its text starts with: "6px" is 6.
  @property({ converter: (text) => Number.parseInt(text ?? "", 10) })
  get length(): number {
    return this._length;
  }
  set length(v: number) {
    const length = toLength(v);
    if (length === this._length) return;
    this._length = length;
    if (this.isConnected) {
      this._connectSlots();
      this._sync();
    }
  }

  @property({ type: String })
  get type(): PinInputType {
    return this._type;
  }
  set type(v: PinInputType) {
    const allowed: PinInputType[] = ["numeric", "alphanumeric"];
    this._type = allowed.includes(v) ? v : "numeric";
    if (this.isConnected) this._sync();
  }

  @property({ type: String })
  get placeholder(): string {
    return this._placeholder;
  }
  set placeholder(v: string) {
    const text = v === null || v === undefined ? null : String(v);
    mirrorAttribute(this, "placeholder", text);
    this._placeholder = text ?? DEFAULT_PLACEHOLDER;
    if (this.isConnected) this._sync();
  }

  /** Combined value of all filled slots */
  get value(): string {
    return this._slots.map((s) => s.value).join("");
  }

  /** Clear all slots and reset focus to the first one */
  clear() {
    this._write("");
    this._report(() => {
      this.emit("change", { value: "" });
      this._slots[0]?.focus();
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.setAttribute("data-hp-component", "pin-input");
    this.setAttribute("role", "group");
    this.setAttribute("aria-label", this.getAttribute("aria-label") ?? "PIN input");

    this._connectSlots();
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  override formDisabledCallback() {
    if (this.isConnected) this._sync();
  }

  formAssociatedCallback() {
    if (this.isConnected) this._sync();
  }

  // As with a native control, neither of these reports a change.
  formResetCallback() {
    this._write("");
  }

  formStateRestoreCallback(state: string | null) {
    this._write(state ?? "");
  }

  /** Writes each character in its box. A space, or no character, leaves the box empty. */
  private _write(text: string) {
    for (const [index, slot] of this._slots.entries()) {
      slot.value = this._filterValue(text.charAt(index));
    }
    this._sync();
  }

  /** The generated inputs in this element, also the ones that a clone brought. */
  private _findSlots(): HTMLInputElement[] {
    const slots = this.querySelectorAll<HTMLInputElement>("input[data-hp-pin-slot]");
    return Array.from(slots).filter((slot) => slot.closest(this.localName) === this);
  }

  /**
   * Uses the inputs that are already here, and adds or removes the last ones until there are
   * `length`. After a move, or with another length, they are the ones of this element and keep
   * their characters. A clone brings copies of the ones of the original and starts empty: no
   * attribute holds the value.
   */
  private _connectSlots() {
    const slots = this._findSlots();
    for (const extra of slots.splice(this._length)) extra.remove();
    for (const slot of slots) {
      if (!this._slots.includes(slot)) {
        slot.value = "";
        // The one that a toolbar around the original wrote: the copy may be outside of it.
        slot.removeAttribute("tabindex");
      }
    }
    while (slots.length < this._length) {
      const slot = this._createSlot(slots.length);
      if (slots.length) slots.at(-1)!.after(slot);
      else this.append(slot);
      slots.push(slot);
    }
    for (const slot of slots) this._listenTo(slot);
    this._slots = slots;
  }

  private _createSlot(index: number): HTMLInputElement {
    const input = document.createElement("input");
    input.setAttribute("data-hp-pin-slot", String(index));
    input.setAttribute("aria-label", `Digit ${index + 1}`);
    input.maxLength = 1;
    input.autocomplete = "one-time-code";
    return input;
  }

  /**
   * The signal ends with each disconnection, so this is needed after each connection. Adding
   * the same listener again does nothing.
   */
  private _listenTo(slot: HTMLInputElement) {
    slot.addEventListener("keydown", this._onKeydown, { signal: this.signal });
    slot.addEventListener("input", this._onInput, { signal: this.signal });
    slot.addEventListener("paste", this._onPaste, { signal: this.signal });
    slot.addEventListener("focus", this._onFocus, { signal: this.signal });
  }

  // A full box takes a character only while its text is selected, and a press on selected text
  // puts the caret there when the button goes up.
  private _onMouseup = (e: MouseEvent) => {
    if (e.button === 0 && this._focusedBox(e)) e.preventDefault();
  };

  private _onClick = (e: MouseEvent) => {
    if (this.isDisabled) return;
    // Any other press has already put the caret.
    this._focusedBox(e)?.select();
    // The browser and hp-label send the click on a label to the component itself.
    if (e.target !== this) return;
    // A press between the boxes is not one on a label, unless the label is around them.
    if (this._isOnBackground(e) && !this.closest("label")) return;
    // An hp-label around the boxes also sends the click on one of them.
    if (this.contains(this._root.activeElement)) return;
    this._slots[0]?.focus();
  };

  /** The box of the event, if it has the focus. */
  private _focusedBox(e: Event): HTMLInputElement | undefined {
    return this._slots.find((slot) => slot === e.target && slot === this._root.activeElement);
  }

  /** Whether the user pressed the component itself. The click of a label has the point of the label. */
  private _isOnBackground({ isTrusted, clientX, clientY }: MouseEvent): boolean {
    return isTrusted && this.contains(this._root.elementFromPoint(clientX, clientY));
  }

  private get _root(): Document | ShadowRoot {
    return this.getRootNode() as Document | ShadowRoot;
  }

  /**
   * Runs what tells the page about a change. Its listeners find the new state, and can write in
   * the boxes.
   */
  private _report(tell: () => void) {
    this._sync();
    tell();
    this._sync();
  }

  private _reportComplete(value: string) {
    if (this._isComplete()) this._report(() => this.emit("complete", { value }));
  }

  private _onFocus = (e: Event) => {
    const input = e.target as HTMLInputElement;
    input.select();
  };

  private _onInput = (e: Event) => {
    const input = e.target as HTMLInputElement;
    const idx = this._slotIndex(input);
    if (idx === -1) return;

    // Enforce allowed characters
    const raw = input.value;
    const filtered = this._filterValue(raw);
    if (filtered !== raw) {
      input.value = filtered;
    }

    // A whole code, as an SMS or a password manager writes it. Two characters can be the old one
    // and the one that replaces it.
    if (filtered.length > 2 && !(e as InputEvent).isComposing) {
      this._writeFrom(idx, filtered);
      return;
    }

    // Keep only the last character entered (handles paste-via-input on mobile)
    if (input.value.length > 1) {
      input.value = input.value.slice(-1);
    }

    const currentValue = this.value;
    this._report(() => {
      this.emit("change", { value: currentValue });
      if (input.value.length === 1 && idx < this._slots.length - 1) {
        this._slots[idx + 1].focus();
      }
    });
    this._reportComplete(currentValue);
  };

  private _onKeydown = (e: KeyboardEvent) => {
    // A disabled box keeps the focus, and gets keys, until the browser renders it.
    if (this.isDisabled) return;
    const input = e.target as HTMLInputElement;
    const idx = this._slotIndex(input);
    if (idx === -1) return;

    if (e.key === "Backspace") {
      if (input.value.length > 0) {
        input.value = "";
        this._report(() => this.emit("change", { value: this.value }));
      } else if (idx > 0) {
        const prev = this._slots[idx - 1];
        prev.value = "";
        this._report(() => {
          prev.focus();
          this.emit("change", { value: this.value });
        });
      }
      e.preventDefault();
      return;
    }

    if (e.key === "ArrowLeft" && idx > 0) {
      this._slots[idx - 1].focus();
      e.preventDefault();
      return;
    }

    if (e.key === "ArrowRight" && idx < this._slots.length - 1) {
      this._slots[idx + 1].focus();
      e.preventDefault();
      return;
    }

    if (e.key === "Home") {
      this._slots[0].focus();
      e.preventDefault();
      return;
    }

    if (e.key === "End") {
      this._slots[this._slots.length - 1].focus();
      e.preventDefault();
    }
  };

  private _onPaste = (e: ClipboardEvent) => {
    if (this.isDisabled) return;
    e.preventDefault();
    const input = e.target as HTMLInputElement;
    const idx = this._slotIndex(input);
    if (idx === -1) return;

    const raw = e.clipboardData?.getData("text") ?? "";
    this._writeFrom(idx, this._filterValue(raw));
  };

  /** Writes what the user gives at once in this box and the next ones, and reports it. */
  private _writeFrom(idx: number, filtered: string) {
    const chars = filtered.slice(0, this._length - idx).split("");

    for (let i = 0; i < chars.length; i++) {
      if (idx + i < this._slots.length) {
        this._slots[idx + i].value = chars[i];
      }
    }

    let currentValue = "";
    this._report(() => {
      // Move focus to next empty slot or last filled
      const nextEmpty = this._slots.find((s, i) => i >= idx && s.value === "");
      (nextEmpty ?? this._slots.at(-1)!).focus();
      currentValue = this.value;
      this.emit("change", { value: currentValue });
    });
    this._reportComplete(currentValue);
  }

  private _slotIndex(input: HTMLInputElement): number {
    return this._slots.indexOf(input);
  }

  private _filterValue(v: string): string {
    if (this._type === "numeric") {
      return v.replace(/[^0-9]/g, "");
    }
    return v.replace(/[^a-zA-Z0-9]/g, "");
  }

  private _isComplete(): boolean {
    return this._slots.length === this._length && this._slots.every((s) => s.value.length === 1);
  }

  private _sync() {
    const { isDisabled } = this;
    for (const slot of this._slots) {
      slot.inputMode = this._type === "numeric" ? "numeric" : "text";
      slot.placeholder = this._placeholder.charAt(0);
      slot.disabled = isDisabled;
      this._syncForm(slot);
    }

    this.setAttribute("aria-disabled", String(isDisabled));
    this.setAttribute("data-state", this._isComplete() ? "complete" : "incomplete");
    this.setAttribute("data-type", this._type);
    this.setFormValue(isDisabled ? null : this.value, this._stateToRestore);
  }

  /** Enter in a box submits the form of the box, and its reset empties it. */
  private _syncForm(slot: HTMLInputElement) {
    if (slot.hasAttribute("form") && !slot.hasAttribute(FORM_MARKER)) return;
    const form = this.getAttribute("form");
    mirrorAttribute(slot, "form", form);
    slot.toggleAttribute(FORM_MARKER, form !== null);
  }

  /** What _write() takes, or `null` if the browser would not save a native input like the boxes. */
  private get _stateToRestore(): string | null {
    const isPrivate = this._slots.some(
      (slot) => slot.type === "password" || slot.autocomplete === "off",
    );
    return isPrivate ? null : this._slots.map((slot) => slot.value || " ").join("");
  }
}
