import { defineConfig } from "vitest/config";
import { resolve } from "path";
import { libraryConfig } from "../../../scripts/vite-library.mjs";

export default defineConfig(
  libraryConfig(__dirname, "HeadlessPrimitivesToggleGroup", {
    // The UMD bundle and the tests take `hp-toggle` from source, never from a stale dist.
    // The ES module is not affected: there the package stays an import.
    resolve: {
      alias: { "@headless-primitives/toggle": resolve(__dirname, "../toggle/src/index.ts") },
    },
  }),
);
