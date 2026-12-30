// The Vite config shared by the packages of packages/vanilla. A package builds twice, because
// the two files it publishes need opposite settings:
//
// - `vite build` writes dist/index.js, the ES module. It leaves `lit` and the other packages of
//   the workspace as imports, so that an app has one copy of each, and so that Node gets the
//   build of Lit that needs no DOM. Lit selects it with the `node` condition of its `exports`.
// - `vite build --mode umd` writes dist/index.umd.cjs. A page loads it with a `<script>` tag,
//   where nothing resolves an import, so it keeps everything inside.
import { resolve } from "node:path";

/**
 * What the ES module imports and does not contain. Each one must be in `dependencies`.
 * `scripts/check-packages.mjs` reads this list to check both.
 */
export const EXTERNAL = [/^lit($|\/)/, /^@lit\//, /^@headless-primitives\//];

/**
 * @param {string} dir The directory of the package.
 * @param {string} name The global that the UMD bundle assigns when a `<script>` tag loads it.
 * @param {Record<string, unknown>} [overrides] More Vite config. Its `test` adds to the shared one.
 */
export function libraryConfig(dir, name, { test, ...config } = {}) {
  return ({ mode }) => {
    const standalone = mode === "umd";
    return {
      ...config,
      build: {
        lib: {
          entry: resolve(dir, "src/index.ts"),
          name,
          fileName: "index",
          formats: [standalone ? "umd" : "es"],
        },
        target: "esnext",
        // The UMD build runs second and must keep the ES module.
        emptyOutDir: !standalone,
        rollupOptions: { external: standalone ? [] : EXTERNAL },
      },
      test: {
        environment: "happy-dom",
        ...test,
      },
    };
  };
}
