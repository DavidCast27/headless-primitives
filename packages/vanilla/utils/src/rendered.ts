/**
 * Whether the browser renders `element`. With `display: contents` it has no box, so
 * checkVisibility() is false while what is in it is shown: it is rendered when it or anything in
 * it has a box. Where there is no checkVisibility(), every element is rendered.
 */
export function isRendered(element: Element): boolean {
  if (!element.checkVisibility || element.checkVisibility()) return true;
  return [...element.querySelectorAll("*")].some((each) => each.checkVisibility?.());
}
