import { ReactiveElement } from "lit";

type Early = { ctor: unknown; properties: Record<string, unknown> };
let early: Early | null = null;

/**
 * happy-dom does not upgrade the elements that exist when their tag is defined. In a browser,
 * a property assigned before the definition is an own property of the element, and
 * `HTMLElement()` returns that element to the constructor of the class. This goes between both
 * classes, so the constructor of Lit finds the same own properties as in a browser.
 */
class ExistingElement extends HTMLElement {
  constructor() {
    super();
    if (new.target !== early?.ctor) return;
    for (const [name, value] of Object.entries(early.properties)) {
      const descriptor = { value, writable: true, enumerable: true, configurable: true };
      Object.defineProperty(this, name, descriptor);
    }
    early = null;
  }
}
// `super()` looks for the parent class each time that it runs.
Object.setPrototypeOf(ReactiveElement, ExistingElement);

/** Runs `create`. The first `tag` that it creates had `properties` before it was defined. */
export function withEarlyProperties<T>(
  tag: string,
  properties: Record<string, unknown>,
  create: () => T,
): T {
  early = { ctor: customElements.get(tag), properties };
  const created = create();
  if (early) throw new Error(`${tag} was not created, or is not a Lit element.`);
  return created;
}

/**
 * Appends `tree` to the page. A browser runs `connectedCallback()` in the order of the
 * document, with the whole tree connected. happy-dom runs the one of the children first.
 */
export function connect(tree: HTMLElement) {
  const elements = Array.from(tree.querySelectorAll<ReactiveElement>("*")).filter(
    (element) => element instanceof ReactiveElement,
  );
  for (const element of elements) element.connectedCallback = () => {};
  document.body.append(tree);
  for (const element of elements) {
    Reflect.deleteProperty(element, "connectedCallback");
    if (element.isConnected) element.connectedCallback();
  }
}
