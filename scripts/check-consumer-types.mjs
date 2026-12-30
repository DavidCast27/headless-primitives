// Checks a consumer of the packed packages: what `require` loads, that Node loads each package
// without a DOM, and the types that ES module and CommonJS code get. Run it after `pnpm build`.
// It needs no network: the tarballs are extracted and external dependencies are linked.
import { execFileSync, spawnSync } from "node:child_process";
import {
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

// index.ts resolves through the `import` condition and index.cts through `require`. Both run in
// strict mode, which rejects a package that resolves without declarations.
const CONSUMERS = [
  { moduleResolution: "bundler", module: "esnext", file: "index.ts" },
  { moduleResolution: "node16", module: "node16", file: "index.ts" },
  { moduleResolution: "nodenext", module: "nodenext", file: "index.ts" },
  { moduleResolution: "bundler", module: "preserve", file: "index.cts" },
  { moduleResolution: "node16", module: "node16", file: "index.cts" },
  { moduleResolution: "nodenext", module: "nodenext", file: "index.cts" },
];

// A server imports a package to render the page that uses it, and Node has no DOM. Each load
// runs in a Node process of its own, so that no package finds what another one left behind.
const NODE_LOADERS = [
  { how: "import", type: "module", load: "await import(name)" },
  { how: "require", type: "commonjs", load: "require(name)" },
];

const root = resolve(import.meta.dirname, "..");
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");

// Only packages with TypeScript sources have types to check.
const packages = globSync("packages/*/*/package.json", { cwd: root })
  .sort()
  .map((manifestPath) => ({
    dir: join(root, dirname(manifestPath)),
    manifest: JSON.parse(readFileSync(join(root, manifestPath), "utf8")),
  }))
  .filter(
    ({ dir, manifest }) => !manifest.private && globSync("src/**/*.ts", { cwd: dir }).length > 0,
  );

if (packages.length === 0) throw new Error("No public TypeScript packages found");

// Outside the repository, so that nothing resolves through the workspace.
const consumer = mkdtempSync(join(tmpdir(), "hp-consumer-"));
const modules = join(consumer, "node_modules");
let failed = false;

try {
  const tarballs = JSON.parse(
    execFileSync(
      "npm",
      ["pack", "--json", "--ignore-scripts", "--pack-destination", consumer].concat(
        packages.map(({ dir }) => dir),
      ),
      { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
    ),
  );

  for (const { name, filename } of Object.values(tarballs)) {
    const target = join(modules, name);
    mkdirSync(target, { recursive: true });
    // npm reports scoped names with a slash, while the file on disk uses a dash.
    const tarball = join(consumer, filename.replace(/^@/, "").replace("/", "-"));
    execFileSync("tar", ["-xzf", tarball, "-C", target, "--strip-components=1"]);
  }

  const internal = new Set(packages.map(({ manifest }) => manifest.name));
  const linked = new Set();
  for (const { dir, manifest } of packages) {
    for (const dependency of Object.keys({
      ...manifest.dependencies,
      ...manifest.peerDependencies,
    })) {
      if (internal.has(dependency) || linked.has(dependency)) continue;
      linked.add(dependency);
      const link = join(modules, dependency);
      mkdirSync(dirname(link), { recursive: true });
      symlinkSync(realpathSync(join(dir, "node_modules", dependency)), link, "junction");
    }
  }

  // Node resolves `require` by itself here, so this does not depend on how a manifest is read.
  const requireFromConsumer = createRequire(join(consumer, "index.cjs"));
  // The temporary folder can be a symbolic link, and Node answers with the real path.
  const installed = realpathSync(modules);
  for (const { manifest } of packages) {
    let resolved;
    try {
      resolved = requireFromConsumer.resolve(manifest.name);
    } catch (error) {
      resolved = error.code;
    }
    // Node takes the ES module where it sets `module-sync`, and the UMD bundle elsewhere.
    const { "module-sync": esModule, default: umdBundle } = manifest.exports?.["."]?.require ?? {};
    const targets = [esModule, umdBundle].filter(Boolean);
    if (targets.some((target) => resolved === join(installed, manifest.name, target))) continue;
    failed = true;
    process.stderr.write(
      `require("${manifest.name}") should resolve to ${targets.join(" or ")}, got ${resolved}\n`,
    );
  }

  for (const { manifest } of packages) {
    for (const { how, type, load } of NODE_LOADERS) {
      const script = `const name = process.argv[1];
        if (Object.keys(${load}).length === 0) throw new Error("it exports nothing");`;
      const result = spawnSync(
        process.execPath,
        [`--input-type=${type}`, "-e", script, manifest.name],
        { cwd: consumer, encoding: "utf8" },
      );
      if (result.status === 0) continue;
      failed = true;
      // Node prints the line of code that threw before the error itself.
      const error = result.stderr.split("\n").find((line) => /^\w*Error\b/.test(line));
      process.stderr.write(
        `${how}("${manifest.name}") fails in Node without a DOM: ${error ?? result.stderr}\n`,
      );
    }
  }

  // Fails when the package resolves but exports nothing.
  const hasExports = (index) =>
    `export const e${index}: keyof typeof p${index} extends never ? never : true = true;`;
  const source = packages.flatMap(({ manifest }, index) => [
    `import * as p${index} from "${manifest.name}";`,
    hasExports(index),
  ]);
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ type: "module" }));
  writeFileSync(join(consumer, "index.ts"), `${source.join("\n")}\n`);
  const commonJs = packages.flatMap(({ manifest }, index) => [
    `import p${index} = require("${manifest.name}");`,
    hasExports(index),
  ]);
  writeFileSync(join(consumer, "index.cts"), `${commonJs.join("\n")}\n`);

  for (const { file, ...options } of CONSUMERS) {
    const compilerOptions = {
      ...options,
      strict: true,
      target: "esnext",
      lib: ["esnext", "dom", "dom.iterable"],
      noEmit: true,
      skipLibCheck: false,
      types: [],
    };
    writeFileSync(
      join(consumer, "tsconfig.json"),
      JSON.stringify({ compilerOptions, files: [file] }),
    );
    const result = spawnSync(process.execPath, [tsc, "-p", "tsconfig.json"], {
      cwd: consumer,
      encoding: "utf8",
    });
    if (result.status === 0) continue;
    failed = true;
    process.stderr.write(
      `Consumer type check of ${file} failed with moduleResolution ${options.moduleResolution}:\n`,
    );
    process.stderr.write(`${result.stdout}${result.stderr}\n`);
  }
} finally {
  rmSync(consumer, { recursive: true, force: true });
}

if (failed) process.exit(1);
process.stdout.write(
  `Checked consumers of ${packages.length} packages: require resolves, import and require load in Node without a DOM, and types for ${CONSUMERS.map(
    ({ moduleResolution, file }) => `${moduleResolution} ${file}`,
  ).join(", ")}.\n`,
);
