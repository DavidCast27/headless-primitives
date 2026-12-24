/** Holds the text written by the component, so that a label from the consumer can be told apart. */
const MARKER = "data-hp-auto-label";

/**
 * Keeps `aria-label` up to date unless the consumer names the element: with its own `aria-label`,
 * with `aria-labelledby`, or in another way reported by `isNamed`. The marker is an attribute so
 * that it also works in cloned markup. A consumer label identical to the last generated text
 * cannot be told apart: it counts as generated and keeps being updated.
 */
export function syncAutoLabel(element: HTMLElement, label: string, isNamed = false): void {
  const current = element.getAttribute("aria-label");
  const isOwn = current !== null && current === element.getAttribute(MARKER);
  if (current !== null && !isOwn) {
    element.removeAttribute(MARKER);
  } else if (isNamed || element.hasAttribute("aria-labelledby")) {
    element.removeAttribute("aria-label");
    element.removeAttribute(MARKER);
  } else {
    element.setAttribute("aria-label", label);
    element.setAttribute(MARKER, label);
  }
}
