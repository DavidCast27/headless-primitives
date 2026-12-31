import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { knownFailures } from "./known-failures.js";
import { PACKAGES } from "./lib/page.js";
import { layers, layerVariants, notLayers } from "./subjects/layers.js";

const packages = readdirSync(PACKAGES).filter((name) =>
  existsSync(join(PACKAGES, name, "package.json")),
);

test("every package is a layer of subjects/layers.ts, or says there why it is not", () => {
  const listed = [...layers.map((layer) => layer.package), ...Object.keys(notLayers)];
  expect(listed.sort()).toEqual(packages.sort());
});

test("known-failures.ts has one block for each subject", () => {
  const names = [...layers, ...layerVariants].map((layer) => layer.name);
  expect(Object.keys(knownFailures).sort()).toEqual(names.sort());
});
