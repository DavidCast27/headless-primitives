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

/** The public accessors with a setter that Lit does not know about, inherited ones included. */
function plainAccessors(ctor: ReactiveElementClass) {
  const declared = new Set(declaredProperties(ctor));
  const names = new Set<string>();
  for (
    let proto = ctor.prototype;
    proto && proto !== HTMLElement.prototype;
    proto = Object.getPrototypeOf(proto)
  ) {
    for (const [name, { set }] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
      if (set && !name.startsWith("_") && !declared.has(name)) names.add(name);
    }
  }
  return [...names];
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

  // React assigns null or undefined to clear a property.
  it.each(elements)("%s does not write null or undefined as text", async (tag, ctor) => {
    for (const empty of [null, undefined]) {
      for (const name of declaredProperties(ctor)) {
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

  it("finds the accessors that are not Lit properties", () => {
    const found = elements.flatMap(([tag, ctor]) =>
      plainAccessors(ctor).map((name) => `${tag}.${name}`),
    );
    // One declared by the element and one that it inherits.
    expect(found).toEqual(expect.arrayContaining(["hp-toggle-group.value", "hp-switch.form"]));
  });

  // An error while React assigns a property unmounts the whole app.
  it.each(elements)("%s accepts null and undefined in its other accessors", async (tag, ctor) => {
    const failures: string[] = [];
    for (const name of plainAccessors(ctor)) {
      for (const empty of [null, undefined]) {
        for (const moment of ["before", "after"]) {
          const element = document.createElement(tag) as HTMLElement & Record<string, unknown>;
          try {
            if (moment === "after") document.body.append(element);
            element[name] = empty;
            void element[name];
            if (moment === "before") document.body.append(element);
            await new Promise(requestAnimationFrame);
            void element[name];
          } catch (error) {
            failures.push(`${name} = ${empty} ${moment} connecting: ${error}`);
          }
          element.remove();
        }
      }
    }
    expect(failures).toEqual([]);
  });

  // React assigns null or undefined to clear a property. Vue assigns "" to a text property and 0
  // to a number property, and then removes the attribute. Either way, the element is left as if
  // the property had never been set. These are the properties fixed in #151.
  const clearable: [tag: string, property: string, value: string | number | boolean][] = [
    ["hp-toolbar", "label", "Formatting"],
    ["hp-stepper", "value", 1],
    ["hp-stepper", "steps", 3],
    ["hp-stepper", "linear", true],
    ["hp-stepper-item", "index", 2],
    ["hp-carousel", "orientation", "vertical"],
    ["hp-carousel", "interval", 3000],
    ["hp-breadcrumb", "label", "Trail"],
    ["hp-slider", "value", 30],
    ["hp-slider", "min", 10],
    ["hp-slider", "max", 50],
    ["hp-slider", "step", 5],
    ["hp-progress", "value", 30],
    ["hp-progress", "min", 10],
    ["hp-progress", "max", 50],
  ];

  // The state of these two shows in their parts, so they are mounted with them.
  const steps = [1, 2, 3];
  const parts: Record<string, string> = {
    "hp-stepper": `
      <hp-stepper-list>${steps.map((step) => `<hp-stepper-item>${step}</hp-stepper-item>`).join("")}</hp-stepper-list>
      ${steps.map((step) => `<hp-stepper-panel>${step}</hp-stepper-panel>`).join("")}
      <hp-stepper-prev>Previous</hp-stepper-prev>
      <hp-stepper-next>Next</hp-stepper-next>
      <hp-stepper-finish>Finish</hp-stepper-finish>`,
    "hp-carousel": `
      <hp-carousel-content>${steps.map((step) => `<hp-carousel-item>${step}</hp-carousel-item>`).join("")}</hp-carousel-content>
      <hp-carousel-previous>Previous</hp-carousel-previous>
      <hp-carousel-next>Next</hp-carousel-next>
      ${steps.map((_, index) => `<hp-carousel-dot index="${index}"></hp-carousel-dot>`).join("")}`,
  };

  /**
   * The ARIA and state attributes of `element` and of the elements inside it, by position.
   * The ones that hold an id are left out: each element has its own. An attribute that was
   * removed and written again is a later one, so they are read in the order of their names.
   */
  function stateOf(element: Element): string[] {
    const holdsId = ["aria-controls", "aria-labelledby", "aria-describedby"];
    return [element, ...element.querySelectorAll("*")].flatMap((el, position) =>
      el
        .getAttributeNames()
        .filter((name) => name.startsWith("aria-") || name === "data-state")
        .filter((name) => !holdsId.includes(name))
        .sort()
        .map((name) => `${position} ${el.localName} ${name}="${el.getAttribute(name)}"`),
    );
  }

  it.each(clearable)(
    "%s.%s goes back to its default when it is cleared",
    async (tag, name, value) => {
      type Clearable = HTMLElement & Record<string, unknown>;
      const mount = async (assign?: (element: Clearable) => void) => {
        const element = document.createElement(tag) as Clearable;
        element.innerHTML = parts[tag] ?? "";
        document.body.append(element);
        assign?.(element);
        await new Promise(requestAnimationFrame);
        return element;
      };
      const neverSet = await mount();
      const set = await mount((element) => (element[name] = value));
      expect(set[name]).toBe(value);
      expect(set[name]).not.toEqual(neverSet[name]);
      if (parts[tag]) expect(stateOf(neverSet).length).toBeGreaterThan(10);

      const empties: unknown[] = [null, undefined];
      if (typeof value !== "boolean") empties.push("");
      if (typeof value === "number") empties.push(NaN);
      const ways = empties.map((empty) => (element: Clearable) => (element[name] = empty));
      if (typeof value !== "boolean") {
        ways.push((element) => {
          element[name] = typeof value === "number" ? 0 : "";
          element.removeAttribute(name);
        });
      }

      for (const clear of ways) {
        const element = await mount((el) => (el[name] = value));
        clear(element);
        await new Promise(requestAnimationFrame);
        expect(element[name]).toEqual(neverSet[name]);
        expect(stateOf(element)).toEqual(stateOf(neverSet));
        expect(element.outerHTML).not.toMatch(/null|undefined|NaN|aria-[a-z]+=""/);
        element.remove();
      }
      neverSet.remove();
      set.remove();
    },
  );
});
