// Type checks a consumer of the packed packages. Run it after `pnpm build`.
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

// ESM consumers must get types, so these run in strict mode. CommonJS consumers only have to
// keep compiling: they get `any`, which strict mode would reject.
const CONSUMERS = [
  { moduleResolution: "bundler", module: "esnext", file: "index.ts", strict: true },
  { moduleResolution: "node16", module: "node16", file: "index.ts", strict: true },
  { moduleResolution: "nodenext", module: "nodenext", file: "index.ts", strict: true },
  { moduleResolution: "node16", module: "node16", file: "index.cts", strict: false },
];
// Published ESM declarations before this check existed, so node16 CommonJS never compiled.
const ESM_ONLY = new Set(
  ["stepper", "tabs", "utils"].map((name) => `@headless-primitives/${name}`),
);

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

  const source = packages.flatMap(({ manifest }, index) => [
    `import * as p${index} from "${manifest.name}";`,
    // Fails when the package resolves but exports nothing.
    `export const e${index}: keyof typeof p${index} extends never ? never : true = true;`,
  ]);
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ type: "module" }));
  writeFileSync(join(consumer, "index.ts"), `${source.join("\n")}\n`);
  const commonJs = packages
    .filter(({ manifest }) => !ESM_ONLY.has(manifest.name))
    .flatMap(({ manifest }, index) => [
      `import * as p${index} from "${manifest.name}";`,
      `import r${index} = require("${manifest.name}");`,
      `export const v${index} = [p${index}, r${index}];`,
    ]);
  writeFileSync(join(consumer, "index.cts"), `${commonJs.join("\n")}\n`);

  for (const { file, ...options } of CONSUMERS) {
    const compilerOptions = {
      ...options,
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
  `Type checked consumers of ${packages.length} packages: ${CONSUMERS.map(
    ({ moduleResolution, file }) => `${moduleResolution} ${file}`,
  ).join(", ")}.\n`,
);
