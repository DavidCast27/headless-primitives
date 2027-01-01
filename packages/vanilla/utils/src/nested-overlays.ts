/**
 * The first `name` element of `root` that is its own, and not the one of a component of the
 * same kind nested in it. `querySelector()` returns the part of the nested component when
 * that one comes first in the markup.
 *
 * @internal
 */
export function ownPart(root: HTMLElement, name: string): HTMLElement | null {
  const parts = Array.from(root.querySelectorAll<HTMLElement>(name));
  return parts.find((part) => part.closest(root.localName) === root) ?? null;
}
