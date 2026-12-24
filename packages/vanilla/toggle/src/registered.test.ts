import { expect, it } from "vitest";

it("exports the class that already owns the tag", async () => {
  class Other extends HTMLElement {}
  customElements.define("hp-toggle", Other);
  const { HeadlessToggle } = await import("./index.js");
  expect(HeadlessToggle).toBe(Other);
});
