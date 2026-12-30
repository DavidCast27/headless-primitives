/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import baseCss from "./base.css?raw";

// happy-dom does not paint, so these tests read the source of base.css.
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

describe("base.css highlighted item", () => {
  // Most of these lists keep focus on their trigger, input or content, and name the highlighted
  // item with aria-activedescendant. hp-dropdown-menu focuses the item. `:focus-visible` does not
  // match an item without focus, nor one focused after a click, so the rule for
  // `data-highlighted` is the only cue of the item that Enter acts on.
  it.each([
    "hp-select-item",
    "hp-combobox-option",
    "hp-dropdown-menu-item",
    "hp-context-menu-item", // has focus, but may not match `:focus-visible` after a right click
  ])("draws the focus ring on the highlighted %s", (item) => {
    const declarations = rules
      .filter(({ selector }) => selector === `${item}[data-highlighted]`)
      .flatMap(({ declarations }) => declarations);

    expect(declarations).toContain(
      "outline: var(--hp-focus-outline-width) solid var(--hp-focus-outline-color)",
    );
  });
});
