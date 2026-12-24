import { defineConfig } from "vitest/config";
import { resolve } from "path";

// Two builds. ESM keeps @headless-primitives/toggle external so that one class
// defines `hp-toggle` however many packages import it. UMD inlines it so that a
// single <script> still registers both tags; it is inlined from source so that it
// shares one copy of utils and Lit with the group.
export default defineConfig(({ mode }) => {
  const umd = mode === "umd";
  return {
    resolve: umd
      ? { alias: { "@headless-primitives/toggle": resolve(__dirname, "../toggle/src/index.ts") } }
      : {},
    build: {
      lib: {
        entry: resolve(__dirname, "src/index.ts"),
        name: "HeadlessPrimitivesToggleGroup",
        fileName: "index",
        formats: [umd ? ("umd" as const) : ("es" as const)],
      },
      emptyOutDir: !umd,
      rollupOptions: { external: umd ? [] : ["@headless-primitives/toggle"] },
      target: "esnext",
    },
    test: {
      environment: "happy-dom",
    },
  };
});
