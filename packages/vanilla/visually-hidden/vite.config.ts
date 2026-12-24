import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, "src/index.ts"),
      name: "HeadlessPrimitivesVisuallyHidden",
      fileName: "index",
    },
    target: "esnext",
  },
  test: {
    environment: "happy-dom",
    // Vitest empties CSS imports by default, and the tests load the real base.css.
    css: true,
  },
});
