// @vitest-environment node
import { expect, it } from "vitest";
import { Layer } from "./layer.js";

it("can be created without a DOM", () => {
  expect(typeof document).toBe("undefined");
  const layer = new Layer({ root: {} as HTMLElement, content: () => null, onClose() {} });
  expect(layer.isOpen).toBe(false);
  expect(layer.hasLayersInside).toBe(false);
  expect(() => layer.close()).not.toThrow();
});
