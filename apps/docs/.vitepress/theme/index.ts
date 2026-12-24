import DefaultTheme from "vitepress/theme";
import type { Theme } from "vitepress";

// Base functional CSS for headless components
import "@headless-primitives/utils/base.css";
// Bridge: maps VitePress tokens → --hp-* so the demos follow light/dark mode.
// If @headless-primitives/styles/theme.css is ever imported here, delete hp-docs-bridge.css.
import "./hp-docs-bridge.css";
import "./docs-demos.css";
import "./component-styles/index.css";

// Importar componentes del tema
import FlavorToggle from "./components/FlavorToggle.vue";
import Flavor from "./components/Flavor.vue";
import CodeSnippet from "./components/CodeSnippet.vue";
import ThemeBuilder from "./components/ThemeBuilder.vue";
import NavigationMenuDemo from "./components/NavigationMenuDemo.vue";
import LlmsTxtViewer from "./components/LlmsTxtViewer.vue";

export default {
  extends: DefaultTheme,
  async enhanceApp({ app }) {
    // Registro global de componentes para usar en Markdown
    app.component("FlavorToggle", FlavorToggle);
    app.component("Flavor", Flavor);
    app.component("CodeSnippet", CodeSnippet);
    app.component("ThemeBuilder", ThemeBuilder);
    app.component("NavigationMenuDemo", NavigationMenuDemo);
    app.component("LlmsTxtViewer", LlmsTxtViewer);

    // VitePress awaits this before mounting, so demos find their elements registered on mount.
    if (!import.meta.env.SSR) await import("./register-primitives");
  },
} satisfies Theme;
