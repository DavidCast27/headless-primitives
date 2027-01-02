import { composedPathOf } from "./composed-tree.js";

/** `[disabled]` is for the engines that do not answer `:disabled`. */
const DISABLED =
  ":disabled, button[disabled], input[disabled], select[disabled], textarea[disabled]";

/**
 * Whether the browser lets `disabled` do something on the element. On a custom element it does only
 * if that takes part in forms, and happy-dom answers `:disabled` for the others too: a list can
 * have a disabled item that the user reaches, and the attribute can be behind the property.
 */
const canBeDisabled = ({ localName, constructor }: Element) =>
  !localName.includes("-") || !!(constructor as { formAssociated?: boolean }).formAssociated;

/** Whether the styles let `element` show. `undefined` where there is no `checkVisibility()`. */
const isRendered = (element: Element): boolean | undefined =>
  element.checkVisibility?.({ checkVisibilityCSS: true });

function isModalDialog(element: Element): boolean {
  try {
    return element.matches("dialog:modal");
  } catch {
    // The browser does not know the selector.
    return false;
  }
}

/**
 * Whether nothing stops `element` from taking the focus: `disabled`, its own or the one of a
 * `<fieldset>`, `inert`, or styles that do not render it, as with `hidden`. It does not say
 * whether the element is of a kind that takes the focus.
 *
 * With `within`, only what is inside that element counts, and not what hides all of it: the
 * controls of a closed dialog are the ones that it has when it opens.
 */
export function canTakeFocus(element: Element, within?: Element): boolean {
  if (canBeDisabled(element) && element.matches(DISABLED)) return false;
  const path = composedPathOf(element);
  const end = within ? path.indexOf(within) : -1;
  const around = path
    .slice(0, end === -1 ? undefined : end)
    .filter((node) => node instanceof Element);
  for (const each of around) {
    if (each.hasAttribute("inert")) return false;
    // It is not inert because of what is around it.
    if (isModalDialog(each)) break;
  }

  const rendered = isRendered(element);
  if (rendered) return true;
  // With `display: contents` it has no box, but what is in it can have one.
  const isWithinHidden =
    !!within && isRendered(within) === false && getComputedStyle(within).display !== "contents";
  if (rendered === false && !isWithinHidden) return false;
  // The styles tell nothing here, so the markup does.
  return !around.some((each) => each.hasAttribute("hidden"));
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
