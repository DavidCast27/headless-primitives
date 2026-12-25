import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "HeadlessPrimitivesUtils",
      fileName: "index",
    },
    target: "esnext",
  },
  test: {
    environment: "happy-dom",
    // Vitest empties CSS imports by default, and the tests read the real base.css.
    css: true,
  },
});
