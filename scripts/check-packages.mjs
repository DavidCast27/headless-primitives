// Verifies what each public package would actually publish. Run it after `pnpm build`.
import { execFileSync } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");
const TEST_FILE = /\.(test|spec)\.(d\.)?[cm]?[jt]sx?$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
// Both patterns are anchored to the line start so that mentions inside comments do not count.
const REGISTERS_ELEMENT = [
  /^\s*@customElement\(/m,
  /^(?![ \t]*(?:\/\/|\/\*|\*)).*\bcustomElements\.define\(/m,
];
// Published declarations before the nested shape, and CommonJS consumers already resolved them.
const FLAT_TYPES_PACKAGES = new Set(
  ["stepper", "tabs", "utils"].map((name) => `@headless-primitives/${name}`),
);
// Implements the decorator, so its `define` call registers nothing on import.
const ELEMENT_HELPER = "packages/vanilla/utils/src/custom-element.ts";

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
      const target = posix.join(posix.dirname(file), specifier).replace(/\.([cm]?)js$/, ".d.$1ts");
      if (files.includes(target)) return [];
      return [`${file} imports "${specifier}", but ${target} is not published`];
    });
}

/** The declaration file TypeScript would pick up for a published target. */
function declarationFor(target) {
  return posix.normalize(target).replace(/(\.d)?\.([cm]?)[jt]s$/, ".d.$2ts");
}

/** Declarations are ESM, so CommonJS consumers must not reach them. */
function checkTypeConditions(manifest, files) {
  const entry = manifest.exports?.["."];
  if (!entry) return ['exports["."] is required for a package with TypeScript sources'];

  const esmTypes = entry.import?.types ?? entry.types;
  if (!DECLARATION_FILE.test(esmTypes ?? "")) {
    return ['exports["."] should give ESM consumers a declaration file'];
  }
  // A flat entry hands the same declarations to everyone.
  if (typeof entry.import !== "object") {
    return FLAT_TYPES_PACKAGES.has(manifest.name) ? [] : ['types should be nested under "import"'];
  }
  const fallback = entry.require ?? entry.types;
  if (!fallback) return ["CommonJS consumers need a require or types condition"];
  if (!files.includes(declarationFor(fallback))) return [];
  return [`CommonJS consumers would get ESM declarations through ${fallback}`];
}

function checkPackage({ dir, manifest }) {
  const files = publishedFiles.get(manifest.name);
  if (!files) return ["npm pack returned no result for this package"];

  const errors = [];
  const targets = ["main", "module", "types"]
    .filter((field) => manifest[field])
    .map((field) => [field, manifest[field]]);

  for (const [field, target] of [...targets, ...exportTargets(manifest.exports)]) {
    if (files.includes(posix.normalize(target))) continue;
    const reason = existsSync(join(root, dir, target)) ? 'excluded by "files"' : "does not exist";
    errors.push(`${field} points to ${target}, which is not published (${reason})`);
  }

  if (sourceFiles(dir, "src/**/*.ts").length > 0) {
    if (!manifest.types) errors.push('"types" is required for a package with TypeScript sources');
    errors.push(...checkTypeConditions(manifest, files));
  }

  for (const file of files.filter((path) => DECLARATION_FILE.test(path))) {
    errors.push(...checkDeclaration(dir, file, files));
  }

  for (const file of files.filter((path) => TEST_FILE.test(path))) {
    errors.push(`test file ${file} would be published`);
  }

  const expected = JSON.stringify(expectedSideEffects(dir, manifest));
  const actual = JSON.stringify(manifest.sideEffects);
  if (actual !== expected) errors.push(`sideEffects should be ${expected}, found ${actual}`);

  if (manifest.publishConfig?.access !== "public") {
    errors.push('publishConfig.access should be "public"');
  }
  return errors;
}

let errorCount = 0;
for (const pkg of packages) {
  for (const error of checkPackage(pkg)) {
    errorCount += 1;
    const prefix = process.env.GITHUB_ACTIONS ? `::error file=${pkg.manifestPath}::` : "";
    process.stderr.write(`${prefix}${pkg.manifest.name}: ${error}\n`);
  }
}

if (errorCount > 0) {
  process.stderr.write(`\nFound ${errorCount} packaging problems. Did you run \`pnpm build\`?\n`);
  process.exit(1);
}
process.stdout.write(`Checked ${packages.length} packages: no packaging problems.\n`);
