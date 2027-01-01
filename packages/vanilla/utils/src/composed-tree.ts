/**
 * The focused element. For one inside a shadow root, `document.activeElement` is the host. A
 * closed root shows it only to what it has inside: give a node to look in the ones around it.
 */
export function deepActiveElement(from?: Node): Element | null {
  return activeElementThrough(from ? shadowRootsAround(from) : []);
}

/** The focused element, also when it is inside one of `closedRoots`. */
export function activeElementThrough(closedRoots: readonly ShadowRoot[]): Element | null {
  let active = document.activeElement;
  while (active) {
    const root = active.shadowRoot ?? closedRoots.find(({ host }) => host === active);
    if (!root?.activeElement) break;
    active = root.activeElement;
  }
  return active;
}

export const shadowRootsAround = (node: Node) =>
  composedPathOf(node).filter((around) => around instanceof ShadowRoot);

/**
 * `node` and everything around it, as in the path of an event: through the slot that shows it
 * and out of shadow roots. A closed root does not say which slot shows a node: the ones of
 * `closedRoots` are looked up.
 */
export function composedPathOf(node: Node, closedRoots: readonly ShadowRoot[] = []): Node[] {
  const path: Node[] = [];
  let current: Node | null | undefined = node;
  while (current) {
    path.push(current);
    const { assignedSlot, parentNode, host } = current as Partial<Element & ShadowRoot>;
    current = assignedSlot ?? closedSlotOf(current, closedRoots) ?? parentNode ?? host;
  }
  return path;
}

function closedSlotOf(node: Node, closedRoots: readonly ShadowRoot[]) {
  const root = closedRoots.find(({ host }) => host === node.parentNode);
  const slots = Array.from(root?.querySelectorAll("slot") ?? []);
  return slots.find((slot) => slot.assignedNodes().includes(node));
}

/** Whether `node` is `container` or is inside it, slots and shadow roots included. */
export function isWithin(node: Node, container: Node | null): boolean {
  return container !== null && composedPathOf(node).includes(container);
}
