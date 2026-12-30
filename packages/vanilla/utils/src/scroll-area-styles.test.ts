/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import baseCss from "./base.css?raw";
import scrollAreaCss from "../../styles/src/scroll-area.css?raw";

// happy-dom has no layout, so these tests read the source of base.css, and of scroll-area.css in
// the styles package.
//
// `hp-scroll-area-viewport` writes the length of the thumb as an inline `height` or `width`, and
// its position as a `transform`. It measures both on the padding box of the scrollbar
// (`clientHeight` or `clientWidth`). The stylesheet has to leave that size alone and to let the
// thumb start where the measured box starts.

interface Declaration {
  property: string;
  value: string;
}

type Orientation = "vertical" | "horizontal";

interface Rule {
  selectors: string[];
  declarations: Declaration[];
}

const readRules = (css: string): Rule[] =>
  Array.from(
    css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ([, selectors, body]) => ({
      selectors: selectors
        .split(/,(?![^(]*\))/) // not the commas inside `:where()`
        .map((selector) => selector.trim().replace(/\s+/g, " ")),
      declarations: body
        .split(";")
        .map((declaration) => declaration.trim().replace(/\s+/g, " "))
        .filter(Boolean)
        .map((declaration): Declaration => {
          const colon = declaration.indexOf(":");
          return {
            property: declaration.slice(0, colon).trim(),
            value: declaration.slice(colon + 1).trim(),
          };
        }),
    }),
  );

const baseRules = readRules(baseCss);
const stylesRules = readRules(scrollAreaCss);

/** The element that a selector styles: the type selector of its last compound. */
const subjectOf = (selector: string) =>
  selector
    .replace(/:where\(.*\)/, "") // it can name other elements
    .split(/[\s>+~]+/)
    .at(-1)!
    .match(/^[a-z-]+/)?.[0];

/** The declarations that reach `tag` in a scrollbar of the given orientation. */
function declarationsFor(
  tag: string,
  orientation: Orientation,
  rules = stylesRules,
): Declaration[] {
  const other = orientation === "vertical" ? "horizontal" : "vertical";
  return rules
    .filter(({ selectors }) =>
      selectors.some((selector) => subjectOf(selector) === tag && !selector.includes(`"${other}"`)),
    )
    .flatMap(({ declarations }) => declarations);
}

/** The values that a padding declaration sets on the two ends of a scrollbar. */
function paddingAlong({ property, value }: Declaration, orientation: Orientation): string[] {
  const parts = value.split(" ");
  if (property === "padding") {
    const [top, right = top, bottom = top, left = right] = parts;
    return orientation === "vertical" ? [top, bottom] : [right, left];
  }
  const ends =
    orientation === "vertical" ? /^padding-(top|bottom|block)/ : /^padding-(left|right|inline)/;
  return ends.test(property) ? parts : [];
}

describe("styles package scroll-area thumb", () => {
  // The scrollbar is a flex container. A thumb that can grow or shrink takes its length from the
  // flex layout, and the inline size is ignored: with `flex: 1` it always fills the track.
  it.each<Orientation>(["vertical", "horizontal"])(
    "keeps the length that the component writes on the thumb of a %s scrollbar",
    (orientation) => {
      const flex = declarationsFor("hp-scroll-area-thumb", orientation)
        .filter(({ property }) => property.startsWith("flex"))
        .map(({ property, value }) => `${property}: ${value}`);

      expect(flex).toEqual(["flex: none"]);
    },
  );

  // Across the scrollbar the thumb is as thick as the scrollbar. A minimum on that axis that is
  // larger than `--hp-scroll-area-scrollbar-size` makes the thumb stick out of it. Along the
  // scrollbar the component already keeps a minimum length.
  it.each<[Orientation, string]>([
    ["vertical", "min-width"],
    ["horizontal", "min-height"],
  ])("sets no minimum thickness on the thumb of a %s scrollbar", (orientation, property) => {
    const properties = declarationsFor("hp-scroll-area-thumb", orientation).map(
      (declaration) => declaration.property,
    );

    expect(properties.length).toBeGreaterThan(0);
    expect(properties).not.toContain(property);
  });

  // The thumb is laid out from the content box of the scrollbar, and the component moves it
  // through the length of the padding box. Padding at the ends of the scrollbar pushes the thumb
  // out of the scrollbar by that amount when the viewport is scrolled to the end.
  it.each<Orientation>(["vertical", "horizontal"])(
    "has no padding at the ends of a %s scrollbar",
    (orientation) => {
      const declarations = declarationsFor("hp-scroll-area-scrollbar", orientation);
      const padding = declarations.flatMap((declaration) => paddingAlong(declaration, orientation));

      expect(declarations.length).toBeGreaterThan(0);
      expect(padding.filter((value) => parseFloat(value) !== 0)).toEqual([]);
    },
  );
});

const PARTS = [
  "hp-scroll-area",
  "hp-scroll-area-viewport",
  "hp-scroll-area-content",
  "hp-scroll-area-scrollbar",
  "hp-scroll-area-thumb",
  "hp-scroll-area-corner",
];

/** The value that a stylesheet leaves on a part; a later declaration replaces an earlier one. */
const valuesFor = (tag: string, rules: Rule[], orientation: Orientation = "vertical") =>
  Object.fromEntries(
    declarationsFor(tag, orientation, rules).map(({ property, value }) => [property, value]),
  );

describe("base.css scroll-area", () => {
  // `auto` and not `scroll`: where native scrollbars take space, `scroll` always shows them.
  it("makes the viewport scroll", () => {
    expect(valuesFor("hp-scroll-area-viewport", baseRules)).toMatchObject({ overflow: "auto" });
  });

  // The grid of the root fits the viewport to its height or `max-height`. A size on the viewport
  // would win over one that the consumer sets in a layer, such as the utilities of Tailwind v4.
  // `minmax(0, 1fr)` lets the column get narrower than an in-flow thumb.
  it("fits the viewport to the root and sets no size on it", () => {
    expect(valuesFor("hp-scroll-area", baseRules)).toMatchObject({
      display: "grid",
      "grid-template": "1fr / minmax(0, 1fr)",
    });
    expect(
      Object.keys(valuesFor("hp-scroll-area-viewport", baseRules)).filter((property) =>
        /^(min-|max-)?(width|height|inline-size|block-size)$/.test(property),
      ),
    ).toEqual([]);
  });

  // The `1fr` row goes to the first child in the flow. A header would take it instead of the
  // viewport, so a root with children of the consumer keeps its block layout.
  it("uses the grid only when the root has no rendered children of the consumer", () => {
    const [grid, ...others] = baseRules.filter(
      ({ selectors, declarations }) =>
        selectors.some((selector) => subjectOf(selector) === "hp-scroll-area") &&
        declarations.some(({ property, value }) => property === "display" && value === "grid"),
    );
    expect(others).toEqual([]);

    const allowed = grid.selectors[0]
      .replace(/\s/g, "")
      .match(/^hp-scroll-area:where\(:not\(:has\(>:not\(([^()]*)\)\)\)\)$/)?.[1];

    expect(allowed?.split(",")).toEqual([
      "hp-scroll-area-viewport",
      "hp-scroll-area-scrollbar",
      "hp-scroll-area-corner",
      "style",
      "script",
      "template",
    ]);
  });

  // The thumb has no color here, so the native scrollbar is the only one that can be seen.
  it("leaves the native scrollbar visible, and the styles package hides it", () => {
    const hidesNative = (rules: Rule[]) =>
      rules.some(
        ({ selectors, declarations }) =>
          selectors.some((selector) => subjectOf(selector) === "hp-scroll-area-viewport") &&
          declarations.some(
            ({ property, value }) => property === "scrollbar-width" && value === "none",
          ),
      );

    expect(hidesNative(baseRules)).toBe(false);
    expect(hidesNative(stylesRules)).toBe(true);
    expect(baseCss).not.toContain("hp-scroll-area-viewport::-webkit-scrollbar");
    expect(scrollAreaCss).toContain("hp-scroll-area-viewport::-webkit-scrollbar");
  });

  // This file is unlayered: a `position` here would win over the utilities of Tailwind v4, such as
  // `absolute` on the root, and would take the scrollbars out of a layout that reserves their space.
  it("leaves the position of the root and of the scrollbars to the consumer", () => {
    expect(PARTS.filter((tag) => "position" in valuesFor(tag, baseRules))).toEqual([]);
  });

  it("can be overridden with one class", () => {
    const selectors = baseRules
      .flatMap((rule) => rule.selectors)
      .filter((selector) => PARTS.includes(subjectOf(selector) ?? ""));

    expect(selectors.length).toBeGreaterThan(PARTS.length);
    expect(
      selectors.filter((selector) => /[.#[:\s]/.test(selector.replace(/:where\(.*\)$/, ""))),
    ).toEqual([]);
  });

  // The two packages are versioned apart. Without its own `overflow`, a new styles package next to
  // an older base.css would leave an area that does not scroll and has no native scrollbar.
  const SHARED: Record<string, string[]> = {
    "hp-scroll-area-viewport": ["vertical overflow: auto", "horizontal overflow: auto"],
  };

  it.each(PARTS)("shares only the known declarations of %s with the styles package", (tag) => {
    const shared = (["vertical", "horizontal"] as const).flatMap((orientation) => {
      const base = valuesFor(tag, baseRules, orientation);
      return declarationsFor(tag, orientation)
        .filter(({ property, value }) => base[property] === value)
        .map(({ property, value }) => `${orientation} ${property}: ${value}`);
    });

    expect(shared).toEqual(SHARED[tag] ?? []);
  });
});
