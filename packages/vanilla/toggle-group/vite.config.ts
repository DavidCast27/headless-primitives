import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  // `hp-toggle` is inlined from source, like utils, so that the published files
  // load without a bundler. Tests use the source too, never a stale dist.
  resolve: {
    alias: { "@headless-primitives/toggle": resolve(__dirname, "../toggle/src/index.ts") },
  },
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "HeadlessPrimitivesToggleGroup",
      fileName: "index",
    },
    target: "esnext",
  },
  test: {
    environment: "happy-dom",
  },
});
