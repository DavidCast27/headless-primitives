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

/** Reads `--hp-*` custom properties; a later definition replaces an earlier one. */
function readTokens(css: string): Map<string, string> {
  const tokens = new Map<string, string>();
  for (const [, name, value] of withoutComments(css).matchAll(/(--hp-[\w-]+)\s*:\s*([^;}]+)/g)) {
    tokens.set(name, value.trim());
  }
  return tokens;
}

/** Reads the declarations of the given properties from every rule, nested ones included. */
function readDeclarations(css: string, properties: string[]): Declaration[] {
  const pattern = new RegExp(`(?<![\\w-])(${properties.join("|")})\\s*:\\s*([^;}]+)`, "g");
  return Array.from(withoutComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)).flatMap(
    ([, selector, body]) =>
      Array.from(body.matchAll(pattern), ([, property, value]) => ({
        selector: selector.trim().replace(/\s+/g, " "),
        property,
        value: value.trim().replace(/\s+/g, " "),
      })),
  );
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
