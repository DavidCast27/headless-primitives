import { composedPathOf } from "./composed-tree.js";

/** `[disabled]` is for the engines that do not answer `:disabled`. */
const DISABLED =
  ":disabled, button[disabled], input[disabled], select[disabled], textarea[disabled]";

/** Whether the styles let `element` show. Without `checkVisibility()`, they are taken to. */
const isRendered = (element: Element) =>
  element.checkVisibility?.({ checkVisibilityCSS: true }) ?? true;

/**
 * Whether nothing stops `element` from taking the focus: `disabled`, its own or the one of a
 * `<fieldset>`, `hidden`, `inert`, or styles that do not render it. It does not say whether the
 * element is of a kind that takes the focus.
 *
 * With `within`, only what is inside that element counts, and not what hides all of it: the
 * controls of a closed dialog are the ones that it has when it opens.
 */
export function canTakeFocus(element: Element, within?: Element): boolean {
  if (element.matches(DISABLED)) return false;
  for (const around of composedPathOf(element)) {
    if (around === within) break;
    if (around instanceof Element && around.matches("[hidden], [inert]")) return false;
  }
  if (isRendered(element)) return true;
  // With `display: contents` it has no box, but what is in it can have one.
  return !!within && !isRendered(within) && getComputedStyle(within).display !== "contents";
}

/**
 * Whether the browser shows a focus ring for `element`, or for what has the focus in its shadow
 * root. It does for a keyboard and for a text field, and not for a mouse click or a tap on a
 * button.
 *
 * A closed shadow root does not say it. A custom element that has the focus only through one
 * counts as with a ring, so that the keyboard always does.
 */
export function hasFocusRing(element: Element): boolean {
  let focused = element;
  while (focused.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
  try {
    if (focused.matches(":focus-visible")) return true;
  } catch {
    // The browser does not know the selector.
    return true;
  }
  return (
    focused.localName.includes("-") &&
    !focused.shadowRoot &&
    !focused.hasAttribute("tabindex") &&
    (focused.getRootNode() as Document | ShadowRoot).activeElement === focused
  );
}
