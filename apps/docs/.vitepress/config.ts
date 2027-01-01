import { defineConfig } from "vitepress";

export default defineConfig({
  base: "/headless-primitives/",
  title: "Headless Primitives",
  description: "Web Components agnósticos, accesibles y cero dependencias.",
  head: [["link", { rel: "icon", href: "/headless-primitives/logo.png" }]],

  vue: {
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.startsWith("hp-"),
      },
    },
  },

  themeConfig: {
    logo: "/logo.png",

    search: {
      provider: "local",
      options: {
        locales: {
          root: {
            translations: {
              button: {
                buttonText: "Buscar",
                buttonAriaLabel: "Buscar",
              },
              modal: {
                displayDetails: "Mostrar detalles",
                resetButtonTitle: "Limpiar busqueda",
                backButtonTitle: "Cerrar buscador",
                noResultsText: "No se encontraron resultados para",
                footer: {
                  selectText: "para seleccionar",
                  navigateText: "para navegar",
                  closeText: "para cerrar",
                },
              },
            },
          },
        },
      },
    },

    nav: [
      { text: "Inicio", link: "/" },
      { text: "Guía", link: "/guide/quick-start" },
      { text: "Componentes", link: "/components/button" },
    ],

    sidebar: [
      {
        text: "Introducción",
        items: [
          { text: "Filosofía", link: "/guide/philosophy" },
          { text: "Instalación", link: "/guide/quick-start" },
        ],
      },
      {
        text: "Guías",
        items: [
          { text: "Accesibilidad", link: "/guide/accessibility" },
          { text: "Animaciones", link: "/guide/animation" },
          { text: "Capas dentro de capas", link: "/guide/layers" },
          { text: "Eventos", link: "/guide/events" },
          { text: "Formularios", link: "/guide/forms" },
          { text: "Integración con Frameworks", link: "/guide/frameworks" },
          { text: "Theming & Tokens", link: "/guide/theming" },
          {
            text: "Styling",
            collapsed: false,
            items: [
              { text: "Overview", link: "/guide/styling" },
              { text: "base.css — Layer 1", link: "/guide/base-css" },
              { text: "@styles Theming — Layer 2", link: "/guide/styles-theming" },
              { text: "Constructor de Tema", link: "/guide/theme-builder" },
            ],
          },
          { text: "LLMs & AI Context", link: "/guide/llms" },
        ],
      },
      {
        text: "Componentes",
        items: [
          { text: "Accordion", link: "/components/accordion" },
          { text: "Alert Dialog", link: "/components/alert-dialog" },
          { text: "Aspect Ratio", link: "/components/aspect-ratio" },
          { text: "Avatar", link: "/components/avatar" },
          { text: "Badge", link: "/components/badge" },
          { text: "Breadcrumb", link: "/components/breadcrumb" },
          { text: "Button", link: "/components/button" },
          { text: "Callout", link: "/components/callout" },
          { text: "Checkbox", link: "/components/checkbox" },
          { text: "Collapsible", link: "/components/collapsible" },
          { text: "Color Picker", link: "/components/color-picker" },
          { text: "Combobox", link: "/components/combobox" },
          { text: "Command", link: "/components/command" },
          { text: "Context Menu", link: "/components/context-menu" },
          { text: "Carousel", link: "/components/carousel" },
          { text: "Dialog", link: "/components/dialog" },
          { text: "Drawer", link: "/components/drawer" },
          { text: "Dropdown Menu", link: "/components/dropdown-menu" },
          { text: "Field", link: "/components/field" },
          { text: "Fieldset", link: "/components/fieldset" },
          { text: "Hover Card", link: "/components/hover-card" },
          { text: "Label", link: "/components/label" },
          { text: "Menubar", link: "/components/menubar" },
          { text: "Meter", link: "/components/meter" },
          { text: "Navigation Menu", link: "/components/navigation-menu" },
          { text: "Pin Input", link: "/components/pin-input" },
          { text: "Popover", link: "/components/popover" },
          { text: "Progress", link: "/components/progress" },
          { text: "Radio Group", link: "/components/radio-group" },
          { text: "Resizable", link: "/components/resizable" },
          { text: "Select", link: "/components/select" },
          { text: "Separator", link: "/components/separator" },
          { text: "Skeleton", link: "/components/skeleton" },
          { text: "Stepper", link: "/components/stepper" },
          { text: "Switch", link: "/components/switch" },
          { text: "Tabs", link: "/components/tabs" },
          { text: "Toast", link: "/components/toast" },
          { text: "Toggle", link: "/components/toggle" },
          { text: "Toggle Group", link: "/components/toggle-group" },
          { text: "Tooltip", link: "/components/tooltip" },
          { text: "Tree View", link: "/components/tree" },
          { text: "Slider", link: "/components/slider" },
          { text: "Scroll Area", link: "/components/scroll-area" },
          { text: "Tag Group", link: "/components/tag-group" },
          { text: "Toolbar", link: "/components/toolbar" },
          { text: "Visually Hidden", link: "/components/visually-hidden" },
        ],
      },
    ],

    socialLinks: [{ icon: "github", link: "https://github.com/DavidCast27/headless-primitives" }],

    footer: {
      message: "Lanzado bajo la MIT License.",
      copyright: "Copyright © 2026 - Presente | David Castrillón",
    },
  },
});
