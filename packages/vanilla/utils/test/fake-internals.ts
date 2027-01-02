// happy-dom has no `attachInternals`. This fake records what an element gives to the browser,
// and `entries()` applies the rules of the browser to it. Only for tests: how real forms,
// labels and callbacks behave has to be checked in a browser.

type Value = string | FormData | null;
type Recorded = { value: Value; state: Value };
const recorded = new WeakMap<Element, Recorded>();

function createInternals(element: HTMLElement) {
  // As in browsers, only once for each element.
  if (recorded.has(element)) throw new Error("ElementInternals was already attached.");
  recorded.set(element, { value: null, state: null });
  // Browsers call it at once, and also when the element moves to another form.
  new MutationObserver(() => (element as Control).formAssociatedCallback?.()).observe(element, {
    attributeFilter: ["form"],
  });
  return {
    get form() {
      const id = element.getAttribute("form");
      return id === null ? element.closest("form") : document.getElementById(id);
    },
    setFormValue(value: Value, state: Value = value) {
      recorded.set(element, { value, state });
    },
  } as unknown as ElementInternals;
}

// After the listeners of the page, as in browsers. happy-dom resets only native controls.
function resetControls(event: Event) {
  if (event.defaultPrevented) return;
  for (const control of controlsOf(event.target)) control.formResetCallback?.();
}

export function installFakeInternals() {
  document.addEventListener("reset", resetControls);
  HTMLElement.prototype.attachInternals = function () {
    return createInternals(this);
  };
}

export function removeFakeInternals() {
  document.removeEventListener("reset", resetControls);
  delete (HTMLElement.prototype as Partial<HTMLElement>).attachInternals;
}

/** The state that the browser would keep to restore the element. All of ours are text. */
export const savedState = (element: Element) =>
  recorded.get(element)?.state as string | null | undefined;

type Control = HTMLElement & {
  form?: unknown;
  formAssociatedCallback?(): void;
  formResetCallback?(): void;
};

const controlsOf = (form: EventTarget | null) =>
  Array.from(document.querySelectorAll<Control>("*")).filter(
    (element) => recorded.has(element) && element.form === form,
  );

// A <fieldset> does not disable what is in its first <legend>.
function isDisabled(control: Element) {
  if (control.hasAttribute("disabled")) return true;
  return Array.from(document.querySelectorAll("fieldset[disabled]")).some(
    (fieldset) =>
      fieldset.contains(control) && !fieldset.querySelector(":scope > legend")?.contains(control),
  );
}

/** What the form would send for its form-associated custom elements. */
export function entries(form: Element | null): [string, string][] {
  return controlsOf(form)
    .filter((control) => !isDisabled(control))
    .flatMap((control) => {
      const name = control.getAttribute("name");
      const { value } = recorded.get(control)!;
      // As in browsers, the name of the element does not count here: the entries have theirs.
      if (value instanceof FormData) return Array.from(value) as [string, string][];
      return name && value !== null ? [[name, value] as [string, string]] : [];
    });
}
