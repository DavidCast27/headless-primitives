type Fieldset = Element & { disabled?: boolean };

/** Matches an `hp-fieldset`, and a subclass of it under another tag once it has connected. */
export const FIELDSET_SELECTOR = `hp-fieldset, [data-hp-component="fieldset"]`;

/**
 * What counts as a legend of an `hp-fieldset`. As in HTML, a disabled fieldset does not
 * disable what is in the first of its children that matches.
 */
export const FIELDSET_LEGEND_SELECTOR = "legend, hp-fieldset-legend";

const ANY_FIELDSET_SELECTOR = `fieldset, ${FIELDSET_SELECTOR}`;

/**
 * Whether a disabled fieldset around the element disables it. `fieldsets` selects the kinds
 * that count.
 */
export function isInDisabledFieldset(element: Element, fieldsets = FIELDSET_SELECTOR): boolean {
  let child = element;
  let parent = element.parentElement as Fieldset | null;
  while (parent) {
    if (parent.matches(fieldsets)) {
      // Before its upgrade, hp-fieldset has only the attribute.
      const isDisabled = parent.disabled ?? parent.hasAttribute("disabled");
      if (isDisabled && !isFirstLegend(child, parent)) return true;
    }
    child = parent;
    parent = parent.parentElement;
  }
  return false;
}

// Looks back from the child and not through all the children, which can be thousands.
function isFirstLegend(child: Element, fieldset: Element): boolean {
  const legends = fieldset.localName === "fieldset" ? "legend" : FIELDSET_LEGEND_SELECTOR;
  if (!child.matches(legends)) return false;
  let previous = child.previousElementSibling;
  while (previous && !previous.matches(legends)) previous = previous.previousElementSibling;
  return !previous;
}

/**
 * Whether a disabled `<fieldset>` or `hp-fieldset` around the element disables it. For a
 * component that sends nothing with a form: the others extend `FormAssociatedElement`.
 *
 * @internal
 */
export function isDisabledByFieldset(element: Element): boolean {
  return isInDisabledFieldset(element, ANY_FIELDSET_SELECTOR);
}

/**
 * Calls `onChange` when `isDisabledByFieldset()` may have changed, until `signal` aborts. Call
 * it each time the element connects: it watches the fieldsets that are around it then.
 *
 * @internal
 */
export function watchFieldsets(element: Element, onChange: () => void, signal: AbortSignal) {
  let observer: MutationObserver | undefined;
  let child = element;
  for (let parent = element.parentElement; parent; child = parent, parent = child.parentElement) {
    if (!parent.matches(ANY_FIELDSET_SELECTOR)) continue;
    observer ??= new MutationObserver(onChange);
    observer.observe(parent, {
      attributeFilter: ["disabled"],
      // Another legend can be the first one after a change.
      childList: child.matches(FIELDSET_LEGEND_SELECTOR),
    });
    if (!parent.matches(FIELDSET_SELECTOR)) continue;
    // hp-fieldset writes its attribute later than its state.
    parent.addEventListener("hp-disable", onChange, { signal });
    parent.addEventListener("hp-enable", onChange, { signal });
  }
  if (observer) signal.addEventListener("abort", () => observer.disconnect(), { once: true });
}
