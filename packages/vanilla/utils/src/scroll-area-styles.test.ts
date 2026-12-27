/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import scrollAreaCss from "../../styles/src/scroll-area.css?raw";

// happy-dom has no layout, so these tests read the source of scroll-area.css in the styles package.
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

const rules = Array.from(
  scrollAreaCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
  ([, selectors, body]) => ({
    selectors: selectors.split(",").map((selector) => selector.trim().replace(/\s+/g, " ")),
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

/** The element that a selector styles: the type selector of its last compound. */
const subjectOf = (selector: string) =>
  selector
    .split(/[\s>+~]+/)
    .at(-1)!
    .match(/^[a-z-]+/)?.[0];

/** The declarations that reach `tag` in a scrollbar of the given orientation. */
function declarationsFor(tag: string, orientation: Orientation): Declaration[] {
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
