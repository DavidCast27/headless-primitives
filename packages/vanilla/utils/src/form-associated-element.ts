import { HeadlessElement } from "./headless-element.js";

type Fieldset = Element & { disabled?: boolean };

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
  get form(): HTMLFormElement | null {
    return this.internals?.form ?? null;
  }
  // React assigns `form="id"` as a property, which throws if there is only a getter.
  set form(id: string | null | undefined) {
    if (typeof id === "string") this.setAttribute("form", id);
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
   * HTML, a `<fieldset>` does not disable what is in its first `<legend>`.
   *
   * Without the API nothing reports when a `<fieldset>` is enabled again, so it does not count.
   */
  protected get isInDisabledFieldset(): boolean {
    const fieldsets = this.internals?.setFormValue ? "fieldset, hp-fieldset" : "hp-fieldset";
    let fieldset = this.parentElement?.closest<Fieldset>(fieldsets);
    while (fieldset) {
      const legend = Array.from(fieldset.children).find((child) => child.localName === "legend");
      // Before its upgrade, hp-fieldset has only the attribute.
      const isDisabled = fieldset.disabled ?? fieldset.hasAttribute("disabled");
      if (isDisabled && !legend?.contains(this)) return true;
      fieldset = fieldset.parentElement?.closest<Fieldset>(fieldsets);
    }
    return false;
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
    let fieldset = this.closest("hp-fieldset");
    while (fieldset) {
      fieldset.addEventListener("hp-disable", onChange, { signal: this.signal });
      fieldset.addEventListener("hp-enable", onChange, { signal: this.signal });
      fieldset = fieldset.parentElement?.closest("hp-fieldset") ?? null;
    }
  }
}
