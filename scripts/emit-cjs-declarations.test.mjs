// Runs emit-cjs-declarations.mjs on declarations written to a temporary package.
// Run it with `node --test`. It needs no build.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const script = resolve(import.meta.dirname, "emit-cjs-declarations.mjs");
const MANIFEST = {
  name: "@headless-primitives/fixture",
  dependencies: { "@headless-primitives/utils": "workspace:*", lit: "^3.3.2" },
};
const AS_ES_MODULE = 'with { "resolution-mode": "import" }';

/** Runs the script on a package with this declaration, and returns the .d.cts that it wrote. */
function emit(declaration) {
  const dir = mkdtempSync(join(tmpdir(), "hp-cjs-declarations-"));
  try {
    mkdirSync(join(dir, "dist"));
    writeFileSync(join(dir, "package.json"), JSON.stringify(MANIFEST));
    if (declaration !== undefined) writeFileSync(join(dir, "dist/index.d.ts"), declaration);
    const { status, stderr } = spawnSync(process.execPath, [script], {
      cwd: dir,
      encoding: "utf8",
    });
    const output = status === 0 ? readFileSync(join(dir, "dist/index.d.cts"), "utf8") : null;
    return { status, stderr, output };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const CONVERTED = [
  ["a relative export", 'export * from "./button.js";', 'export * from "./button.cjs";'],
  [
    "a relative import from a parent directory",
    'import type { A } from "../shared/a.js";',
    'import type { A } from "../shared/a.cjs";',
  ],
  [
    "a relative import type",
    'export declare const a: import("./a.js").A;',
    'export declare const a: import("./a.cjs").A;',
  ],
  [
    "a relative module augmentation",
    'declare module "./a.js" {\n    interface A {\n        b: number;\n    }\n}',
    'declare module "./a.cjs" {\n    interface A {\n        b: number;\n    }\n}',
  ],
  [
    "a workspace package, which has CommonJS declarations of its own",
    'import { HeadlessElement } from "@headless-primitives/utils";\ndeclare module "@headless-primitives/utils" {\n}',
    'import { HeadlessElement } from "@headless-primitives/utils";\ndeclare module "@headless-primitives/utils" {\n}',
  ],
  [
    "a value import of an outside package",
    'import { LitElement } from "lit";',
    `import type { LitElement } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "a type-only import of an outside package",
    'import type { TemplateResult as Result } from "lit/html.js";',
    `import type { TemplateResult as Result } from "lit/html.js" ${AS_ES_MODULE};`,
  ],
  [
    "an import that mixes values and inline types",
    'import { LitElement, type PropertyValues } from "lit";',
    `import type { LitElement, PropertyValues } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "an import with only inline types",
    'import { type PropertyValues } from "lit";',
    `import type { PropertyValues } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "a default import with a list, which a type-only import cannot hold together",
    'import lit, { nothing, type PropertyValues as Changed } from "lit";',
    `import type lit from "lit" ${AS_ES_MODULE};\nimport type { nothing, PropertyValues as Changed } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "a namespace import",
    'import * as decorators from "lit/decorators.js";',
    `import type * as decorators from "lit/decorators.js" ${AS_ES_MODULE};`,
  ],
  [
    "an import type of an outside package",
    'export declare function render(): import("lit").TemplateResult<1>;',
    'export declare function render(): import("lit", { with: { "resolution-mode": "import" } }).TemplateResult<1>;',
  ],
  [
    "a type-only export of an outside package",
    'export type { PropertyValues } from "lit";',
    `export type { PropertyValues } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "an export with only inline types",
    'export { type PropertyValues, type TemplateResult as Result } from "lit";',
    `export type { PropertyValues, TemplateResult as Result } from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "a type-only export of everything",
    'export type * from "lit";\nexport type * as lit from "lit";',
    `export type * from "lit" ${AS_ES_MODULE};\nexport type * as lit from "lit" ${AS_ES_MODULE};`,
  ],
  [
    "text that only looks like a specifier",
    '/** Read it from "./a.js". */\nexport declare const path: "./a.js";',
    '/** Read it from "./a.js". */\nexport declare const path: "./a.js";',
  ],
];

// Each message has to say how to change the source, because the build stops here.
const REJECTED = [
  ["a value export of an outside package", 'export { html } from "lit";', /export only types/],
  [
    "an export that mixes values and inline types",
    'export { html, type TemplateResult } from "lit";',
    /export only types/,
  ],
  ["an export of everything", 'export * from "lit";', /export only types/],
  ["a side-effect import of an outside package", 'import "lit";', /write `import \{\} from "lit"`/],
  [
    "an augmentation of an outside package",
    'declare module "lit" {\n    interface LitElement {\n        extra: number;\n    }\n}',
    /declare those types in a module of this package/,
  ],
  ["a relative specifier without an extension", 'export * from "./a";', /a \.js extension/],
  [
    "an import that already has attributes",
    'import type { A } from "lit" with { "resolution-mode": "require" };',
    /Remove them in the source/,
  ],
];

for (const [name, declaration, expected] of CONVERTED) {
  test(`converts ${name}`, () => {
    const { stderr, output } = emit(`${declaration}\n`);
    assert.equal(output, `${expected}\n`, stderr);
  });
}

for (const [name, declaration, advice] of REJECTED) {
  test(`rejects ${name}`, () => {
    const { status, stderr } = emit(`${declaration}\n`);
    assert.equal(status, 1);
    // The statement is named by its first line.
    assert.ok(stderr.includes(`\`${declaration.split("\n")[0]}\``), stderr);
    assert.match(stderr, advice);
  });
}

test("fails when tsc emitted no declarations", () => {
  const { status, stderr } = emit();
  assert.equal(status, 1);
  assert.match(stderr, /tsc emitted no declarations/);
});
