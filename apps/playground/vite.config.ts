import { defineConfig } from "vite";

export default defineConfig({
  // The playground has no static assets of its own: index.html uses the logo
  // of the docs site, so both apps serve the same file.
  publicDir: "../docs/public",
  server: {
    port: 5173,
  },
});
