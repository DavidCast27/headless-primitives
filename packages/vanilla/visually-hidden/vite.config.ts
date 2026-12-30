import { defineConfig } from "vitest/config";
import { libraryConfig } from "../../../scripts/vite-library.mjs";

export default defineConfig(
  libraryConfig(__dirname, "HeadlessPrimitivesVisuallyHidden", {
    // Vitest empties CSS imports by default, and the tests load the real base.css.
    test: { css: true },
  }),
);
