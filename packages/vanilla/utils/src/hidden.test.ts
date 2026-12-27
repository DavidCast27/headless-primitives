/// <reference types="vite/client" />
import { describe, expect, it, vi } from "vitest";
import baseCss from "./base.css?raw";

// Every package of the monorepo is loaded here, so a new element is checked as soon as its
// folder exists.
const defineSpy = vi.spyOn(customElements, "define");
const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
const packages = Object.keys(loaders).filter((path) => !path.includes("/utils/"));
for (const path of packages) await loaders[path]();
const registered = defineSpy.mock.calls.map(([tag]) => tag);

// happy-dom does not apply `!important` or `:where()`, so these tests read the source of base.css.
const rules = Array.from(
  baseCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ([, selector, body]) => ({
    selector: selector.trim().replace(/\s+/g, " "),
    declarations: body
      .split(";")
      .map((declaration) => declaration.trim().replace(/\s+/g, " "))
      .filter(Boolean),
  }),
);

const SHARED_RULE = /^:where\((.+)\)\[hidden\]:not\(\[hidden="until-found" i\]\)$/;
const sharedRules = rules.filter(({ selector }) => SHARED_RULE.test(selector));
const listed = sharedRules.flatMap(({ selector }) =>
  selector
    .match(SHARED_RULE)![1]
    .split(",")
    .map((tag) => tag.trim()),
);

/** The hp-* type selectors of a selector: not attributes, classes or custom properties. */
const elementsIn = (selector: string) =>
  Array.from(selector.matchAll(/(?<![\w\-[.#:"=])hp-[a-z0-9-]+/g), ([tag]) => tag);

describe("base.css hidden rule", () => {
  // Without this rule, the `display` that base.css or the consumer gives a component overrides
  // the `[hidden] { display: none }` of the browser, and the element stays visible.
  it("hides with one shared rule that leaves `hidden=until-found` to the browser", () => {
    expect(sharedRules.map(({ declarations }) => declarations)).toEqual([
      ["display: none !important"],
    ]);
  });

  // With `display: none`, find in page cannot reveal an element that has `hidden="until-found"`.
  it("leaves `hidden=until-found` to the browser in every rule that hides with `hidden`", () => {
    const hiding = rules
      .filter(({ declarations }) => declarations.some((d) => d.startsWith("display: none")))
      .map(({ selector }) => selector)
      .filter((selector) => selector.includes("[hidden]"));

    expect(hiding.length).toBeGreaterThan(0);
    expect(
      hiding.filter((selector) =>
        /\[hidden\](?!:not\(\[hidden="until-found" i\]\))/.test(selector),
      ),
    ).toEqual([]);
  });

  it("lists every registered element, and nothing else", () => {
    // One element per kind of package, so that an empty list cannot pass.
    expect(registered).toEqual(expect.arrayContaining(["hp-tab", "hp-switch", "hp-select"]));
    expect(packages.length).toBeGreaterThan(30);

    expect(listed.toSorted()).toEqual(registered.toSorted());
  });

  it("lists every element that base.css gives a display", () => {
    const displayed = rules
      .filter(({ declarations }) => declarations.some((d) => d.startsWith("display:")))
      .flatMap(({ selector }) => elementsIn(selector));

    expect(displayed.length).toBeGreaterThan(100);
    expect(displayed.filter((tag) => !listed.includes(tag))).toEqual([]);
  });
});
