import { describe, it, expect } from "vitest";

// Separate file: each definition order needs a fresh custom element registry.
describe("hp-toggle in hp-toolbar, toolbar-first definition order", () => {
  it("should leave a single tab stop on the first enabled item of existing markup", async () => {
    document.body.innerHTML =
      "<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle><hp-toggle>C</hp-toggle></hp-toolbar>";

    await import("../../toolbar/src/index.js");
    await import("./index.js");
    await new Promise((resolve) => setTimeout(resolve, 20));

    const tabindexes = () =>
      Array.from(document.querySelectorAll("hp-toggle, button"), (el) =>
        el.getAttribute("tabindex"),
      );
    expect(tabindexes()).toEqual(["0", "-1", "-1"]);

    // happy-dom applies attributes after upgrading, so disabled items are inserted afterwards
    document.body.innerHTML =
      "<hp-toolbar><hp-toggle disabled>A</hp-toggle><hp-toggle>B</hp-toggle><hp-toggle>C</hp-toggle></hp-toolbar>";
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(tabindexes()).toEqual([null, "0", "-1"]);

    // Enabling an item later must not add a second tab stop
    const first = document.querySelector("hp-toggle") as HTMLElement;
    first.removeAttribute("disabled");
    expect(tabindexes()).toEqual(["-1", "0", "-1"]);
  });
});
