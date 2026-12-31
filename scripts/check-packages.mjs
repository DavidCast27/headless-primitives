// Verifies what each public package would actually publish. Run it after `pnpm build`.
import { execFileSync } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import ts from "typescript";
import { EXTERNAL } from "./vite-library.mjs";

const root = resolve(import.meta.dirname, "..");
// The root declares these for the whole repository. A package with its own version builds and tests
// with something else than the rest, and nothing fails.
const ROOT_TOOLS = ["happy-dom", "typescript", "vite", "vitest"];
const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
const TEST_FILE = /\.(test|spec)\.(d\.)?[cm]?[jt]sx?$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const CODE_FILE = /\.[cm]?js$/;
// What an AMD loader passes to a UMD bundle: these are not packages.
const AMD_ARGUMENTS = new Set(["exports", "module", "require"]);
// Both patterns are anchored to the line start so that mentions inside comments do not count.
const REGISTERS_ELEMENT = [
  /^\s*@customElement\(/m,
  /^(?![ \t]*(?:\/\/|\/\*|\*)).*\bcustomElements\.define\(/m,
];
// The packages are ES modules ("type": "module"), so the extension of a file tells its format.
// TypeScript reads declarations the same way: a `require` that got index.d.ts would fail to
// compile under node16, and one that got no declarations at all would be `any`.
const ENTRY_CONDITIONS = [
  { condition: "import", code: /\.m?js$/, types: /\.d\.m?ts$/, format: "an ES module" },
  { condition: "require", code: /\.cjs$/, types: /\.d\.cts$/, format: "a CommonJS" },
];
// The name that the wrapper of a UMD bundle assigns: `f(c.HeadlessPrimitivesDialog={})`.
const UMD_GLOBAL = /\.(HeadlessPrimitives\w*)\s*=\s*\{\}/;
// Implements the decorator, so its `define` call registers nothing on import.
const ELEMENT_HELPER = "packages/vanilla/utils/src/custom-element.ts";

// The docs app registers the primitives from a module that only the browser loads.
const DOCS_THEME = "apps/docs/.vitepress/theme/index.ts";
const DOCS_REGISTRATION = "apps/docs/.vitepress/theme/register-primitives.ts";
// Anchored like above, so that a commented out line does not count.
const LOADS_REGISTRATION = /^[^/\n]*\bimport\(["']\.\/register-primitives(\.[jt]s)?["']\)/m;

const packages = globSync("packages/*/*/package.json", { cwd: root })
  .sort()
  .map((manifestPath) => ({
    manifestPath,
    dir: dirname(manifestPath),
    manifest: JSON.parse(readFileSync(join(root, manifestPath), "utf8")),
  }))
  .filter(({ manifest }) => !manifest.private);

if (packages.length === 0) throw new Error("No public packages found");

const packResults = JSON.parse(
  execFileSync(
    "npm",
    ["pack", "--dry-run", "--json", "--ignore-scripts", ...packages.map(({ dir }) => `./${dir}`)],
    { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  ),
);
const publishedFiles = new Map(
  Object.values(packResults).map(({ name, files }) => [name, files.map(({ path }) => path)]),
);

/** Lists every [field, path] pair in an `exports` value, whatever its nesting. */
function exportTargets(value, field = "exports") {
  if (typeof value === "string") return [[field, value]];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) =>
    exportTargets(child, `${field}[${JSON.stringify(key)}]`),
  );
}

/** The build turns a static field into a static block, and Safari before 16.4 rejects the file. */
function hasStaticBlock(dir, file) {
  const source = readFileSync(join(root, dir, file), "utf8");
  const visit = (node) => ts.isClassStaticBlockDeclaration(node) || ts.forEachChild(node, visit);
  return Boolean(visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest)));
}

function sourceFiles(dir, pattern) {
  return globSync(pattern, { cwd: join(root, dir) })
    .map((file) => posix.join(dir, file))
    .filter((file) => !TEST_FILE.test(file));
}

function registersElement(dir) {
  return sourceFiles(dir, "src/**/*.ts")
    .filter((file) => file !== ELEMENT_HELPER)
    .some((file) => {
      const source = readFileSync(join(root, file), "utf8");
      return REGISTERS_ELEMENT.some((pattern) => pattern.test(source));
    });
}

/** Element registration and CSS are side effects that bundlers must keep. */
function expectedSideEffects(dir, manifest) {
  if (registersElement(dir)) return true;
  // Read from the manifest and sources: the pack result lacks CSS that "files" wrongly omits.
  const hasCss =
    exportTargets(manifest.exports).some(([, target]) => target.endsWith(".css")) ||
    sourceFiles(dir, "src/**/*.css").length > 0;
  return hasCss ? ["**/*.css"] : false;
}

/** Relative specifiers need an extension to resolve under `node16` and `nodenext`. */
function checkDeclaration(dir, file, files) {
  const source = readFileSync(join(root, dir, file), "utf8");
  return ts
    .preProcessFile(source)
    .importedFiles.map(({ fileName }) => fileName)
    .filter((specifier) => /^\.\.?(\/|$)/.test(specifier))
    .flatMap((specifier) => {
      if (!/\.([cm]?js|json|css)$/.test(specifier)) {
        return [`${file} imports "${specifier}" without a file extension`];
      }
      // TypeScript rejects a CommonJS declaration that loads an ES module one.
      if (file.endsWith(".d.cts") && /\.m?js$/.test(specifier)) {
        return [`${file} is CommonJS, but imports the ES module "${specifier}"`];
      }
      const target = posix.join(posix.dirname(file), specifier).replace(/\.([cm]?)js$/, ".d.$1ts");
      if (files.includes(target)) return [];
      return [`${file} imports "${specifier}", but ${target} is not published`];
    });
}

/** The package that a specifier loads, or null for a relative path or a part of the runtime. */
function importedPackage(specifier) {
  if (/^(\.|\/|node:)/.test(specifier) || AMD_ARGUMENTS.has(specifier)) return null;
  return specifier.split("/", specifier.startsWith("@") ? 2 : 1).join("/");
}

/**
 * Whether an import or export statement loads nothing when the code runs. A name that is used
 * only as a type must be imported with `type`: TypeScript drops the import either way, and
 * without the keyword this script cannot tell.
 */
function isTypeOnly(statement) {
  const isExport = ts.isExportDeclaration(statement);
  const clause = isExport ? statement : statement.importClause;
  // `import "package"` has no clause and runs the package.
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  const names = isExport ? statement.exportClause : clause.namedBindings;
  if (clause.name || !names || ts.isNamespaceImport(names) || ts.isNamespaceExport(names)) {
    return false;
  }
  return names.elements.every((element) => element.isTypeOnly);
}

/** The packages that the sources load and that the build must leave out of the ES module. */
function externalSourceImports(dir) {
  const names = new Set();
  for (const file of sourceFiles(dir, "src/**/*.ts")) {
    const source = readFileSync(join(root, file), "utf8");
    for (const statement of ts.createSourceFile(file, source, ts.ScriptTarget.Latest).statements) {
      if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
      const specifier = statement.moduleSpecifier?.text;
      if (!specifier || isTypeOnly(statement)) continue;
      if (!EXTERNAL.some((pattern) => pattern.test(specifier))) continue;
      names.add(importedPackage(specifier));
    }
  }
  return names;
}

/**
 * The ES module leaves `lit` and the other packages of the workspace as imports, and a consumer
 * installs only `dependencies` and `peerDependencies`. A `<script>` tag loads the UMD bundle
 * and resolves nothing, so that file must contain all of its code.
 */
function checkCodeImports(dir, manifest, files) {
  const installed = { ...manifest.dependencies, ...manifest.peerDependencies };
  const errors = [];
  const importedByEsModule = new Set();
  for (const file of files.filter((path) => CODE_FILE.test(path))) {
    const source = readFileSync(join(root, dir, file), "utf8");
    const imported = ts.preProcessFile(source, true, true).importedFiles;
    const names = new Set(imported.map(({ fileName }) => importedPackage(fileName)));
    names.delete(null);
    for (const name of names) {
      if (file.endsWith(".umd.cjs")) {
        errors.push(`${file} loads "${name}" instead of containing it`);
        continue;
      }
      importedByEsModule.add(name);
      if (!(name in installed)) {
        errors.push(`${file} imports "${name}", which is not in "dependencies"`);
      }
    }
  }
  // An app would get a second copy of the package, and Node the browser build of Lit.
  for (const name of externalSourceImports(dir)) {
    if (importedByEsModule.has(name)) continue;
    errors.push(
      `the ES module contains "${name}" instead of importing it, or the import is only used as a type: write \`import type\``,
    );
  }
  return errors;
}

function checkRootTools(manifest) {
  return DEPENDENCY_FIELDS.flatMap((field) =>
    ROOT_TOOLS.filter((tool) => tool in (manifest[field] ?? {})).map(
      (tool) => `"${tool}" is in "${field}": remove it, the package uses the version of the root`,
    ),
  );
}

/** TypeScript accepts a `types` that names JavaScript, and then the package has no types. */
function checkTypesTargets(targets) {
  return targets
    .filter(([field]) => field === "types" || field.endsWith('["types"]'))
    .filter(([, target]) => !DECLARATION_FILE.test(target))
    .map(([field, target]) => `${field} points to ${target}, which is not a declaration file`);
}

/** Both `import` and `require` must reach code and declarations of their own module format. */
function checkEntryPoint(manifest) {
  const entry = manifest.exports?.["."];
  if (entry === null || typeof entry !== "object") {
    return ['exports["."] is required for a package with TypeScript sources'];
  }

  const errors = [];
  if ("types" in entry) {
    errors.push('exports["."].types serves both formats: move it into "import" and "require"');
  }
  // Conditions match in order, so one such as "default" or "node" answers for those after it.
  const conditions = Object.keys(entry);
  const other = conditions.find(
    (name) => name !== "types" && ENTRY_CONDITIONS.every(({ condition }) => condition !== name),
  );
  for (const { condition, code, types, format } of ENTRY_CONDITIONS) {
    const field = `exports["."].${condition}`;
    const target = entry[condition];
    if (other && conditions.indexOf(other) < conditions.indexOf(condition)) {
      errors.push(`exports["."].${other} is listed before "${condition}" and hides it`);
    }
    if (target === null || typeof target !== "object") {
      errors.push(`${field} should be an object with "types" and "default"`);
      continue;
    }
    if (Object.keys(target)[0] !== "types") errors.push(`${field} should list "types" first`);
    if (!types.test(target.types ?? "")) {
      errors.push(`${field}.types should be ${format} declaration file, found ${target.types}`);
    }
    if (!code.test(target.default ?? "")) {
      errors.push(`${field}.default should be ${format} file, found ${target.default}`);
    }
  }

  // The UMD bundle holds the browser build of Lit, which needs a DOM to load. A runtime that
  // can `require` an ES module sets `module-sync`: it gets the file that `import` gets, and
  // with it the build of Lit for Node. Conditions match in order, so it goes before `default`.
  const requireKeys = Object.keys(entry.require ?? {});
  const moduleSync = entry.require?.["module-sync"];
  if (moduleSync === undefined || moduleSync !== entry.import?.default) {
    errors.push('exports["."].require["module-sync"] should be the file of exports["."].import');
  } else if (requireKeys.indexOf("module-sync") > requireKeys.indexOf("default")) {
    errors.push('exports["."].require should list "module-sync" before "default"');
  }
  return errors;
}

function checkPackage({ dir, manifest }) {
  const files = publishedFiles.get(manifest.name);
  if (!files) return ["npm pack returned no result for this package"];

  const errors = [];
  const targets = ["main", "module", "types"]
    .filter((field) => manifest[field])
    .map((field) => [field, manifest[field]]);

  const allTargets = [...targets, ...exportTargets(manifest.exports)];

  for (const [field, target] of allTargets) {
    if (files.includes(posix.normalize(target))) continue;
    const reason = existsSync(join(root, dir, target)) ? 'excluded by "files"' : "does not exist";
    errors.push(`${field} points to ${target}, which is not published (${reason})`);
  }

  if (sourceFiles(dir, "src/**/*.ts").length > 0) {
    if (!manifest.types) errors.push('"types" is required for a package with TypeScript sources');
    errors.push(...checkTypesTargets(allTargets), ...checkEntryPoint(manifest));
  }

  for (const file of files.filter((path) => DECLARATION_FILE.test(path))) {
    errors.push(...checkDeclaration(dir, file, files));
  }

  errors.push(...checkCodeImports(dir, manifest, files), ...checkRootTools(manifest));

  for (const file of files.filter((path) => TEST_FILE.test(path))) {
    errors.push(`test file ${file} would be published`);
  }

  const expected = JSON.stringify(expectedSideEffects(dir, manifest));
  const actual = JSON.stringify(manifest.sideEffects);
  if (actual !== expected) errors.push(`sideEffects should be ${expected}, found ${actual}`);

  if (manifest.publishConfig?.access !== "public") {
    errors.push('publishConfig.access should be "public"');
  }

  for (const file of files.filter((path) => /\.[cm]?js$/.test(path))) {
    if (!hasStaticBlock(dir, file)) continue;
    errors.push(
      `${file} has a class static block, which Safari before 16.4 cannot parse. ` +
        "In the source, write a static getter instead of a static field",
    );
  }
  return errors;
}

/** Nothing else fails when the docs stop registering a component: the page just does nothing. */
function checkDocsRegistration() {
  const read = (file) =>
    existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "";
  const imported = new Set(
    ts.preProcessFile(read(DOCS_REGISTRATION)).importedFiles.map(({ fileName }) => fileName),
  );
  const errors = packages
    .filter(({ dir }) => registersElement(dir))
    .filter(({ manifest }) => !imported.has(manifest.name))
    .map(({ manifest }) => [DOCS_REGISTRATION, `${manifest.name} is not imported`]);

  if (!LOADS_REGISTRATION.test(read(DOCS_THEME))) {
    errors.push([
      DOCS_THEME,
      'register-primitives is not loaded with import("./register-primitives")',
    ]);
  }
  return errors;
}

/** The global that a package must assign: `HeadlessPrimitivesAlertDialog` for `alert-dialog`. */
function expectedGlobal(packageName) {
  const words = packageName.replace(/^@[^/]+\//, "").split("-");
  return `HeadlessPrimitives${words.map((word) => word[0].toUpperCase() + word.slice(1)).join("")}`;
}

/**
 * On a page with two bundles of the same global, the second one replaces the first. A global made
 * from the name of the package is not repeated, unless two names differ only in a dash before a
 * digit (`foo-1` and `foo1`).
 */
function checkUmdGlobals() {
  const errors = [];
  for (const { dir, manifest, manifestPath } of packages) {
    const files = publishedFiles.get(manifest.name) ?? [];
    for (const file of files.filter((path) => path.endsWith(".umd.cjs"))) {
      const name = UMD_GLOBAL.exec(readFileSync(join(root, dir, file), "utf8"))?.[1];
      const expected = expectedGlobal(manifest.name);
      if (!name) {
        errors.push([
          manifestPath,
          `${manifest.name}: ${file} assigns no HeadlessPrimitives global`,
        ]);
      } else if (name !== expected) {
        errors.push([
          posix.join(dir, "vite.config.ts"),
          `${manifest.name}: its UMD global is ${name}, and must be ${expected}`,
        ]);
      }
    }
  }
  return errors;
}

/** `changeset publish` publishes every workspace that is not private, also an app or the tests. */
function checkPrivateWorkspaces() {
  return globSync("{apps,tests}/*/package.json", { cwd: root })
    .sort()
    .map((path) => ({ path, manifest: JSON.parse(readFileSync(join(root, path), "utf8")) }))
    .filter(({ manifest }) => manifest.private !== true)
    .map(({ path, manifest }) => [path, `${manifest.name} should have "private": true`]);
}

let errorCount = 0;
function report(file, message) {
  errorCount += 1;
  const prefix = process.env.GITHUB_ACTIONS ? `::error file=${file}::` : "";
  process.stderr.write(`${prefix}${message}\n`);
}

for (const pkg of packages) {
  for (const error of checkPackage(pkg)) report(pkg.manifestPath, `${pkg.manifest.name}: ${error}`);
}
for (const [file, error] of checkDocsRegistration()) report(file, `${file}: ${error}`);
for (const [file, error] of checkUmdGlobals()) report(file, error);
for (const [file, error] of checkPrivateWorkspaces()) report(file, error);

if (errorCount > 0) {
  process.stderr.write(`\nFound ${errorCount} packaging problems. Did you run \`pnpm build\`?\n`);
  process.exit(1);
}
process.stdout.write(`Checked ${packages.length} packages: no packaging problems.\n`);
