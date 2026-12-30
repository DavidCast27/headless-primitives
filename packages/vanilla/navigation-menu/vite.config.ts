import { defineConfig } from "vitest/config";
import { libraryConfig } from "../../../scripts/vite-library.mjs";

export default defineConfig(libraryConfig(__dirname, "HeadlessPrimitivesNavigationMenu"));
