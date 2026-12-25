/// <reference types="vite/client" />
import type { PropertyDeclaration } from "lit";
import { describe, expect, it, vi } from "vitest";

// Every package of the monorepo is loaded here, so a new component is covered as
// soon as its folder exists.
const defineSpy = vi.spyOn(customElements, "define");
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
const packages = Object.keys(loaders).filter((path) => !path.includes("/utils/"));
for (const path of packages) await loaders[path]();

type ReactiveElementClass = CustomElementConstructor & {
  elementProperties?: Map<PropertyKey, PropertyDeclaration & { wrapped?: boolean }>;
};
const elements = defineSpy.mock.calls.map(
  ([tag, ctor]) => [tag, ctor as ReactiveElementClass] as const,
);

function declaredProperties(ctor: ReactiveElementClass) {
  return [...(ctor.elementProperties?.keys() ?? [])];
}

// Accessors that already wrote null, undefined or NaN before the class fields were fixed.
const writesEmpty = new Set([
  "hp-breadcrumb.label",
  "hp-carousel.label",
  "hp-progress.value",
  "hp-progress.min",
  "hp-progress.max",
  "hp-scroll-area.orientation",
  "hp-scroll-area-scrollbar.orientation",
  "hp-slider.value",
  "hp-slider.min",
  "hp-slider.max",
  "hp-slider.step",
  "hp-slider.valueSuffix",
  "hp-stepper.orientation",
  "hp-toolbar.orientation",
]);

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

  // Otherwise Lit writes the default value into markup that never set it. Lit marks the
  // accessors written by hand as wrapped; some of them reflect their default on purpose.
  it.each(elements)("%s declares useDefault where it is needed", (tag, ctor) => {
    const element = document.createElement(tag) as unknown as Record<PropertyKey, unknown>;
    const missing = declaredProperties(ctor).filter((name) => {
      const { reflect, useDefault, wrapped } = ctor.elementProperties!.get(name)!;
      return reflect && !useDefault && !wrapped && (element[name] ?? false) !== false;
    });
    expect(missing).toEqual([]);
  });

  // React and Vue assign null or undefined to clear a property.
  it.each(elements)("%s does not write null or undefined as text", async (tag, ctor) => {
    for (const empty of [null, undefined]) {
      for (const name of declaredProperties(ctor)) {
        if (writesEmpty.has(`${tag}.${String(name)}`)) continue;
        const before = document.createElement(tag);
        Object.assign(before, { [name]: empty });
        const after = document.createElement(tag);
        document.body.append(before, after);
        await new Promise(requestAnimationFrame);
        Object.assign(after, { [name]: empty });
        await new Promise(requestAnimationFrame);
        expect(before.outerHTML + after.outerHTML).not.toMatch(/null|undefined|NaN/);
        before.remove();
        after.remove();
      }
    }
  });
});
