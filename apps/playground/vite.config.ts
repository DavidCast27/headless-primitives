import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  // The playground has no static assets of its own: index.html uses the logo
  // of the docs site, so both apps serve the same file.
  publicDir: "../docs/public",
  resolve: {
    alias: {
      // Demo CSS shared with the docs site. Keep in sync with tsconfig.json.
      "@demo-styles": fileURLToPath(
        new URL("../docs/.vitepress/theme/component-styles", import.meta.url),
      ),
    },
  },
  server: {
    port: 5173,
  },
});
