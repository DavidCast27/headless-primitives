const roles = (...names: string[]) => names.map((name) => `[role='${name}']`).join(", ");

/** What a user fills in. Nobody does that with a hidden input. */
const FIELDS = `input:not([type='hidden']), select, textarea, ${roles(
  "checkbox",
  "combobox",
  "progressbar",
  "searchbox",
  "slider",
  "spinbutton",
  "switch",
  "textbox",
)}`;
/** What can hold several of them. */
const GROUPS = `fieldset, ${roles("group", "radiogroup")}`;
/** They are the options of a group, and each one has its own name. */
const OPTIONS = `input[type='checkbox'], input[type='radio'], ${roles("checkbox", "switch")}`;

/** The components to which an `hp-field` gave a role. */
const withGivenRole = new WeakSet<Element>();

/** Whether the element sends a value with a form by itself, as `hp-select` does. */
const isFormComponent = (element: Element) =>
  Boolean(
    (customElements.get(element.localName) as { formAssociated?: boolean } | undefined)
      ?.formAssociated,
  );

/** The form component that `element` is, or is a piece of, without leaving the `hp-field-control`. */
export function formComponentOf(element: Element): HTMLElement | null {
  const holder = element.closest("hp-field-control");
  let found: Element | null = null;
  for (let at: Element | null = element; at && at !== holder; at = at.parentElement) {
    // Outside of a field, only the element itself: one around it is another control.
    if (isFormComponent(at)) found = at;
    if (!holder) break;
  }
  return found as HTMLElement | null;
}

/** What `container` has, without what is in another field, or in the list of a select. */
function within(container: Element, selector: string): HTMLElement[] {
  const field = container.closest("hp-field");
  return Array.from(container.querySelectorAll<HTMLElement>(selector)).filter((element) => {
    if (element.closest("hp-field") !== field) return false;
    const list = element.closest("[role='listbox']");
    return !list || !container.contains(list);
  });
}

/**
 * The element inside an `hp-field-control` that the label names: the one that has the role. That
 * is the group when there are several controls, and each of them keeps its own name.
 */
export function findControl(holder: HTMLElement): HTMLElement | null {
  const first = within(holder, `${FIELDS}, ${GROUPS}`)[0];
  // A palette of colors has only buttons.
  const component = formComponentOf(
    first ?? within(holder, `button, ${roles("button")}`)[0] ?? holder,
  );

  // It has the role in a piece of its own, such as the thumb of a slider, or nowhere.
  if (component && (!component.hasAttribute("role") || withGivenRole.has(component))) {
    const fields = within(component, FIELDS);
    return fields.length === 1 ? fields[0]! : component;
  }
  if (!first) return null;

  // Around one text field, with a button for example, a group is only its frame.
  if (first.matches(`fieldset, ${roles("group")}`)) {
    const [inside, ...others] = within(first, `${FIELDS}, ${GROUPS}`);
    const isFrame = inside && !others.length && !inside.matches(OPTIONS);
    if (isFrame && !inside.hasAttribute("aria-label")) return inside;
  }
  return first;
}

/** Whether its own `<legend>` names it, which an `aria-labelledby` would take away. */
export const hasLegend = (control: HTMLElement) =>
  control.localName === "fieldset" &&
  Array.from(control.children).some(({ localName }) => localName === "legend");

/** A name needs a role. A component of several controls that has none, such as a color picker, is a group. */
export function giveRole(control: HTMLElement): void {
  if (control.hasAttribute("role") || !isFormComponent(control)) return;
  withGivenRole.add(control);
  control.setAttribute("role", "group");
}

export function takeRole(control: HTMLElement): void {
  if (withGivenRole.delete(control) && control.getAttribute("role") === "group") {
    control.removeAttribute("role");
  }
}
