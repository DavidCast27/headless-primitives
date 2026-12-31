/**
 * Whether the browser renders `element`. With `display: contents` it has no box, so
 * checkVisibility() is false while what is in it is shown, which can be only text: what is around
 * it says if it is. Where there is no checkVisibility(), every element is rendered.
 */
export function isRendered(element: Element): boolean {
  let current: Element | undefined = element;
  while (current?.checkVisibility && !current.checkVisibility()) {
    if (getComputedStyle(current).display !== "contents") return false;
    const { assignedSlot, parentElement }: Element = current;
    // No slot of the shadow root around it shows it.
    if (parentElement?.shadowRoot && !assignedSlot) return false;
    current = assignedSlot ?? parentElement ?? (current.getRootNode() as Partial<ShadowRoot>).host;
  }
  return true;
}
