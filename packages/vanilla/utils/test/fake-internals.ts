// happy-dom has no `attachInternals`. This fake records what an element gives to the browser,
// and `entries()` applies the rules of the browser to it. Only for tests: how real forms,
// labels and callbacks behave has to be checked in a browser.

type Recorded = { value: string | null; state: string | null };
const recorded = new WeakMap<Element, Recorded>();

function createInternals(element: HTMLElement) {
  // As in browsers, only once for each element.
  if (recorded.has(element)) throw new Error("ElementInternals was already attached.");
  recorded.set(element, { value: null, state: null });
  return {
    get form() {
      const id = element.getAttribute("form");
      return id === null ? element.closest("form") : document.getElementById(id);
    },
    setFormValue(value: string | null, state: string | null = value) {
      recorded.set(element, { value, state });
    },
  } as unknown as ElementInternals;
}

export function installFakeInternals() {
  HTMLElement.prototype.attachInternals = function () {
    return createInternals(this);
  };
}

export function removeFakeInternals() {
  delete (HTMLElement.prototype as Partial<HTMLElement>).attachInternals;
}

/** The state that the browser would keep to restore the element. */
export const savedState = (element: Element) => recorded.get(element)?.state;

/** What the form would send for its form-associated custom elements. */
export function entries(form: Element | null): [string, string][] {
  return Array.from(document.querySelectorAll<HTMLElement & { form?: unknown }>("*"))
    .filter((element) => recorded.has(element) && element.form === form)
    .filter(
      (element) => !element.hasAttribute("disabled") && !element.closest("fieldset[disabled]"),
    )
    .map((element) => [element.getAttribute("name"), recorded.get(element)!.value] as const)
    .filter((entry): entry is [string, string] => Boolean(entry[0]) && entry[1] !== null);
}
