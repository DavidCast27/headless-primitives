import { describe, it, expect } from "vitest";

// Separate file: each definition order needs a fresh custom element registry.
describe("hp-toggle in hp-toolbar, toolbar-first definition order", () => {
  it("should leave a single tab stop on the first item of existing markup", async () => {
    document.body.innerHTML =
      "<hp-toolbar><button>A</button><hp-toggle>B</hp-toggle><hp-toggle>C</hp-toggle></hp-toolbar>";

    await import("@headless-primitives/toolbar" as string);
    await import("./index");
    await new Promise((resolve) => setTimeout(resolve, 20));

    const items = Array.from(document.querySelectorAll("hp-toolbar > *"));
    expect(items.map((el) => el.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    expect(items[1].getAttribute("role")).toBe("button");
  });
});
