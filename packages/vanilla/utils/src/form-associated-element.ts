import { property } from "lit/decorators.js";
import { FIELDSET_SELECTOR, isInDisabledFieldset } from "./disabled-fieldset.js";
import { HeadlessElement } from "./headless-element.js";

// Not a field: a subclass with one of the same name would replace it.
const attached = new WeakMap<Element, ElementInternals>();

/**
 * Base of the components that send a value with a form. It uses `ElementInternals`, so the
 * component adds no element of its own to the page. The browser supplies the rest: the
 * `form` attribute, `form.elements`, and the callbacks for reset, disabled and restore.
 *
 * A subclass has a reflected `name`, calls `setFormValue()` whenever its value or its state
 * changes, and implements the callbacks that it needs.
 *
 * The browser reads `name` and `disabled` from the attributes, and Lit writes those a
 * microtask later. A subclass writes them in the setter, so that a form that is sent right
 * after the change sees it.
 *
 * Without the API (Safari before 16.4, happy-dom, a server) the element keeps working and
 * sends nothing.
 */
export class FormAssociatedElement extends HeadlessElement {
  // A getter: the build turns a static field into a static block, and Safari before 16.4
  // then rejects the whole file.
  static get formAssociated(): boolean {
    return true;
  }

  /**
   * The internals of the element, or `undefined` without the API. Browsers attach them only
   * once, so a subclass uses this and never calls `attachInternals()`. A browser can lack
   * some of the members.
   */
  protected get internals(): Partial<ElementInternals> | undefined {
    const internals = attached.get(this) ?? this.attachInternals?.();
    if (internals) attached.set(this, internals);
    return internals;
  }

  /** The form that the element belongs to, or `null`. */
  // Lit has to know it, to apply a value that was set before the element is defined. It must
  // not observe the attribute: the setter writes it, and would run again without an end.
  @property({ attribute: false })
  get form(): HTMLFormElement | null {
    return this.internals?.form ?? null;
  }
  // React assigns `form="id"` as a property, which throws if there is only a getter.
  set form(id: string | number | null | undefined) {
    if (typeof id === "string" || typeof id === "number") this.setAttribute("form", String(id));
    else this.removeAttribute("form");
  }

  /**
   * Sets what the form sends under the `name` of the element. `null` sends nothing. The
   * browser gives `state` back to `formStateRestoreCallback()`, also when the value is `null`.
   */
  protected setFormValue(value: string | null, state: string | null = value) {
    this.internals?.setFormValue?.(value, state);
  }

  /**
   * Whether a disabled `<fieldset>` or `hp-fieldset` around the element disables it. As in
   * HTML, neither disables what is in its first legend.
   *
   * Without the API nothing reports when a `<fieldset>` is enabled again, so it does not count.
   */
  protected get isInDisabledFieldset(): boolean {
    const hasApi = Boolean(this.internals?.setFormValue);
    return isInDisabledFieldset(this, hasApi ? `fieldset, ${FIELDSET_SELECTOR}` : undefined);
  }

  /**
   * Runs when the `disabled` attribute or a fieldset around the element may have disabled or
   * enabled it. Read the state from the own `disabled` and `isInDisabledFieldset`: the browser
   * passes an argument, but it does not count `hp-fieldset`.
   */
  formDisabledCallback() {}

  override connectedCallback() {
    super.connectedCallback();
    // The browser only reports the native fieldset.
    const onChange = () => this.formDisabledCallback();
    let fieldset = this.closest(FIELDSET_SELECTOR);
    while (fieldset) {
      fieldset.addEventListener("hp-disable", onChange, { signal: this.signal });
      fieldset.addEventListener("hp-enable", onChange, { signal: this.signal });
      fieldset = fieldset.parentElement?.closest(FIELDSET_SELECTOR) ?? null;
    }
  }
}
