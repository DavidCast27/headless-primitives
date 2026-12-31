/** The focused element. For one inside a shadow root, `document.activeElement` is the host. */
export function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/**
 * `node` and everything around it, as in the path of an event: through the slot that shows it
 * and out of shadow roots.
 */
export function composedPathOf(node: Node): Node[] {
  const path: Node[] = [];
  let current: Node | null | undefined = node;
  while (current) {
    path.push(current);
    const { assignedSlot, parentNode, host } = current as Partial<Element & ShadowRoot>;
    current = assignedSlot ?? parentNode ?? host;
  }
  return path;
}

/** Whether `node` is `container` or is inside it, slots and shadow roots included. */
export function isWithin(node: Node, container: Node | null): boolean {
  return container !== null && composedPathOf(node).includes(container);
}
