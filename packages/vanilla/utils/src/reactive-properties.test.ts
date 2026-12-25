/// <reference types="vite/client" />
import { describe, expect, it, vi } from "vitest";

// Every package of the monorepo is loaded here, so a new component is covered as
// soon as its folder exists.
const defineSpy = vi.spyOn(customElements, "define");
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
const packages = Object.keys(loaders).filter((path) => !path.includes("/utils/"));
for (const path of packages) await loaders[path]();

type ReactiveElementClass = CustomElementConstructor & {
  elementProperties?: Map<PropertyKey, unknown>;
};
const elements = defineSpy.mock.calls.map(
  ([tag, ctor]) => [tag, ctor as ReactiveElementClass] as const,
);

function declaredProperties(ctor: ReactiveElementClass) {
  return [...(ctor.elementProperties?.keys() ?? [])];
}

describe("reactive properties of every registered element", () => {
  it("loads all the packages", () => {
    const registered = elements.map(([tag]) => tag);
    // One element per kind of declaration, so that an empty list cannot pass.
    expect(registered).toEqual(expect.arrayContaining(["hp-tab", "hp-switch", "hp-select"]));
    expect(packages.length).toBeGreaterThan(30);
    expect(elements.length).toBeGreaterThan(packages.length);
  });

  it.each(elements)("%s does not shadow its Lit accessors", (tag, ctor) => {
    const element = document.createElement(tag);
    const shadowed = declaredProperties(ctor).filter((name) => Object.hasOwn(element, name));
    expect(shadowed).toEqual([]);
  });

  // Browsers make document.createElement() throw in this case.
  it.each(elements)("%s does not write attributes while it is constructed", (tag) => {
    expect(document.createElement(tag).getAttributeNames()).toEqual([]);
  });
});
