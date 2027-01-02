import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { failuresByBrowser } from "./known-failures-by-browser.js";
import { knownFailures } from "./known-failures.js";
import { PACKAGES } from "./lib/page.js";
import { allLayers, layers, notLayers } from "./subjects/layers.js";
import { lists, notLists } from "./subjects/lists.js";
import { notPanels, panels } from "./subjects/panels.js";

const packages = readdirSync(PACKAGES).filter((name) =>
  existsSync(join(PACKAGES, name, "package.json")),
);

test("every package is a layer of subjects/layers.ts, or says there why it is not", () => {
  const listed = [...layers.map((layer) => layer.package), ...Object.keys(notLayers)];
  expect(listed.sort()).toEqual(packages.sort());
});

test("every package has a panel in subjects/panels.ts, or says there why it has none", () => {
  const listed = [...panels.map(({ layer }) => layer.package), ...Object.keys(notPanels)];
  expect([...new Set(listed)].sort()).toEqual(packages.sort());
});

test("every package has a list in subjects/lists.ts, or says there why it has none", () => {
  const listed = [...lists.map((list) => list.package), ...Object.keys(notLists)];
  expect([...new Set(listed)].sort()).toEqual(packages.sort());
});

test("known-failures.ts has one block for each subject", () => {
  const names = new Set([...allLayers, ...panels, ...lists].map(({ name }) => name));
  expect(Object.keys(knownFailures).sort()).toEqual([...names].sort());
});

test("every `null` of known-failures-by-browser.ts takes back a line of known-failures.ts", () => {
  // Without that line it does nothing. A line for the whole rule covers each of its ways.
  const unused = Object.entries(failuresByBrowser).flatMap(([browser, lists]) =>
    Object.entries(lists).flatMap(([name, failures]) =>
      Object.keys(failures)
        .filter((id) => failures[id] === null)
        .filter((id) => !knownFailures[name]?.[id] && !knownFailures[name]?.[id.split(" ")[0]!])
        .map((id) => `${browser}: ${name}: ${id}`),
    ),
  );
  expect(unused).toEqual([]);
});

test("every line of known-failures*.ts names a rule of some spec", () => {
  // Each spec checks the lines with its own letter. Nothing else would see "s4", or a letter
  // that no spec has.
  const letters = readdirSync(import.meta.dirname)
    .filter((file) => file.endsWith(".spec.ts"))
    .flatMap((file) => [
      ...readFileSync(join(import.meta.dirname, file), "utf8").matchAll(/ = ruleGroup\("(\w)"/g),
    ])
    .map(([, letter]) => letter);
  expect(letters).toContain("S");

  const line = new RegExp(`^[${letters.join("")}]\\d+( \\S.*)?$`);
  const lines = [knownFailures, ...Object.values(failuresByBrowser)]
    .flatMap((lists) => Object.values(lists))
    .flatMap((failures) => Object.keys(failures));
  expect(lines.filter((name) => !line.test(name))).toEqual([]);
});
