import { defineConfig } from "vitest/config";
import { libraryConfig } from "../../../scripts/vite-library.mjs";

export default defineConfig(
  libraryConfig(__dirname, "HeadlessPrimitivesUtils", {
    test: {
      // Vitest empties CSS imports by default, and the tests read the real base.css.
      css: true,
      // Some tests load every component. A package that they import is read from its source
      // too, and not from the last build of it.
      alias: [
        { find: /^@headless-primitives\/([^/]+)$/, replacement: `${__dirname}/../$1/src/index.ts` },
      ],
    },
  }),
);
