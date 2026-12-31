/// <reference types="vite/client" />
import { describe, it, expect } from "vitest";
import baseCss from "./base.css?raw";
import themeCss from "../../styles/src/theme.css?raw";

// happy-dom does not validate declarations, so these tests read the source of base.css.

interface Declaration {
  selector: string;
  property: string;
  value: string;
}

const EASING_KEYWORDS = new Set([
  "ease",
  "ease-in",
  "ease-out",
  "ease-in-out",
  "linear",
  "step-start",
  "step-end",
]);
const EASING_FUNCTION = /^(?:cubic-bezier|steps|linear)\(/;

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Reads the custom properties; a later definition replaces an earlier one. */
function readTokens(css: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const [, name, value] of withoutComments(css).matchAll(
    /(?<![\w-])(--[\w-]+)\s*:\s*([^;}]+)/g,
  )) {
    tokens.set(name, value.trim());
  }
  return tokens;
}

/**
 * Reads the declarations of the given properties from every rule, including a nested rule and a
 * rule that contains one. The selector is the one of the innermost block.
 */
function readDeclarations(css: string, properties: string[]): Declaration[] {
  const pattern = new RegExp(`^(${properties.join("|")})\\s*:\\s*(.+)$`, "s");
  const declarations: Declaration[] = [];
  const selectors: string[] = [];
  let text = "";
  for (const char of withoutComments(css)) {
    if (char !== "{" && char !== "}" && char !== ";") {
      text += char;
      continue;
    }
    if (char === "{") {
      selectors.push(text.trim().replace(/\s+/g, " "));
    } else {
      const [, property, value] = text.trim().match(pattern) ?? [];
      if (property) {
        declarations.push({
          selector: selectors[selectors.length - 1] ?? "",
          property,
          value: value.replace(/\s+/g, " "),
        });
      }
      if (char === "}") selectors.pop();
    }
    text = "";
  }
  return declarations;
}

/** Splits on a separator that is outside parentheses. */
function splitTopLevel(value: string, separator: string): string[] {
  const parts = [""];
  let depth = 0;
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (depth === 0 && char === separator) parts.push("");
    else parts[parts.length - 1] += char;
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** Replaces each `var()` with its token or its fallback. One that has neither is dropped. */
function resolveVars(value: string, tokens: Map<string, string>): string {
  const start = value.indexOf("var(");
  if (start === -1) return value;
  let end = start + 3;
  for (let depth = 0; end < value.length; end++) {
    if (value[end] === "(") depth++;
    if (value[end] === ")" && --depth === 0) break;
  }
  const [name, ...fallback] = splitTopLevel(value.slice(start + 4, end), ",");
  const resolved = tokens.get(name) ?? fallback.join(", ");
  return resolveVars(value.slice(0, start) + resolved + value.slice(end + 1), tokens);
}

const countEasings = (item: string) =>
  splitTopLevel(item, " ").filter((part) => EASING_KEYWORDS.has(part) || EASING_FUNCTION.test(part))
    .length;

/** Returns the content of the `@media (prefers-reduced-motion: reduce)` block. */
function readReducedMotionBlock(css: string): string {
  const source = withoutComments(css);
  const start = source.indexOf("{", source.indexOf("@media (prefers-reduced-motion: reduce)"));
  let end = start;
  for (let depth = 0; end < source.length; end++) {
    if (source[end] === "{") depth++;
    if (source[end] === "}" && --depth === 0) break;
  }
  return source.slice(start + 1, end);
}

// How many easing functions one item of each property takes.
const MAX_EASINGS: Record<string, number> = {
  transition: 1,
  animation: 1,
  "transition-duration": 0,
  "transition-delay": 0,
  "animation-duration": 0,
  "animation-delay": 0,
};

/** Lists the items that have more easing functions than their property takes, with var() resolved. */
function findExtraEasings(css: string, tokens: Map<string, string>): string[] {
  return readDeclarations(css, Object.keys(MAX_EASINGS)).flatMap(({ selector, property, value }) =>
    splitTopLevel(resolveVars(value, tokens), ",")
      .filter((item) => countEasings(item) > MAX_EASINGS[property])
      .map((item) => `${selector} { ${property}: ${item} }`),
  );
}

// Every stylesheet of the styles package, by file name.
const styleSheets = Object.entries(
  import.meta.glob<string>("../../styles/src/*.css", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
).map(([path, css]) => ({ file: path.slice(path.lastIndexOf("/") + 1), css }));

describe("styles package motion declarations", () => {
  // The styles package is loaded with theme.css, which defines `--hp-transition*` as
  // "duration easing". A rule that puts an easing after one of those tokens has two of them once
  // var() is resolved: the browser drops the whole declaration, and where the rule overrides one
  // of base.css, the animation of base.css goes with it.
  it("has no extra easing in a transition or animation declaration", () => {
    const tokens = readTokens(baseCss + styleSheets.map(({ css }) => css).join("\n"));
    const shorthands = styleSheets.flatMap(({ css }) =>
      readDeclarations(css, ["transition", "animation"]),
    );
    expect(shorthands.length).toBeGreaterThan(0);

    const invalid = styleSheets.flatMap(({ file, css }) =>
      findExtraEasings(css, tokens).map((item) => `${file}: ${item}`),
    );

    expect(invalid).toEqual([]);
  });

  // No stylesheet has these today. They read synthetic CSS so that the test above keeps seeing a
  // declaration written in one of these ways.
  it.each([
    [
      "a rule that contains a nested rule",
      "a { transition: color var(--hp-transition) ease; b { color: red } }",
      "a { transition: color 150ms ease ease }",
    ],
    [
      "a token without the hp prefix",
      ":root { --_spin: 1s linear } a { animation: spin var(--_spin) ease-out }",
      "a { animation: spin 1s linear ease-out }",
    ],
    [
      "a duration longhand",
      "a { transition-duration: var(--hp-transition) }",
      "a { transition-duration: 150ms ease }",
    ],
  ])("finds the extra easing in %s", (_label, css, expected) => {
    expect(findExtraEasings(css, readTokens(themeCss + css))).toEqual([expected]);
  });
});

describe("base.css motion declarations", () => {
  const declarations = readDeclarations(baseCss, ["transition", "animation"]);

  // A transition or animation item takes one easing function. With a second one the whole
  // declaration is invalid once var() is resolved, and the browser applies no transition at all.
  // theme.css defines `--hp-transition*` as "duration easing", so a rule that adds an easing
  // after that token is valid only while theme.css is not loaded.
  it.each([
    ["on its own", readTokens(baseCss)],
    ["with the tokens of theme.css", readTokens(baseCss + themeCss)],
  ])("has at most one easing in each transition or animation item %s", (_label, tokens) => {
    expect(declarations.length).toBeGreaterThan(0);

    const invalid = declarations.flatMap(({ selector, property, value }) =>
      splitTopLevel(resolveVars(value, tokens), ",")
        .filter((item) => countEasings(item) > 1)
        .map((item) => `${selector} { ${property}: ${item} }`),
    );

    expect(invalid).toEqual([]);
  });

  const floatingPanels = [
    "hp-select-content",
    "hp-combobox-content",
    "hp-dropdown-menu-content",
    "hp-context-menu-content",
  ];

  // The browser does not focus an element inside a `visibility: hidden` ancestor, and a
  // `visibility` transition from hidden to visible still computes as hidden when it starts. The
  // open state has to switch it at once, or an item cannot take focus from an `hp-open` handler.
  it.each(floatingPanels)("makes %s visible at once when it opens", (panel) => {
    const values = readDeclarations(baseCss, ["transition"])
      .filter(({ selector }) => selector === `${panel}[data-state="open"]`)
      .map(({ value }) => splitTopLevel(value, ","));

    expect(values).toEqual([[expect.stringMatching(/^opacity /), "visibility 0s"]]);
  });

  const closedPanels = [
    ...floatingPanels.map((panel) => `${panel}:not([data-state="open"])`),
    'hp-popover-content[data-state="closed"]',
  ];
  const closedPanelTags = [...floatingPanels, "hp-popover-content"];
  const declaredFor = (css: string, property: string, selector: string) =>
    readDeclarations(css, [property])
      .filter((declaration) => declaration.selector.split(", ").includes(selector))
      .map(({ value }) => value);

  // `visibility: hidden` keeps the box of a closed panel, and that box makes the page or a scroll
  // container scroll. happy-dom has no layout, so the scroll itself is checked in a browser.
  it.each(closedPanels)("takes %s out of the layout", (selector) => {
    expect(declaredFor(baseCss, "display", selector)).toEqual(["none"]);
  });

  // `display: none` at once would end the fade and the exit animation before they are seen.
  it.each(closedPanels)("keeps %s displayed until it has faded out", (selector) => {
    const [transition, ...others] = declaredFor(baseCss, "transition", selector);

    expect(others).toEqual([]);
    expect(splitTopLevel(transition ?? "", ",")).toEqual([
      expect.stringMatching(/^opacity /),
      expect.stringMatching(/^visibility /),
      expect.stringMatching(/^display .+ allow-discrete$/),
    ]);
  });

  // A transition does not start on an element that was `display: none`, unless it has a
  // starting style.
  it.each(closedPanelTags)("fades %s in from a starting style", (panel) => {
    const startingStyles = withoutComments(baseCss)
      .split("@starting-style")
      .slice(1)
      .map((rest) => rest.slice(0, rest.indexOf("}") + 1))
      .join("\n");

    expect(declaredFor(startingStyles, "opacity", `${panel}[data-state="open"]`)).toEqual([
      "0 !important",
    ]);
  });

  // The tooltip and the hover card cannot use `display`: its transition moves the tooltip, and the
  // hover card is measured before it opens. An animation scales their closed box to 0 instead, and
  // a box with no area adds no scroll. The last item of the list has to be the collapse.
  it.each([
    [
      '[data-hp-tooltip-content][data-state="closed"]',
      "hp-collapse 1ms var(--hp-duration-fast) forwards",
    ],
    [
      '[data-hp-tooltip-content][data-state="closed"][data-hp-unopened]',
      "hp-collapse 1ms forwards",
    ],
    ['hp-hover-card-content[data-state="closed"]', "hp-collapse 1ms forwards"],
    [
      'hp-hover-card-content[data-state="closed"][data-side]',
      "hp-collapse 1ms var(--hp-duration, 150ms) forwards",
    ],
  ])("collapses %s once its exit has ended", (selector, collapse) => {
    const [animation, ...others] = declaredFor(baseCss, "animation", selector);

    expect(others).toEqual([]);
    expect(splitTopLevel(animation ?? "", ",").at(-1)).toBe(collapse);
  });

  // With a `scale` in the closed state, a consumer `transition: all` makes the panel grow from 0
  // when it opens. With reduced motion there is no animation to collapse it and no transition.
  it.each([
    '[data-hp-tooltip-content][data-state="closed"]',
    'hp-hover-card-content[data-state="closed"]',
  ])("sets a scale on %s only when the user prefers reduced motion", (selector) => {
    expect(declaredFor(readReducedMotionBlock(baseCss), "scale", selector)).toEqual(["0"]);
    expect(declaredFor(baseCss, "scale", selector)).toHaveLength(1);
  });

  // Overlay parts that are closed with a delayed `visibility`, or with `display` in the transition.
  // Before it is set up a part has no data-state: its definition has not loaded, or its root has
  // not reached it. If it were rendered then, the closed state it gets would be a change from
  // visible to closed: the closing transition would run, and the content would stay visible and
  // able to take focus until it ends. An element that is not rendered starts no transition.
  // happy-dom has no transitions, so the upgrade itself is checked in a browser.
  const partsClosedAtSetup = [
    "hp-dialog-content",
    "hp-dialog-backdrop",
    "hp-alert-dialog-content",
    "hp-alert-dialog-backdrop",
    "hp-drawer-content",
    "hp-drawer-backdrop",
    "hp-popover-content",
    "hp-tooltip-content",
  ];

  it.each(partsClosedAtSetup)("does not render %s until it has a state", (part) => {
    expect(declaredFor(baseCss, "display", `${part}:not([data-state])`)).toEqual(["none"]);
  });

  // The fade-out of a component that was open stays: the delay keeps the closed content visible
  // until its opacity reaches 0.
  it.each([
    ["[data-hp-overlay-content]", "visibility 0s linear var(--hp-duration, 150ms)"],
    ["[data-hp-backdrop]", "visibility 0s linear var(--hp-duration, 150ms)"],
    ["[data-hp-drawer-content]", "visibility 0s linear var(--hp-duration, 150ms)"],
    ["[data-hp-tooltip-content]", "visibility 0s linear var(--hp-duration-fast, 100ms)"],
  ])("keeps %s visible while it fades out", (selector, delayedVisibility) => {
    const [transition] = declaredFor(baseCss, "transition", selector);

    expect(splitTopLevel(transition ?? "", ",")).toContain(delayedVisibility);
  });

  it.each(floatingPanels)(
    "turns off the transition of %s when the user prefers reduced motion",
    (panel) => {
      const values = readDeclarations(readReducedMotionBlock(baseCss), ["transition"])
        .filter(({ selector }) => selector.split(", ").includes(panel))
        .map(({ value }) => value);

      expect(values).toEqual(["none !important"]);
    },
  );
});

// With `both` or `forwards`, a finished animation keeps applying its last frame. A `transform` in it
// makes the open panel the containing block of a modal inside it, so the backdrop of that modal is
// as big as the panel and not as the window. An `opacity` makes the panel a stacking context, so an
// element of the page with a `z-index` is painted over that backdrop.
// happy-dom runs no animations, so the backdrop itself is checked in a browser.
describe("opening animations", () => {
  const sheets = [{ file: "base.css", css: baseCss }, ...styleSheets];

  // These keep their last frame:
  const KEEP_LAST_FRAME = new Set([
    // It has nothing inside.
    "hp-backdrop-in",
    // The last frame is the `transform` that centres the content, which it has without animation.
    "hp-dialog-in",
    "hp-tooltip-in",
  ]);

  const openings = sheets.flatMap(({ file, css }) =>
    readDeclarations(css, ["animation"]).flatMap(({ selector, value }) =>
      splitTopLevel(value, ",")
        .map((item) => ({ file, selector, item, parts: splitTopLevel(item, " ") }))
        .filter(({ parts }) => /^hp-.+-in(-|$)/.test(parts[0]) && !KEEP_LAST_FRAME.has(parts[0])),
    ),
  );

  it("leave nothing applied to the open panel", () => {
    expect(openings.map(({ parts }) => parts[0])).toEqual(
      expect.arrayContaining(["hp-overlay-in", "hp-overlay-in-up", "hp-toast-in", "hp-panel-in"]),
    );

    const filled = openings
      .filter(({ parts }) => parts.includes("both") || parts.includes("forwards"))
      .map(({ file, selector, item }) => `${file}: ${selector} { animation: ${item} }`);

    expect(filled).toEqual([]);
  });

  /** The properties that one frame of `name` sets, in every sheet that defines it. */
  const readFrame = (name: string, frame: "from" | "to") =>
    sheets.flatMap(({ css }) => {
      const source = withoutComments(css);
      const start = source.indexOf(`@keyframes ${name} {`);
      if (start === -1) return [];
      const next = source.indexOf("@keyframes", start + 1);
      const block = source.slice(start, next === -1 ? undefined : next);
      const end = block.search(/\}\s*\}/);
      return readDeclarations(`${block.slice(0, end)}}}`, ["opacity", "transform"])
        .filter(({ selector }) => selector === frame)
        .map(({ property }) => property);
    });

  // The panel shows its own style once the animation ends. A last frame with other values would make
  // a panel that has an `opacity` or a `transform` of the consumer jump to them at that moment.
  it.each([...new Set(openings.map(({ parts }) => parts[0]))])(
    "%s ends in the style of the panel",
    (name) => {
      expect(readFrame(name, "from")).toContain("opacity");
      expect(readFrame(name, "to")).toEqual([]);
    },
  );

  // The `transform` that the animation left on the toast also placed its absolute children, such as
  // a close button of the consumer.
  it("leaves the toast as the containing block of its absolute children", () => {
    const positions = readDeclarations(baseCss, ["position"])
      .filter(({ selector }) => selector === "hp-toast")
      .map(({ value }) => value);

    expect(positions).toEqual(["relative"]);
  });

  it.each(["hp-overlay-out", "hp-overlay-out-up", "hp-hover-card-out", "hp-toast-out"])(
    "%s starts from the transform of the panel",
    (name) => {
      expect(readFrame(name, "to")).toContain("transform");
      expect(readFrame(name, "from")).not.toContain("transform");
    },
  );
});

// An element has no data-state before its definition loads, so the rules that hide closed
// content do not match it yet. happy-dom has every registered element defined, so the rule
// is read from the source.
describe("base.css content that is not defined yet", () => {
  it("hides hp-popover-content until it is defined", () => {
    const values = readDeclarations(baseCss, ["display"])
      .filter(({ selector }) => selector.split(", ").includes("hp-popover-content:not(:defined)"))
      .map(({ value }) => value);

    expect(values).toEqual(["none"]);
  });
});
