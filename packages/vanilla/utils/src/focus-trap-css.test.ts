/// <reference types="vite/client" />
import { describe, it, expect } from "vitest";
import baseCss from "./base.css?raw";

// happy-dom does not match :focus-visible, so this test reads the source of base.css.
describe("base.css focus ring of a focus trap", () => {
  const RING = "[data-hp-component]:focus-visible";
  const NO_RING = '[data-hp-component]:where([data-hp-focus-trap][tabindex="-1"]):focus-visible';
  const bodyOf = (selector: string) => {
    const start = baseCss.indexOf(`\n${selector} {`);
    return start === -1 ? undefined : baseCss.slice(baseCss.indexOf("{", start) + 1).split("}")[0];
  };

  // `[data-hp-component]:focus-visible` draws a ring on every part of the library. The
  // container of a trap takes the focus from a click on its text, and the ring would
  // appear around the whole dialog at the next press of Shift, an arrow or a character.
  it("is not drawn on a container that Tab does not stop on", () => {
    expect(bodyOf(NO_RING)?.trim()).toBe("outline: none;");
  });

  // `:where()` adds no specificity, so the rule wins only because it comes later, and a
  // rule of the consumer that wins over the one that draws the ring wins over it too.
  it("is removed by a rule that comes after the one that draws it and is no more specific", () => {
    expect(bodyOf(RING)).toContain("outline:");
    expect(baseCss.indexOf(`\n${NO_RING} {`)).toBeGreaterThan(baseCss.indexOf(`\n${RING} {`));
  });
});
