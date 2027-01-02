<script setup lang="ts">
import { ref, computed, onBeforeUnmount, onMounted, watch } from "vue";
import bridgeCss from "../hp-docs-bridge.css?raw";
import { vitepressColors } from "../vitepress-colors";

// ---------------------------------------------------------------------------
// DEFINICIÓN DE TOKENS
// Todos los tokens --hp-* agrupados por categoría, con sus valores por defecto.
// ---------------------------------------------------------------------------

interface Token {
  name: string;
  label: string;
  default: string;
  type: "color" | "size" | "shadow" | "text" | "number" | "opacity";
  hint?: string;
}

interface TokenGroup {
  id: string;
  label: string;
  tokens: Token[];
}

const TOKEN_GROUPS: TokenGroup[] = [
  {
    id: "accent",
    label: "Acento (Marca)",
    tokens: [
      {
        name: "--hp-accent",
        label: "Acento",
        default: "#0369a1",
        type: "color",
        hint: "Color principal de marca",
      },
      {
        name: "--hp-accent-hover",
        label: "Acento Hover",
        default: "#075985",
        type: "color",
        hint: "Estado hover",
      },
      {
        name: "--hp-accent-active",
        label: "Acento Activo",
        default: "#0c4a6e",
        type: "color",
        hint: "Estado presionado/activo",
      },
      {
        name: "--hp-accent-foreground",
        label: "Primer plano del acento",
        default: "#ffffff",
        type: "color",
        hint: "Texto sobre fondo de acento",
      },
    ],
  },
  {
    id: "surfaces",
    label: "Superficies",
    tokens: [
      {
        name: "--hp-bg",
        label: "Fondo",
        default: "#ffffff",
        type: "color",
        hint: "Fondo de la página",
      },
      {
        name: "--hp-bg-subtle",
        label: "Fondo sutil",
        default: "#f8fafc",
        type: "color",
        hint: "Fondo de zonas en reposo",
      },
      {
        name: "--hp-bg-muted",
        label: "Fondo apagado",
        default: "#f1f5f9",
        type: "color",
        hint: "Hover de botones, pista de progreso",
      },
      {
        name: "--hp-surface",
        label: "Superficie",
        default: "#ffffff",
        type: "color",
        hint: "Superficies de componentes",
      },
      {
        name: "--hp-surface-raised",
        label: "Superficie elevada",
        default: "#ffffff",
        type: "color",
        hint: "Superficies elevadas",
      },
    ],
  },
  {
    id: "text",
    label: "Texto",
    tokens: [
      {
        name: "--hp-text",
        label: "Texto primario",
        default: "#0f172a",
        type: "color",
        hint: "Texto principal",
      },
      {
        name: "--hp-text-secondary",
        label: "Texto secundario",
        default: "#64748b",
        type: "color",
        hint: "Textos secundarios / descripciones",
      },
      {
        name: "--hp-text-disabled",
        label: "Texto deshabilitado",
        default: "#94a3b8",
        type: "color",
        hint: "Estado deshabilitado (exento de WCAG)",
      },
      {
        name: "--hp-text-on-accent",
        label: "Texto sobre acento",
        default: "#ffffff",
        type: "color",
        hint: "Texto sobre fondo de acento",
      },
      {
        name: "--hp-text-error",
        label: "Texto de error",
        default: "#dc2626",
        type: "color",
        hint: "Mensajes de error en validación",
      },
    ],
  },
  {
    id: "borders",
    label: "Bordes",
    tokens: [
      {
        name: "--hp-border",
        label: "Borde",
        default: "#e2e8f0",
        type: "color",
        hint: "Separadores visuales (no interactivos)",
      },
      {
        name: "--hp-border-strong",
        label: "Borde fuerte",
        default: "#64748b",
        type: "color",
        hint: "Bordes de componentes interactivos (WCAG 3:1)",
      },
    ],
  },
  {
    id: "radius",
    label: "Radio de borde",
    tokens: [
      {
        name: "--hp-radius-sm",
        label: "Radio pequeño",
        default: "4px",
        type: "size",
        hint: "Checkboxes, etiquetas",
      },
      {
        name: "--hp-radius",
        label: "Radio predeterminado",
        default: "6px",
        type: "size",
        hint: "Botones, inputs",
      },
      {
        name: "--hp-radius-md",
        label: "Radio mediano",
        default: "8px",
        type: "size",
        hint: "Cards, toasts",
      },
      {
        name: "--hp-radius-lg",
        label: "Radio grande",
        default: "12px",
        type: "size",
        hint: "Diálogos",
      },
      {
        name: "--hp-radius-full",
        label: "Radio completo",
        default: "9999px",
        type: "size",
        hint: "Switch, avatar, pills",
      },
    ],
  },
  {
    id: "shadows",
    label: "Sombras",
    tokens: [
      {
        name: "--hp-shadow-sm",
        label: "Sombra pequeña",
        default: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
        type: "shadow",
        hint: "Pulgar del switch",
      },
      {
        name: "--hp-shadow",
        label: "Sombra predeterminada",
        default: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
        type: "shadow",
        hint: "Botones elevados",
      },
      {
        name: "--hp-shadow-md",
        label: "Sombra mediana",
        default: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
        type: "shadow",
        hint: "Tooltips, popovers",
      },
      {
        name: "--hp-shadow-lg",
        label: "Sombra grande",
        default: "0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)",
        type: "shadow",
        hint: "Diálogos, toasts",
      },
    ],
  },
  {
    id: "typography",
    label: "Tipografía",
    tokens: [
      {
        name: "--hp-font-size-xs",
        label: "Tamaño XS",
        default: "0.75rem",
        type: "size",
        hint: "Descripción de toast, error de campo",
      },
      {
        name: "--hp-font-size-sm",
        label: "Tamaño SM",
        default: "0.875rem",
        type: "size",
        hint: "Texto de componentes por defecto",
      },
      {
        name: "--hp-font-size-base",
        label: "Tamaño base",
        default: "1rem",
        type: "size",
        hint: "Heredado del documento",
      },
      {
        name: "--hp-font-size-lg",
        label: "Tamaño LG",
        default: "1.125rem",
        type: "size",
        hint: "Título de diálogo",
      },
      {
        name: "--hp-font-weight-normal",
        label: "Peso normal",
        default: "400",
        type: "number",
        hint: "Peso predeterminado",
      },
      {
        name: "--hp-font-weight-medium",
        label: "Peso mediano",
        default: "500",
        type: "number",
        hint: "Etiquetas, botones",
      },
      {
        name: "--hp-font-weight-semibold",
        label: "Peso seminegrita",
        default: "600",
        type: "number",
        hint: "Título de diálogo, título de toast",
      },
    ],
  },
  {
    id: "spacing",
    label: "Espaciado",
    tokens: [
      {
        name: "--hp-space-1",
        label: "Espacio 1",
        default: "0.25rem",
        type: "size",
        hint: "Separaciones muy ajustadas",
      },
      {
        name: "--hp-space-2",
        label: "Espacio 2",
        default: "0.5rem",
        type: "size",
        hint: "Padding pequeño",
      },
      {
        name: "--hp-space-3",
        label: "Espacio 3",
        default: "0.75rem",
        type: "size",
        hint: "Padding mediano",
      },
      {
        name: "--hp-space-4",
        label: "Espacio 4",
        default: "1rem",
        type: "size",
        hint: "Padding estándar",
      },
    ],
  },
  {
    id: "motion",
    label: "Movimiento y opacidad",
    tokens: [
      {
        name: "--hp-transition-fast",
        label: "Transición rápida",
        default: "100ms ease",
        type: "text",
        hint: "Mostrar/ocultar tooltip",
      },
      {
        name: "--hp-transition",
        label: "Transición predeterminada",
        default: "150ms ease",
        type: "text",
        hint: "Transiciones interactivas por defecto",
      },
      {
        name: "--hp-transition-slow",
        label: "Transición lenta",
        default: "200ms ease",
        type: "text",
        hint: "Entrada de diálogos y toasts",
      },
      {
        name: "--hp-duration-fast",
        label: "Duración rápida",
        default: "100ms",
        type: "text",
        hint: "Tiempo para keyframe animations rápidas (tooltip)",
      },
      {
        name: "--hp-duration",
        label: "Duración predeterminada",
        default: "150ms",
        type: "text",
        hint: "Tiempo base para keyframe animations",
      },
      {
        name: "--hp-duration-slow",
        label: "Duración lenta",
        default: "200ms",
        type: "text",
        hint: "Tiempo para animaciones de entrada de dialog/drawer",
      },
      {
        name: "--hp-ease",
        label: "Easing estándar",
        default: "ease",
        type: "text",
        hint: "Curva de aceleración genérica",
      },
      {
        name: "--hp-ease-out",
        label: "Easing salida",
        default: "cubic-bezier(0.16, 1, 0.3, 1)",
        type: "text",
        hint: "Curva de desaceleración para entradas de overlay",
      },
      {
        name: "--hp-opacity-disabled",
        label: "Opacidad deshabilitado",
        default: "0.5",
        type: "opacity",
        hint: "Elementos deshabilitados",
      },
    ],
  },
  {
    id: "semantic",
    label: "Colores semánticos (Badge)",
    tokens: [
      {
        name: "--hp-color-success-bg",
        label: "Success · Fondo",
        default: "#f0fdf4",
        type: "color",
        hint: "Fondo de badge success",
      },
      {
        name: "--hp-color-success",
        label: "Success · Texto",
        default: "#16a34a",
        type: "color",
        hint: "Texto/icono de badge success (WCAG AA)",
      },
      {
        name: "--hp-color-success-border",
        label: "Success · Borde",
        default: "#bbf7d0",
        type: "color",
        hint: "Borde de badge success",
      },
      {
        name: "--hp-color-warning-bg",
        label: "Warning · Fondo",
        default: "#fffbeb",
        type: "color",
        hint: "Fondo de badge warning",
      },
      {
        name: "--hp-color-warning",
        label: "Warning · Texto",
        default: "#d97706",
        type: "color",
        hint: "Texto/icono de badge warning",
      },
      {
        name: "--hp-color-warning-border",
        label: "Warning · Borde",
        default: "#fde68a",
        type: "color",
        hint: "Borde de badge warning",
      },
      {
        name: "--hp-color-danger-bg",
        label: "Danger · Fondo",
        default: "#fef2f2",
        type: "color",
        hint: "Fondo de badge danger",
      },
      {
        name: "--hp-color-danger",
        label: "Danger · Texto",
        default: "#dc2626",
        type: "color",
        hint: "Texto/icono de badge danger (WCAG AA)",
      },
      {
        name: "--hp-color-danger-border",
        label: "Danger · Borde",
        default: "#fecaca",
        type: "color",
        hint: "Borde de badge danger",
      },
      {
        name: "--hp-color-info-bg",
        label: "Info · Fondo",
        default: "#eff6ff",
        type: "color",
        hint: "Fondo de badge info",
      },
      {
        name: "--hp-color-info",
        label: "Info · Texto",
        default: "#2563eb",
        type: "color",
        hint: "Texto/icono de badge info (WCAG AA)",
      },
      {
        name: "--hp-color-info-border",
        label: "Info · Borde",
        default: "#bfdbfe",
        type: "color",
        hint: "Borde de badge info",
      },
    ],
  },
  {
    id: "slider",
    label: "Slider",
    tokens: [
      {
        name: "--hp-slider-track-height",
        label: "Altura del track",
        default: "6px",
        type: "size",
        hint: "Grosor de la pista del slider",
      },
      {
        name: "--hp-slider-thumb-size",
        label: "Tamaño del thumb",
        default: "18px",
        type: "size",
        hint: "Diámetro del control deslizante",
      },
    ],
  },
  {
    id: "focus",
    label: "Foco y overlay",
    tokens: [
      {
        name: "--hp-focus-outline-color",
        label: "Color de foco",
        default: "#2563eb",
        type: "color",
        hint: "Color del anillo de foco",
      },
      {
        name: "--hp-focus-outline-width",
        label: "Grosor de foco",
        default: "2px",
        type: "size",
        hint: "Grosor del anillo de foco",
      },
      {
        name: "--hp-backdrop-bg",
        label: "Backdrop",
        default: "rgb(0 0 0 / 0.5)",
        type: "text",
        hint: "Fondo del backdrop en diálogos",
      },
    ],
  },
  {
    id: "zindex",
    label: "Capas (z-index)",
    tokens: [
      {
        name: "--hp-z-index-backdrop",
        label: "Backdrop",
        default: "1000",
        type: "number",
        hint: "Capa del fondo oscuro de dialog/drawer",
      },
      {
        name: "--hp-z-index-overlay-content",
        label: "Overlay",
        default: "1100",
        type: "number",
        hint: "Capa del contenido de dialog y drawer",
      },
      {
        name: "--hp-z-index-popover",
        label: "Popover / Dropdown",
        default: "1200",
        type: "number",
        hint: "Select, combobox, dropdown-menu, context-menu, popover",
      },
      {
        name: "--hp-z-index-tooltip",
        label: "Tooltip",
        default: "1300",
        type: "number",
        hint: "Siempre encima de todo",
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// ESTADO REACTIVO
// ---------------------------------------------------------------------------

// Mapa plano de nombre de token -> valor actual, inicializado con los valores por defecto
const tokenValues = ref<Record<string, string>>({});

// Defaults leídos en runtime desde :root (hp-docs-bridge.css y base.css). Vacío hasta onMounted.
const runtimeDefaults: Record<string, string> = {};

function initTokenValues() {
  const map: Record<string, string> = {};
  for (const group of TOKEN_GROUPS) {
    for (const token of group.tokens) {
      map[token.name] = runtimeDefaults[token.name] ?? token.default;
    }
  }
  tokenValues.value = map;
}

initTokenValues();

// Pestaña activa del grupo
const activeGroup = ref(TOKEN_GROUPS[0].id);

// Estado del botón de copiar
const copyState = ref<"idle" | "copied">("idle");

// Estado del botón que copia los colores de VitePress, y el mensaje para lectores de pantalla
const vitepressCopyState = ref<"idle" | "copied" | "failed">("idle");
const vitepressCopyMessage = ref("");
let vitepressCopyTimeout: number | undefined;

// Toggle dark/light del panel de vista previa
const previewDark = ref(false);

// Estado interactivo para la vista previa
const previewDialogOpen = ref(false);
const previewAlertDialogOpen = ref(false);
const previewDrawerOpen = ref(false);
const previewStepperValue = ref(0);

// Tooltip con posicionamiento fixed
const tooltipVisible = ref(false);
const tooltipStyle = ref({});
const tooltipTriggerRef = ref<HTMLElement | null>(null);
let tooltipTimeout: number | null = null;

function showTooltip() {
  if (tooltipTimeout) clearTimeout(tooltipTimeout);
  tooltipTimeout = window.setTimeout(() => {
    const el = tooltipTriggerRef.value;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    tooltipStyle.value = {
      position: "fixed",
      top: `${rect.top - 36}px`,
      left: `${rect.left + rect.width / 2}px`,
      transform: "translateX(-50%)",
      zIndex: 9999,
    };
    tooltipVisible.value = true;
  }, 300);
}

function hideTooltip() {
  if (tooltipTimeout) clearTimeout(tooltipTimeout);
  tooltipVisible.value = false;
}

// ---------------------------------------------------------------------------
// APLICAR TOKENS A :root EN TIEMPO REAL
// ---------------------------------------------------------------------------

let styleEl: HTMLStyleElement | null = null;

function applyTokens() {
  if (typeof document === "undefined") return;

  if (!styleEl) {
    styleEl = document.createElement("style");
    styleEl.id = "hp-theme-builder-overrides";
    document.head.appendChild(styleEl);
  }

  const declarations = Object.entries(tokenValues.value)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n");

  styleEl.textContent = `:root {\n${declarations}\n}`;
}

// Observa todos los cambios de tokens
watch(tokenValues, applyTokens, { deep: true });

onMounted(() => {
  // Leer los valores reales desde :root (antes de aplicar sobreescrituras)
  const computedStyles = getComputedStyle(document.documentElement);
  for (const group of TOKEN_GROUPS) {
    for (const token of group.tokens) {
      const v = computedStyles.getPropertyValue(token.name).trim();
      if (v) runtimeDefaults[token.name] = v;
    }
  }
  // Actualizar tokenValues con los valores reales (reemplaza los hardcodeados)
  for (const [name, value] of Object.entries(runtimeDefaults)) {
    tokenValues.value[name] = value;
  }
  applyTokens();
});

// Los demos de todas las páginas usan --hp-*: sin esto, los tokens quedarían fijados al
// navegar, y al volver se leerían como valores por defecto.
onBeforeUnmount(() => {
  clearTimeout(vitepressCopyTimeout);
  styleEl?.remove();
  styleEl = null;
});

// ---------------------------------------------------------------------------
// CSS GENERADO
// ---------------------------------------------------------------------------

const generatedCSS = computed(() => {
  const lines = Object.entries(tokenValues.value)
    .filter(([name, value]) => {
      const defaultVal =
        runtimeDefaults[name] ??
        TOKEN_GROUPS.flatMap((g) => g.tokens).find((t) => t.name === name)?.default;
      return value !== defaultVal;
    })
    .map(([name, value]) => `  ${name}: ${value};`);

  if (lines.length === 0) {
    return `/* Sin cambios desde los valores por defecto — edita tokens para ver las sobreescrituras aquí */\n:root {\n  /* todos los tokens en sus valores predeterminados */\n}`;
  }

  return `:root {\n${lines.join("\n")}\n}`;
});

const fullCSS = computed(() => {
  const lines = Object.entries(tokenValues.value).map(([name, value]) => `  ${name}: ${value};`);
  return `:root {\n${lines.join("\n")}\n}`;
});

// ---------------------------------------------------------------------------
// ACCIONES
// ---------------------------------------------------------------------------

function resetAll() {
  initTokenValues();
  applyTokens();
}

function resetGroup(groupId: string) {
  const group = TOKEN_GROUPS.find((g) => g.id === groupId);
  if (!group) return;
  for (const token of group.tokens) {
    tokenValues.value[token.name] = runtimeDefaults[token.name] ?? token.default;
  }
}

async function copyCSS() {
  try {
    await navigator.clipboard.writeText(fullCSS.value);
    copyState.value = "copied";
    setTimeout(() => {
      copyState.value = "idle";
    }, 2000);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = fullCSS.value;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    copyState.value = "copied";
    setTimeout(() => {
      copyState.value = "idle";
    }, 2000);
  }
}

async function copyOverridesCSS() {
  try {
    await navigator.clipboard.writeText(generatedCSS.value);
    copyState.value = "copied";
    setTimeout(() => {
      copyState.value = "idle";
    }, 2000);
  } catch {
    copyState.value = "idle";
  }
}

// Se calcula al copiar: el modo de la página puede haber cambiado desde que se leyeron los valores
// por defecto. Un color sin editar sale con el valor que VitePress tiene ahora. Uno editado se lee de
// la página y no del campo: así un var() sale resuelto, porque en otro sitio no existiría.
async function copyVitepressColors() {
  const page = document.documentElement;
  const dark = page.classList.contains("dark");
  const pageStyles = getComputedStyle(page);
  const css = vitepressColors(bridgeCss, dark, (token, variable) =>
    pageStyles.getPropertyValue(isModified(token) ? token : variable),
  );

  clearTimeout(vitepressCopyTimeout);
  vitepressCopyMessage.value = "";
  try {
    await navigator.clipboard.writeText(css);
    vitepressCopyState.value = "copied";
    vitepressCopyMessage.value = `Colores de VitePress copiados para el modo ${dark ? "oscuro" : "claro"}`;
  } catch {
    vitepressCopyState.value = "failed";
    vitepressCopyMessage.value = "No se pudieron copiar los colores de VitePress";
  }
  vitepressCopyTimeout = window.setTimeout(() => {
    vitepressCopyState.value = "idle";
    vitepressCopyMessage.value = "";
  }, 2000);
}

// ---------------------------------------------------------------------------
// UTILIDADES
// ---------------------------------------------------------------------------

function isColor(token: Token): boolean {
  return token.type === "color";
}

function isSize(token: Token): boolean {
  return token.type === "size" || token.type === "number" || token.type === "opacity";
}

function isModified(name: string): boolean {
  const def =
    runtimeDefaults[name] ??
    TOKEN_GROUPS.flatMap((g) => g.tokens).find((t) => t.name === name)?.default;
  return def !== undefined ? tokenValues.value[name] !== def : false;
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value?.trim() ?? "");
}

function setActiveGroup(id: string) {
  activeGroup.value = id;
}

function modifiedCount(groupId: string): number {
  const group = TOKEN_GROUPS.find((g) => g.id === groupId);
  if (!group) return 0;
  return group.tokens.filter((t) => isModified(t.name)).length;
}

const totalModified = computed(() => TOKEN_GROUPS.reduce((sum, g) => sum + modifiedCount(g.id), 0));
</script>

<template>
  <div class="tb-root">
    <!-- BARRA DE CABECERA -->
    <div class="tb-header">
      <div class="tb-header-left">
        <h2 class="tb-title">Constructor de Tema</h2>
        <span v-if="totalModified > 0" class="tb-modified-badge"
          >{{ totalModified }} modificados</span
        >
      </div>
      <div class="tb-header-actions">
        <button
          class="tb-btn tb-btn--ghost"
          @click="resetAll"
          title="Restablecer todos los tokens a sus valores por defecto"
        >
          Restablecer todo
        </button>
        <button
          class="tb-btn tb-btn--ghost tb-btn--steady"
          @click="copyVitepressColors"
          title="Copia los colores como variables --vp-c-*, para el modo claro u oscuro en el que está la página"
        >
          <span :class="{ 'is-replaced': vitepressCopyState !== 'idle' }"
            >Copiar colores de VitePress</span
          >
          <span v-if="vitepressCopyState !== 'idle'">{{
            vitepressCopyState === "copied" ? "¡Copiado!" : "No se pudo copiar"
          }}</span>
        </button>
        <button class="tb-btn tb-btn--primary tb-btn--steady" @click="copyCSS">
          <span :class="{ 'is-replaced': copyState === 'copied' }">Copiar CSS completo</span>
          <span v-if="copyState === 'copied'">¡Copiado!</span>
        </button>
        <span class="visually-hidden" role="status">{{ vitepressCopyMessage }}</span>
      </div>
    </div>

    <div class="tb-layout">
      <!-- IZQUIERDA: EDITOR -->
      <div class="tb-editor">
        <!-- Lista vertical de grupos -->
        <div class="tb-editor-body">
          <nav class="tb-group-nav" role="tablist" aria-label="Grupos de tokens">
            <button
              v-for="group in TOKEN_GROUPS"
              :key="group.id"
              class="tb-group-nav-item"
              :class="{ 'is-active': activeGroup === group.id }"
              role="tab"
              :aria-selected="activeGroup === group.id"
              @click="setActiveGroup(group.id)"
            >
              {{ group.label }}
              <span v-if="modifiedCount(group.id) > 0" class="tb-dot" />
            </button>
          </nav>

          <!-- Entradas de tokens para el grupo activo -->
          <div class="tb-token-panels">
            <template v-for="group in TOKEN_GROUPS" :key="group.id">
              <div v-if="activeGroup === group.id" class="tb-token-panel" role="tabpanel">
                <div class="tb-panel-header">
                  <span class="tb-panel-title">{{ group.label }}</span>
                  <button
                    v-if="modifiedCount(group.id) > 0"
                    class="tb-btn-tiny"
                    @click="resetGroup(group.id)"
                  >
                    Restablecer grupo
                  </button>
                </div>

                <div class="tb-token-list">
                  <div
                    v-for="token in group.tokens"
                    :key="token.name"
                    class="tb-token-row"
                    :class="{ 'is-modified': isModified(token.name) }"
                  >
                    <div class="tb-token-meta">
                      <label :for="`token-${token.name}`" class="tb-token-label">
                        {{ token.label }}
                        <span
                          v-if="isModified(token.name)"
                          class="tb-modified-dot"
                          title="Modificado desde el valor por defecto"
                        />
                      </label>
                      <span class="tb-token-name">{{ token.name }}</span>
                      <span v-if="token.hint" class="tb-token-hint">{{ token.hint }}</span>
                    </div>
                    <div class="tb-token-input-group">
                      <!-- Selector de color + entrada de texto -->
                      <template v-if="isColor(token)">
                        <!-- Picker solo para valores hex válidos (#rrggbb) -->
                        <input
                          v-if="isHexColor(tokenValues[token.name])"
                          :id="`token-${token.name}-picker`"
                          type="color"
                          class="tb-color-picker"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          :title="`Selector de color para ${token.name}`"
                        />
                        <!-- Swatch de solo lectura para valores no-hex (rgb, hsl, etc.) -->
                        <span
                          v-else
                          class="tb-color-swatch"
                          :style="{ background: tokenValues[token.name] }"
                          :title="`Valor no-hex — edita manualmente`"
                        />
                        <input
                          :id="`token-${token.name}`"
                          type="text"
                          class="tb-text-input"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          spellcheck="false"
                        />
                      </template>

                      <!-- Entrada de tamaño para valores px/rem -->
                      <template v-else-if="token.type === 'size'">
                        <input
                          :id="`token-${token.name}`"
                          type="text"
                          class="tb-text-input tb-text-input--wide"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          spellcheck="false"
                        />
                      </template>

                      <!-- Control deslizante de opacidad -->
                      <template v-else-if="token.type === 'opacity'">
                        <input
                          :id="`token-${token.name}-range`"
                          type="range"
                          class="tb-range"
                          min="0"
                          max="1"
                          step="0.05"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                        />
                        <input
                          :id="`token-${token.name}`"
                          type="text"
                          class="tb-text-input tb-text-input--narrow"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          spellcheck="false"
                        />
                      </template>

                      <!-- Número (pesos tipográficos) -->
                      <template v-else-if="token.type === 'number'">
                        <input
                          :id="`token-${token.name}-range`"
                          type="range"
                          class="tb-range"
                          min="100"
                          max="900"
                          step="100"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                        />
                        <input
                          :id="`token-${token.name}`"
                          type="text"
                          class="tb-text-input tb-text-input--narrow"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          spellcheck="false"
                        />
                      </template>

                      <!-- Sombra / texto — entrada de texto libre -->
                      <template v-else>
                        <input
                          :id="`token-${token.name}`"
                          type="text"
                          class="tb-text-input tb-text-input--wide"
                          :value="tokenValues[token.name]"
                          @input="
                            (e) => {
                              tokenValues[token.name] = (e.target as HTMLInputElement).value;
                            }
                          "
                          spellcheck="false"
                        />
                      </template>

                      <!-- Restablecer token individual -->
                      <button
                        v-if="isModified(token.name)"
                        class="tb-reset-token"
                        :title="`Restablecer ${token.name} al valor por defecto`"
                        @click="
                          tokenValues[token.name] = runtimeDefaults[token.name] ?? token.default
                        "
                      >
                        ↺
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              <!-- /tb-token-panel -->
            </template>
          </div>
          <!-- /tb-token-panels -->
        </div>
        <!-- /tb-editor-body -->

        <!-- Panel de CSS generado -->
        <div class="tb-generated">
          <div class="tb-generated-header">
            <span class="tb-panel-title">CSS generado (solo sobreescrituras)</span>
            <button class="tb-btn-tiny" @click="copyOverridesCSS">
              {{ copyState === "copied" ? "¡Copiado!" : "Copiar" }}
            </button>
          </div>
          <pre class="tb-code"><code>{{ generatedCSS }}</code></pre>
        </div>
      </div>

      <!-- DERECHA: VISTA PREVIA DE COMPONENTES -->
      <!--
        ===========================================================================
        PANEL DE VISTA PREVIA
        ===========================================================================
        CÓMO AGREGAR UN NUEVO COMPONENTE:
        1. Registro: el componente debe estar importado en theme/register-primitives.ts
           (p. ej. import "@headless-primitives/mi-componente")
        2. Agrega un bloque <section class="tb-preview-section"> a continuación con:
           - Un encabezado <h4 class="tb-preview-section-title">
           - El HTML del componente dentro de <div class="tb-preview-demo">
        3. Convención de nombres: usa los mismos nombres de etiqueta que la librería (hp-*)
           y agrega class="tbp-*" para cualquier estilo exclusivo de la vista previa

        Ejemplo:
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Mi Componente</h4>
            <div class="tb-preview-demo">
              <hp-mi-componente>...</hp-mi-componente>
            </div>
          </section>
        ===========================================================================
      -->
      <div class="tb-preview-pane" :class="{ 'is-dark': previewDark }">
        <div class="tb-preview-header">
          <span class="tb-panel-title">Vista previa en vivo</span>
          <button
            class="tb-btn-tiny tb-dark-toggle"
            :class="{ 'is-active': previewDark }"
            :title="previewDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
            @click="previewDark = !previewDark"
          >
            {{ previewDark ? "☀ Claro" : "☾ Oscuro" }}
          </button>
        </div>

        <div class="tb-preview-scroll">
          <!-- BOTÓN -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Botón</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <hp-button class="tbp-btn tbp-btn--primary">Primario</hp-button>
              <hp-button class="tbp-btn tbp-btn--secondary">Secundario</hp-button>
              <hp-button class="tbp-btn tbp-btn--ghost">Fantasma</hp-button>
              <hp-button class="tbp-btn tbp-btn--primary" disabled>Deshabilitado</hp-button>
            </div>
          </section>

          <!-- BADGE -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Badge</h4>
            <div class="tb-preview-demo tb-preview-demo--row" style="flex-wrap: wrap">
              <hp-badge class="tbp-badge tbp-badge--default" variant="default">Default</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--success" variant="success">Success</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--warning" variant="warning">Warning</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--danger" variant="danger">Danger</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--info" variant="info">Info</hp-badge>
            </div>
            <div class="tb-preview-demo tb-preview-demo--row" style="margin-top: 0.5rem">
              <hp-badge class="tbp-badge tbp-badge--info" variant="info" size="sm">Small</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--info" variant="info" size="md">Medium</hp-badge>
              <hp-badge class="tbp-badge tbp-badge--info" variant="info" size="lg">Large</hp-badge>
            </div>
          </section>

          <!-- ACORDEÓN -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Acordeón</h4>
            <div class="tb-preview-demo">
              <hp-accordion single-panel class="tbp-accordion">
                <hp-accordion-item value="acc1" open class="tbp-accordion-item">
                  <hp-accordion-trigger class="tbp-accordion-trigger">
                    <span>¿Qué es Headless Primitives?</span>
                    <span class="tbp-accordion-icon">▾</span>
                  </hp-accordion-trigger>
                  <hp-accordion-content class="tbp-accordion-content"
                    >Una librería de componentes web headless y accesibles.</hp-accordion-content
                  >
                </hp-accordion-item>
                <hp-accordion-item value="acc2" class="tbp-accordion-item">
                  <hp-accordion-trigger class="tbp-accordion-trigger">
                    <span>¿Por qué usarla?</span>
                    <span class="tbp-accordion-icon">▾</span>
                  </hp-accordion-trigger>
                  <hp-accordion-content class="tbp-accordion-content"
                    >El comportamiento y la accesibilidad están resueltos — tú pones los
                    estilos.</hp-accordion-content
                  >
                </hp-accordion-item>
                <hp-accordion-item value="acc3" disabled class="tbp-accordion-item">
                  <hp-accordion-trigger class="tbp-accordion-trigger">
                    <span>Elemento deshabilitado</span>
                    <span class="tbp-accordion-icon">▾</span>
                  </hp-accordion-trigger>
                  <hp-accordion-content class="tbp-accordion-content"
                    >No visible.</hp-accordion-content
                  >
                </hp-accordion-item>
              </hp-accordion>
            </div>
          </section>

          <!-- AVATAR -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Avatar</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <hp-avatar class="tbp-avatar">
                <hp-avatar-image
                  src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64&h=64&fit=crop"
                  alt="Avatar de usuario"
                ></hp-avatar-image>
                <hp-avatar-fallback class="tbp-avatar-fallback">JD</hp-avatar-fallback>
              </hp-avatar>
              <hp-avatar class="tbp-avatar">
                <hp-avatar-image src="broken.jpg" alt="Imagen rota"></hp-avatar-image>
                <hp-avatar-fallback class="tbp-avatar-fallback">ER</hp-avatar-fallback>
              </hp-avatar>
              <hp-avatar class="tbp-avatar tbp-avatar--lg">
                <hp-avatar-image src="broken.jpg" alt="Grande"></hp-avatar-image>
                <hp-avatar-fallback class="tbp-avatar-fallback">AB</hp-avatar-fallback>
              </hp-avatar>
            </div>
          </section>

          <!-- BREADCRUMB -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Breadcrumb</h4>
            <div class="tb-preview-demo">
              <hp-breadcrumb>
                <hp-breadcrumb-list>
                  <hp-breadcrumb-item>
                    <hp-breadcrumb-link href="#">Inicio</hp-breadcrumb-link>
                    <hp-breadcrumb-separator>/</hp-breadcrumb-separator>
                  </hp-breadcrumb-item>
                  <hp-breadcrumb-item>
                    <hp-breadcrumb-link href="#">Componentes</hp-breadcrumb-link>
                    <hp-breadcrumb-separator>/</hp-breadcrumb-separator>
                  </hp-breadcrumb-item>
                  <hp-breadcrumb-item>
                    <hp-breadcrumb-page>Breadcrumb</hp-breadcrumb-page>
                  </hp-breadcrumb-item>
                </hp-breadcrumb-list>
              </hp-breadcrumb>
            </div>
          </section>

          <!-- NAVIGATION MENU -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Navigation Menu</h4>
            <div class="tb-preview-demo" style="overflow: visible; min-height: 160px">
              <hp-navigation-menu class="tbp-nav-menu" aria-label="Preview navigation">
                <hp-navigation-menu-list class="tbp-nav-list">
                  <hp-navigation-menu-item value="tbp-products" class="tbp-nav-item">
                    <hp-navigation-menu-trigger class="tbp-nav-trigger"
                      >Productos ▾</hp-navigation-menu-trigger
                    >
                    <hp-navigation-menu-content class="tbp-nav-content">
                      <div class="tbp-nav-panel-item">Componentes</div>
                      <div class="tbp-nav-panel-item">Theming</div>
                    </hp-navigation-menu-content>
                  </hp-navigation-menu-item>
                  <hp-navigation-menu-item value="tbp-docs" class="tbp-nav-item">
                    <hp-navigation-menu-trigger class="tbp-nav-trigger"
                      >Docs ▾</hp-navigation-menu-trigger
                    >
                    <hp-navigation-menu-content class="tbp-nav-content">
                      <div class="tbp-nav-panel-item">Guía rápida</div>
                      <div class="tbp-nav-panel-item">API Reference</div>
                    </hp-navigation-menu-content>
                  </hp-navigation-menu-item>
                  <hp-navigation-menu-item class="tbp-nav-item">
                    <hp-navigation-menu-link class="tbp-nav-link" active
                      >Blog</hp-navigation-menu-link
                    >
                  </hp-navigation-menu-item>
                </hp-navigation-menu-list>
                <hp-navigation-menu-indicator
                  class="tbp-nav-indicator"
                ></hp-navigation-menu-indicator>
              </hp-navigation-menu>
            </div>
          </section>

          <!-- CAROUSEL -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Carousel</h4>
            <div class="tb-preview-demo">
              <hp-carousel label="Feature slides" loop style="max-width: 400px; margin: 0 auto">
                <hp-carousel-content slot="content">
                  <hp-carousel-item active style="background: var(--hp-accent); color: white"
                    >Slide 1</hp-carousel-item
                  >
                  <hp-carousel-item style="background: var(--hp-bg-muted)"
                    >Slide 2</hp-carousel-item
                  >
                  <hp-carousel-item style="background: var(--hp-surface-raised)"
                    >Slide 3</hp-carousel-item
                  >
                </hp-carousel-content>
                <hp-carousel-previous>&lt;</hp-carousel-previous>
                <hp-carousel-next>&gt;</hp-carousel-next>
                <div style="display: flex; justify-content: center; gap: 8px; margin-top: 12px">
                  <hp-carousel-dot index="0" active></hp-carousel-dot>
                  <hp-carousel-dot index="1"></hp-carousel-dot>
                  <hp-carousel-dot index="2"></hp-carousel-dot>
                </div>
              </hp-carousel>
            </div>
          </section>

          <!-- TOOLBAR -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Toolbar</h4>
            <div class="tb-preview-demo">
              <hp-toolbar class="tbp-toolbar" label="Acciones de texto">
                <button class="tbp-toolbar-btn">Negrita</button>
                <button class="tbp-toolbar-btn">Cursiva</button>
                <button class="tbp-toolbar-btn">Subrayado</button>
                <hr class="tbp-toolbar-sep" />
                <button class="tbp-toolbar-btn">Izquierda</button>
                <button class="tbp-toolbar-btn">Centro</button>
                <button class="tbp-toolbar-btn">Derecha</button>
              </hp-toolbar>
            </div>
          </section>

          <!-- CAMPO -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Campo de formulario</h4>
            <div class="tb-preview-demo">
              <div class="tbp-field-stack">
                <hp-field>
                  <div class="tbp-field-inner">
                    <hp-field-label class="tbp-field-label">Correo electrónico</hp-field-label>
                    <hp-field-description class="tbp-field-desc"
                      >Nunca compartiremos tu correo.</hp-field-description
                    >
                    <hp-field-control>
                      <input type="email" class="tbp-input" placeholder="tu@ejemplo.com" />
                    </hp-field-control>
                  </div>
                </hp-field>
                <hp-field>
                  <div class="tbp-field-inner">
                    <hp-field-label class="tbp-field-label">Nombre de usuario</hp-field-label>
                    <hp-field-control>
                      <input type="text" class="tbp-input tbp-input--error" value="¡ya existe!" />
                    </hp-field-control>
                    <hp-field-error class="tbp-field-error"
                      >Este nombre de usuario ya está en uso.</hp-field-error
                    >
                  </div>
                </hp-field>
              </div>
            </div>
          </section>

          <!-- CHECKBOX -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Casilla de verificación</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <div class="tbp-field-row">
                <hp-checkbox id="tbp-chk1" class="tbp-checkbox"></hp-checkbox>
                <hp-label for="tbp-chk1" class="tbp-label">Sin marcar</hp-label>
              </div>
              <div class="tbp-field-row">
                <hp-checkbox id="tbp-chk2" checked class="tbp-checkbox"></hp-checkbox>
                <hp-label for="tbp-chk2" class="tbp-label">Marcado</hp-label>
              </div>
              <div class="tbp-field-row">
                <hp-checkbox id="tbp-chk3" disabled class="tbp-checkbox"></hp-checkbox>
                <hp-label for="tbp-chk3" class="tbp-label">Deshabilitado</hp-label>
              </div>
            </div>
          </section>

          <!-- COLAPSABLE -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Colapsable</h4>
            <div class="tb-preview-demo">
              <hp-collapsible class="tbp-collapsible">
                <hp-collapsible-trigger class="tbp-collapsible-trigger">
                  Mostrar detalles
                  <span class="tbp-accordion-icon">▾</span>
                </hp-collapsible-trigger>
                <hp-collapsible-content class="tbp-collapsible-content">
                  Este contenido está oculto por defecto y se revela al hacer clic.
                </hp-collapsible-content>
              </hp-collapsible>
            </div>
          </section>

          <!-- COMBOBOX -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Combobox</h4>
            <div class="tb-preview-demo">
              <hp-combobox class="tbp-combobox" placeholder="Selecciona una fruta">
                <hp-combobox-input class="tbp-combobox-input"></hp-combobox-input>
                <hp-combobox-content class="tbp-combobox-content">
                  <hp-combobox-option value="apple" class="tbp-combobox-option"
                    >🍎 Apple</hp-combobox-option
                  >
                  <hp-combobox-option value="banana" class="tbp-combobox-option"
                    >🍌 Banana</hp-combobox-option
                  >
                  <hp-combobox-option value="cherry" class="tbp-combobox-option"
                    >🍒 Cherry</hp-combobox-option
                  >
                  <hp-combobox-option value="date" disabled class="tbp-combobox-option"
                    >📅 Date (disabled)</hp-combobox-option
                  >
                  <hp-combobox-option value="elderberry" class="tbp-combobox-option"
                    >🫐 Elderberry</hp-combobox-option
                  >
                </hp-combobox-content>
              </hp-combobox>
            </div>
          </section>

          <!-- DIÁLOGO -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Diálogo</h4>
            <div class="tb-preview-demo">
              <button class="tbp-btn tbp-btn--primary" @click="previewDialogOpen = true">
                Abrir diálogo
              </button>
              <Teleport to="body">
                <div
                  v-if="previewDialogOpen"
                  class="tbp-dialog-overlay"
                  @click.self="previewDialogOpen = false"
                >
                  <div
                    class="tbp-dialog-content"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="tbp-dlg-title"
                  >
                    <h2 id="tbp-dlg-title" class="tbp-dialog-title">Título del diálogo</h2>
                    <p class="tbp-dialog-body">
                      Este es el cuerpo del diálogo. Se adapta a los valores de token actuales.
                    </p>
                    <div class="tbp-dialog-footer">
                      <button class="tbp-btn tbp-btn--ghost" @click="previewDialogOpen = false">
                        Cancelar
                      </button>
                      <button class="tbp-btn tbp-btn--primary" @click="previewDialogOpen = false">
                        Confirmar
                      </button>
                    </div>
                  </div>
                </div>
              </Teleport>
            </div>
          </section>

          <!-- DIÁLOGO DE ALERTA -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Diálogo de alerta</h4>
            <div class="tb-preview-demo">
              <button class="tbp-btn tbp-btn--danger" @click="previewAlertDialogOpen = true">
                Abrir diálogo de alerta
              </button>
              <Teleport to="body">
                <div v-if="previewAlertDialogOpen" class="tbp-dialog-overlay">
                  <div
                    class="tbp-dialog-content"
                    role="alertdialog"
                    aria-modal="true"
                    aria-labelledby="tbp-alert-title"
                    aria-describedby="tbp-alert-body"
                  >
                    <h2 id="tbp-alert-title" class="tbp-dialog-title tbp-dialog-title--danger">
                      ¿Eliminar elemento?
                    </h2>
                    <p id="tbp-alert-body" class="tbp-dialog-body">
                      Esta acción no se puede deshacer. El elemento será eliminado permanentemente.
                    </p>
                    <div class="tbp-dialog-footer">
                      <button
                        class="tbp-btn tbp-btn--ghost"
                        @click="previewAlertDialogOpen = false"
                      >
                        Cancelar
                      </button>
                      <button
                        class="tbp-btn tbp-btn--danger"
                        @click="previewAlertDialogOpen = false"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              </Teleport>
            </div>
          </section>

          <!-- GRUPO DE RADIO -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Grupo de radio</h4>
            <div class="tb-preview-demo">
              <hp-radio-group value="r1" class="tbp-radio-group">
                <div class="tbp-field-row">
                  <hp-radio value="r1" id="tbp-r1" class="tbp-radio"></hp-radio>
                  <hp-label for="tbp-r1" class="tbp-label">Opción uno</hp-label>
                </div>
                <div class="tbp-field-row">
                  <hp-radio value="r2" id="tbp-r2" class="tbp-radio"></hp-radio>
                  <hp-label for="tbp-r2" class="tbp-label">Opción dos</hp-label>
                </div>
                <div class="tbp-field-row">
                  <hp-radio value="r3" id="tbp-r3" class="tbp-radio" disabled></hp-radio>
                  <hp-label for="tbp-r3" class="tbp-label">Deshabilitado</hp-label>
                </div>
              </hp-radio-group>
            </div>
          </section>

          <!-- INTERRUPTOR -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Interruptor</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <div class="tbp-field-row">
                <hp-switch id="tbp-sw1" class="tbp-switch"></hp-switch>
                <hp-label for="tbp-sw1" class="tbp-label">Apagado</hp-label>
              </div>
              <div class="tbp-field-row">
                <hp-switch id="tbp-sw2" checked class="tbp-switch"></hp-switch>
                <hp-label for="tbp-sw2" class="tbp-label">Encendido</hp-label>
              </div>
              <div class="tbp-field-row">
                <hp-switch id="tbp-sw3" disabled class="tbp-switch"></hp-switch>
                <hp-label for="tbp-sw3" class="tbp-label">Deshabilitado</hp-label>
              </div>
            </div>
          </section>

          <!-- PROGRESO -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Progreso</h4>
            <div class="tb-preview-demo">
              <div class="tbp-progress-wrapper">
                <span class="tbp-label">Determinado (65%)</span>
                <hp-progress value="65" class="tbp-progress">
                  <hp-progress-indicator></hp-progress-indicator>
                </hp-progress>
              </div>
              <div class="tbp-progress-wrapper">
                <span class="tbp-label">Indeterminado</span>
                <hp-progress class="tbp-progress">
                  <hp-progress-indicator></hp-progress-indicator>
                </hp-progress>
              </div>
            </div>
          </section>

          <!-- SEPARADOR -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Separador</h4>
            <div class="tb-preview-demo">
              <p class="tbp-label">Encima de la línea</p>
              <hp-separator class="tbp-separator-h"></hp-separator>
              <p class="tbp-label">Debajo de la línea</p>
              <div
                style="display: flex; align-items: center; gap: 12px; height: 20px; margin-top: 8px"
              >
                <span class="tbp-label">Izquierda</span>
                <hp-separator orientation="vertical" class="tbp-separator-v"></hp-separator>
                <span class="tbp-label">Derecha</span>
              </div>
            </div>
          </section>

          <!-- GRUPO DE ALTERNANCIA -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Grupo de alternancia</h4>
            <div class="tb-preview-demo">
              <hp-toggle-group value="b" class="tbp-toggle-group">
                <hp-toggle value="a" class="tbp-toggle">Izquierda</hp-toggle>
                <hp-toggle value="b" class="tbp-toggle">Centro</hp-toggle>
                <hp-toggle value="c" class="tbp-toggle">Derecha</hp-toggle>
                <hp-toggle value="d" disabled class="tbp-toggle">Off</hp-toggle>
              </hp-toggle-group>
            </div>
          </section>

          <!-- PESTAÑAS -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Pestañas</h4>
            <div class="tb-preview-demo">
              <hp-tabs value="t1" class="tbp-tabs">
                <hp-tab-list class="tbp-tab-list">
                  <hp-tab value="t1" class="tbp-tab">Perfil</hp-tab>
                  <hp-tab value="t2" class="tbp-tab">Configuración</hp-tab>
                  <hp-tab value="t3" class="tbp-tab">Notificaciones</hp-tab>
                </hp-tab-list>
                <hp-tab-panel value="t1" class="tbp-tab-panel"
                  >Gestiona aquí la información de tu perfil.</hp-tab-panel
                >
                <hp-tab-panel value="t2" class="tbp-tab-panel"
                  >Configura los ajustes de tu aplicación.</hp-tab-panel
                >
                <hp-tab-panel value="t3" class="tbp-tab-panel"
                  >Controla cómo recibes tus notificaciones.</hp-tab-panel
                >
              </hp-tabs>
            </div>
          </section>

          <!-- SELECT -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Select</h4>
            <div class="tb-preview-demo">
              <hp-select class="tbp-select" name="theme-fruit" placeholder="Selecciona una fruta">
                <hp-select-trigger class="tbp-select-trigger">
                  <hp-select-value class="tbp-select-value"></hp-select-value>
                  <span aria-hidden="true" class="tbp-select-icon">▼</span>
                </hp-select-trigger>
                <hp-select-content class="tbp-select-content">
                  <hp-select-item value="apple" class="tbp-select-item">Manzana</hp-select-item>
                  <hp-select-item value="banana" class="tbp-select-item">Banana</hp-select-item>
                  <hp-select-item value="cherry" class="tbp-select-item">Cereza</hp-select-item>
                  <hp-select-item value="date" disabled class="tbp-select-item"
                    >Dátil</hp-select-item
                  >
                </hp-select-content>
              </hp-select>
            </div>
          </section>

          <!-- TOOLTIP -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Tooltip</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <div class="tbp-tooltip-wrap">
                <hp-button
                  class="tbp-btn tbp-btn--secondary"
                  @mouseenter="showTooltip"
                  @mouseleave="hideTooltip"
                  @focus="showTooltip"
                  @blur="hideTooltip"
                  ref="tooltipTriggerRef"
                  >Pasa el cursor</hp-button
                >
                <Teleport to="body">
                  <div
                    v-if="tooltipVisible"
                    class="tbp-tooltip-floating"
                    role="tooltip"
                    :style="tooltipStyle"
                  >
                    Contenido del tooltip
                  </div>
                </Teleport>
              </div>
            </div>
          </section>

          <!-- POPOVER -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Popover</h4>
            <div class="tb-preview-demo" style="overflow: visible; min-height: 100px">
              <hp-popover align="start" class="tbp-popover-host">
                <hp-popover-trigger>
                  <hp-button class="tbp-btn tbp-btn--secondary">Abrir popover</hp-button>
                </hp-popover-trigger>
                <hp-popover-content class="tbp-popover-content">
                  <p class="tbp-popover-text">Contenido del popover. Haz clic fuera para cerrar.</p>
                  <hp-button
                    class="tbp-btn tbp-btn--ghost tbp-btn--sm"
                    onclick="this.closest(&quot;hp-popover&quot;).close();"
                    >Cerrar</hp-button
                  >
                </hp-popover-content>
              </hp-popover>
            </div>
          </section>

          <!-- TOAST -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Toast</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <hp-toast-container
                id="tbp-toast-container"
                data-position="bottom-right"
              ></hp-toast-container>
              <hp-button
                class="tbp-btn tbp-btn--primary"
                onclick="document
                  .getElementById(&quot;tbp-toast-container&quot;)
                  .addToast(&quot;Cambios guardados correctamente&quot;, { duration: 3000 });"
              >
                Mostrar toast
              </hp-button>
              <hp-button
                class="tbp-btn tbp-btn--secondary"
                onclick="(function () {
                  var t = document
                    .getElementById(&quot;tbp-toast-container&quot;)
                    .addToast(&quot;Ocurrió un error inesperado&quot;, { duration: 3000 });
                  t.style.borderLeftColor = &quot;var(--hp-text-error)&quot;;
                })();"
              >
                Toast de error
              </hp-button>
            </div>
          </section>

          <!-- SLIDER -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Slider</h4>
            <div class="tb-preview-demo" style="gap: 1.25rem; flex-direction: column">
              <hp-slider
                class="tbp-slider"
                value="60"
                min="0"
                max="100"
                label="Volumen"
                show-value
                value-suffix="%"
              ></hp-slider>
              <hp-slider
                class="tbp-slider"
                value="50"
                min="0"
                max="100"
                step="25"
                label="Paso de 25"
                show-value
              ></hp-slider>
              <div style="display: flex; gap: 1.5rem; align-items: flex-start">
                <hp-slider
                  class="tbp-slider-vert"
                  value="60"
                  min="0"
                  max="100"
                  orientation="vertical"
                  label="Vol"
                  show-value
                  value-suffix="%"
                ></hp-slider>
                <hp-slider
                  class="tbp-slider"
                  value="40"
                  min="0"
                  max="100"
                  label="Deshabilitado"
                  show-value
                  value-suffix="%"
                  disabled
                ></hp-slider>
              </div>
            </div>
          </section>

          <!-- PIN INPUT -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Pin Input</h4>
            <div
              class="tb-preview-demo"
              style="gap: 1.25rem; flex-direction: column; align-items: flex-start"
            >
              <div>
                <span class="tb-preview-sublabel">Numérico — 4 dígitos</span>
                <hp-pin-input
                  class="tbp-pin"
                  length="4"
                  type="numeric"
                  placeholder="·"
                ></hp-pin-input>
              </div>
              <div>
                <span class="tb-preview-sublabel">OTP — 6 dígitos (completa para ver estado)</span>
                <hp-pin-input
                  class="tbp-pin"
                  length="6"
                  type="numeric"
                  placeholder="·"
                ></hp-pin-input>
              </div>
              <div>
                <span class="tb-preview-sublabel">Deshabilitado</span>
                <hp-pin-input
                  class="tbp-pin"
                  length="4"
                  type="numeric"
                  disabled
                  placeholder="·"
                ></hp-pin-input>
              </div>
            </div>
          </section>

          <!-- DROPDOWN MENU -->

          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Menú desplegable</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <hp-dropdown-menu class="tbp-dropdown-menu">
                <hp-dropdown-menu-trigger class="tbp-btn tbp-btn--secondary">
                  Acciones ▾
                </hp-dropdown-menu-trigger>
                <hp-dropdown-menu-content class="tbp-dropdown-menu-content">
                  <hp-dropdown-menu-label>Editar</hp-dropdown-menu-label>
                  <hp-dropdown-menu-item value="cut">✂️ Cortar</hp-dropdown-menu-item>
                  <hp-dropdown-menu-item value="copy">📋 Copiar</hp-dropdown-menu-item>
                  <hp-dropdown-menu-item value="paste">📌 Pegar</hp-dropdown-menu-item>
                  <hp-dropdown-menu-separator></hp-dropdown-menu-separator>
                  <hp-dropdown-menu-label>Zona peligrosa</hp-dropdown-menu-label>
                  <hp-dropdown-menu-item value="delete">🗑️ Eliminar</hp-dropdown-menu-item>
                  <hp-dropdown-menu-item value="archive" disabled
                    >📦 Archivar</hp-dropdown-menu-item
                  >
                </hp-dropdown-menu-content>
              </hp-dropdown-menu>
            </div>
          </section>

          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Menú contextual</h4>
            <div class="tb-preview-demo tb-preview-demo--row">
              <hp-context-menu class="tbp-context-menu">
                <hp-context-menu-trigger class="tbp-context-menu-trigger">
                  <div class="tbp-context-menu-area">🖱️ Clic derecho aquí</div>
                </hp-context-menu-trigger>
                <hp-context-menu-content class="tbp-context-menu-content">
                  <hp-context-menu-label>Editar</hp-context-menu-label>
                  <hp-context-menu-item value="cut">✂️ Cortar</hp-context-menu-item>
                  <hp-context-menu-item value="copy">📋 Copiar</hp-context-menu-item>
                  <hp-context-menu-item value="paste">📌 Pegar</hp-context-menu-item>
                  <hp-context-menu-separator></hp-context-menu-separator>
                  <hp-context-menu-label>Zona peligrosa</hp-context-menu-label>
                  <hp-context-menu-item value="delete">🗑️ Eliminar</hp-context-menu-item>
                  <hp-context-menu-item value="archive" disabled>📦 Archivar</hp-context-menu-item>
                </hp-context-menu-content>
              </hp-context-menu>
            </div>
          </section>

          <!-- TREE VIEW -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Tree View</h4>
            <div class="tb-preview-demo">
              <hp-tree class="tbp-tree">
                <hp-tree-item class="tbp-tree-item" value="tb-src">
                  src
                  <hp-tree-group class="tbp-tree-group">
                    <hp-tree-item class="tbp-tree-item" value="tb-components">
                      components
                      <hp-tree-group class="tbp-tree-group">
                        <hp-tree-item class="tbp-tree-item" value="tb-button"
                          >Button.ts</hp-tree-item
                        >
                        <hp-tree-item class="tbp-tree-item" value="tb-dialog"
                          >Dialog.ts</hp-tree-item
                        >
                      </hp-tree-group>
                    </hp-tree-item>
                    <hp-tree-item class="tbp-tree-item" value="tb-main">main.ts</hp-tree-item>
                  </hp-tree-group>
                </hp-tree-item>
                <hp-tree-item class="tbp-tree-item" value="tb-pkg">package.json</hp-tree-item>
                <hp-tree-item class="tbp-tree-item" value="tb-ts" disabled
                  >tsconfig.json</hp-tree-item
                >
              </hp-tree>
            </div>
          </section>
          <!-- STEPPER -->
          <section class="tb-preview-section">
            <h4 class="tb-preview-section-title">Stepper</h4>
            <div class="tb-preview-demo" style="gap: 1rem">
              <Teleport to="body"><!-- Stepper no necesita overlay --></Teleport>
              <hp-stepper
                class="tbp-stepper"
                :value="previewStepperValue"
                @hp-change="
                  (e) => {
                    previewStepperValue = e.detail.value;
                  }
                "
              >
                <hp-stepper-list class="tbp-stepper-list">
                  <hp-stepper-item value="0" class="tbp-stepper-item">
                    <span class="tbp-stepper-indicator">1</span>
                    <span class="tbp-stepper-label">Cuenta</span>
                  </hp-stepper-item>
                  <hp-stepper-item value="1" class="tbp-stepper-item">
                    <span class="tbp-stepper-indicator">2</span>
                    <span class="tbp-stepper-label">Perfil</span>
                  </hp-stepper-item>
                  <hp-stepper-item value="2" class="tbp-stepper-item">
                    <span class="tbp-stepper-indicator">3</span>
                    <span class="tbp-stepper-label">Confirmar</span>
                  </hp-stepper-item>
                </hp-stepper-list>
                <hp-stepper-panel value="0" class="tbp-stepper-panel">
                  <p class="tbp-stepper-panel-text">Paso 1 — Configura tu cuenta.</p>
                </hp-stepper-panel>
                <hp-stepper-panel value="1" class="tbp-stepper-panel">
                  <p class="tbp-stepper-panel-text">Paso 2 — Completa tu perfil.</p>
                </hp-stepper-panel>
                <hp-stepper-panel value="2" class="tbp-stepper-panel">
                  <p class="tbp-stepper-panel-text">Paso 3 — Revisa y confirma.</p>
                </hp-stepper-panel>
                <div class="tbp-stepper-actions">
                  <hp-stepper-prev class="tbp-btn tbp-btn--ghost">Anterior</hp-stepper-prev>
                  <hp-stepper-next class="tbp-btn tbp-btn--primary">Siguiente</hp-stepper-next>
                </div>
              </hp-stepper>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ===========================================================================
   CONSTRUCTOR DE TEMA — ESTILOS DEL COMPONENTE
   Todos los valores referencian CSS Custom Properties para que la vista previa
   refleje los tokens que se están editando. El chrome del editor usa tokens
   --vp-* de VitePress.
   =========================================================================== */

.tb-root {
  font-family: var(--vp-font-family-base);
  font-size: 14px;
  color: var(--vp-c-text-1);
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  overflow: hidden;
  margin: 2rem 0;
  background: var(--vp-c-bg);
}

/* CABECERA */
.tb-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  flex-wrap: wrap;
  gap: 10px;
}

.tb-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.tb-title {
  font-size: 15px;
  font-weight: 600;
  margin: 0;
  padding: 0;
  border: none;
  color: var(--vp-c-text-1);
  line-height: 1;
}

.tb-modified-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(59, 130, 246, 0.12);
  color: var(--vp-c-brand-1);
  border: 1px solid rgba(59, 130, 246, 0.25);
}

.tb-header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* BOTONES */
.tb-btn {
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  padding: 6px 14px;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid transparent;
  transition:
    opacity 0.15s,
    transform 0.1s;
  line-height: 1.4;
}

.tb-btn:active {
  transform: scale(0.97);
}

.tb-btn--ghost {
  background: transparent;
  border-color: var(--vp-c-divider);
  color: var(--vp-c-text-2);
}

.tb-btn--ghost:hover {
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-text-2);
}

.tb-btn--primary {
  background: var(--vp-c-brand-1);
  color: #fff;
}

.tb-btn--primary:hover {
  opacity: 0.88;
}

/* El texto original sigue ocupando su lugar: si el botón se encogiera al copiar, las filas de la
   cabecera se reordenarían bajo el puntero. */
.tb-btn--steady {
  display: inline-grid;
  justify-items: center;
}

.tb-btn--steady > span {
  grid-area: 1 / 1;
}

.tb-btn--steady > .is-replaced {
  visibility: hidden;
}

.tb-btn-tiny {
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  border: 1px solid var(--vp-c-divider);
  background: transparent;
  color: var(--vp-c-text-3);
  transition: color 0.15s;
}

.tb-btn-tiny:hover {
  color: var(--vp-c-text-1);
}

/* DISPOSICIÓN */
.tb-layout {
  display: flex;
  flex-direction: column;
}

/* PANEL DEL EDITOR */
.tb-editor {
  border-bottom: 1px solid var(--vp-c-divider);
  display: flex;
  flex-direction: column;
}

/* EDITOR BODY: nav lateral + panel de tokens */
.tb-editor-body {
  display: grid;
  grid-template-columns: 160px 1fr;
  min-height: 400px;
  max-height: 520px;
}

/* NAV VERTICAL DE GRUPOS */
.tb-group-nav {
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  padding: 8px 0;
  overflow-y: auto;
  max-height: 520px;
}

.tb-group-nav-item {
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  padding: 7px 14px;
  border: none;
  background: transparent;
  color: var(--vp-c-text-2);
  cursor: pointer;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  transition:
    color 0.12s,
    background 0.12s;
  border-left: 2px solid transparent;
  white-space: nowrap;
}

.tb-group-nav-item:hover {
  color: var(--vp-c-text-1);
  background: var(--vp-c-bg-mute);
}

.tb-group-nav-item.is-active {
  color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  border-left-color: var(--vp-c-brand-1);
}

/* PANELES DE TOKENS */
.tb-token-panels {
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  max-height: 520px;
}

.tb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  flex-shrink: 0;
}

/* PANEL DE TOKENS */
.tb-token-panel {
  overscroll-behavior: contain;
}

.tb-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 6px;
}

.tb-panel-title {
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--vp-c-text-3);
}

/* LISTA DE TOKENS */
.tb-token-list {
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tb-token-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg);
  transition: border-color 0.1s;
}

.tb-token-row:hover {
  border-color: var(--vp-c-text-3);
}

.tb-token-row.is-modified {
  background: rgba(59, 130, 246, 0.04);
  border-color: var(--vp-c-brand-1);
}

.tb-token-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.tb-token-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--vp-c-text-1);
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: default;
}

.tb-modified-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--vp-c-brand-1);
  flex-shrink: 0;
}

.tb-token-name {
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  color: var(--vp-c-text-3);
}

.tb-token-hint {
  font-size: 11px;
  color: var(--vp-c-text-3);
}

/* GRUPO DE ENTRADAS */
.tb-token-input-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tb-color-picker {
  width: 32px;
  height: 28px;
  padding: 2px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  cursor: pointer;
  background: var(--vp-c-bg);
  flex-shrink: 0;
}

.tb-color-swatch {
  width: 32px;
  height: 28px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  flex-shrink: 0;
  display: inline-block;
}

.tb-text-input {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  padding: 5px 8px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 5px;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
  flex: 1;
  min-width: 80px;
  transition: border-color 0.15s;
}

.tb-text-input:focus {
  outline: none;
  border-color: var(--vp-c-brand-1);
}

.tb-text-input--wide {
  flex: 1;
}

.tb-text-input--narrow {
  width: 60px;
  flex: none;
}

.tb-range {
  width: 80px;
  cursor: pointer;
  accent-color: var(--vp-c-brand-1);
}

.tb-reset-token {
  font-size: 14px;
  line-height: 1;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid var(--vp-c-divider);
  background: transparent;
  cursor: pointer;
  color: var(--vp-c-text-3);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    color 0.12s,
    border-color 0.12s;
  flex-shrink: 0;
}

.tb-reset-token:hover {
  color: var(--vp-c-text-1);
  border-color: var(--vp-c-text-2);
}

/* CSS GENERADO */
.tb-generated {
  border-top: 1px solid var(--vp-c-divider);
  max-height: 200px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.tb-generated-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  flex-shrink: 0;
}

.tb-code {
  flex: 1;
  overflow-y: auto;
  margin: 0;
  padding: 8px 14px 12px;
  font-family: var(--vp-font-family-mono);
  font-size: 10px;
  line-height: 1.6;
  color: var(--vp-c-text-2);
  background: var(--vp-c-bg-soft);
  white-space: pre;
  overscroll-behavior: contain;
}

/* PANEL DE VISTA PREVIA */
.tb-preview-pane {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* Dark mode preset — aplica tokens de tema oscuro sin tocar :root */
.tb-preview-pane.is-dark {
  color-scheme: dark;
  background: #0f172a;
  --hp-bg: #0f172a;
  --hp-bg-subtle: #1e293b;
  --hp-bg-muted: #334155;
  --hp-surface: #1e293b;
  --hp-surface-raised: #293548;
  --hp-border: #334155;
  --hp-border-strong: #64748b;
  --hp-text: #f8fafc;
  --hp-text-secondary: #94a3b8;
  --hp-text-disabled: #475569;
  --hp-text-on-accent: #0c1a29;
  --hp-accent: #38bdf8;
  --hp-accent-hover: #7dd3fc;
  --hp-accent-active: #bae6fd;
  --hp-accent-foreground: #0c1a29;
  --hp-shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.3);
  --hp-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.4), 0 1px 2px -1px rgb(0 0 0 / 0.4);
  --hp-shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.4), 0 2px 4px -2px rgb(0 0 0 / 0.4);
  --hp-shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.4), 0 4px 6px -4px rgb(0 0 0 / 0.4);
  --hp-focus-outline-color: #38bdf8;
  --hp-text-error: #f87171;
  --hp-color-success-bg: #052e16;
  --hp-color-success: #4ade80;
  --hp-color-success-border: #166534;
  --hp-color-warning-bg: #1c1107;
  --hp-color-warning: #fbbf24;
  --hp-color-warning-border: #92400e;
  --hp-color-danger-bg: #1f0707;
  --hp-color-danger: #f87171;
  --hp-color-danger-border: #7f1d1d;
  --hp-color-info-bg: #0c1a3a;
  --hp-color-info: #60a5fa;
  --hp-color-info-border: #1e3a8a;
  --hp-backdrop-bg: rgb(0 0 0 / 0.65);
}

.tb-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 20px;
  border-bottom: 1px solid var(--vp-c-divider);
  background: var(--vp-c-bg-soft);
  flex-shrink: 0;
}

.tb-dark-toggle {
  font-size: 12px;
  padding: 4px 10px;
}

.tb-dark-toggle.is-active {
  background: rgba(56, 189, 248, 0.12);
  color: #38bdf8;
  border-color: rgba(56, 189, 248, 0.3);
}

.tb-preview-hint {
  font-size: 11px;
  color: var(--vp-c-text-3);
}

.tb-preview-scroll {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.tb-preview-section {
  border-bottom: 1px solid var(--vp-c-divider);
  padding-bottom: 16px;
  margin-bottom: 4px;
}

.tb-preview-section:last-child {
  border-bottom: none;
}

.tb-preview-section-title {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--vp-c-text-3);
  margin: 0 0 10px 0;
  padding: 0;
  border: none;
}

.tb-preview-sublabel {
  display: block;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--vp-c-text-3);
  margin-bottom: 6px;
}

.tb-preview-demo {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tb-preview-demo--row {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
}

/* ===========================================================================
   ESTILOS DE COMPONENTES EN LA VISTA PREVIA
   Estos estilos usan tokens --hp-* para que los cambios del editor se reflejen aquí.
   =========================================================================== */

/* Display blocks para custom elements */
hp-checkbox,
hp-switch,
hp-tabs,
hp-tab-list,
hp-tab,
hp-tab-panel,
hp-accordion,
hp-accordion-item,
hp-accordion-trigger,
hp-accordion-content,
hp-toggle-group,
hp-toggle,
hp-collapsible,
hp-collapsible-trigger,
hp-collapsible-content,
hp-radio-group,
hp-radio,
hp-label,
hp-progress,
hp-progress-indicator,
hp-separator,
hp-avatar,
hp-avatar-image,
hp-avatar-fallback,
hp-tooltip,
hp-tooltip-trigger,
hp-tooltip-content,
hp-popover,
hp-popover-trigger,
hp-popover-content,
hp-field,
hp-field-label,
hp-field-description,
hp-field-control,
hp-field-error,
hp-button,
hp-stepper,
hp-stepper-list,
hp-stepper-item,
hp-stepper-panel,
hp-stepper-prev,
hp-stepper-next {
  display: block;
}

hp-button,
hp-tab,
hp-toggle,
hp-accordion-trigger,
hp-collapsible-trigger,
hp-checkbox,
hp-switch,
hp-radio {
  display: inline-flex;
  align-items: center;
}

/* Botón */
.tbp-btn {
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-4, 1rem);
  border-radius: var(--hp-radius, 6px);
  border: 1px solid transparent;
  cursor: pointer;
  transition: var(--hp-transition, 150ms ease);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tbp-btn:focus-visible {
  outline: var(--hp-focus-outline-width, 2px) solid var(--hp-focus-outline-color, #2563eb);
  outline-offset: 2px;
}

.tbp-btn[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

.tbp-btn--primary {
  background: var(--hp-accent, #0369a1);
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-btn--primary:hover:not([disabled]) {
  background: var(--hp-accent-hover, #075985);
}

.tbp-btn--primary:active:not([disabled]) {
  background: var(--hp-accent-active, #0c4a6e);
}

.tbp-btn--secondary {
  background: var(--hp-surface, #ffffff);
  color: var(--hp-text, #0f172a);
  border-color: var(--hp-border-strong, #64748b);
}

.tbp-btn--secondary:hover:not([disabled]) {
  background: var(--hp-bg-muted, #f1f5f9);
}

.tbp-btn--ghost {
  background: transparent;
  color: var(--hp-text-secondary, #64748b);
  border-color: var(--hp-border, #e2e8f0);
}

.tbp-btn--ghost:hover:not([disabled]) {
  background: var(--hp-bg-muted, #f1f5f9);
  color: var(--hp-text, #0f172a);
}

.tbp-btn--danger {
  background: var(--hp-text-error, #dc2626);
  color: #fff;
}

.tbp-btn--danger:hover:not([disabled]) {
  opacity: 0.88;
}

.tbp-btn--sm {
  font-size: var(--hp-font-size-xs, 0.75rem);
  padding: var(--hp-space-1, 0.25rem) var(--hp-space-2, 0.5rem);
}

/* Etiqueta */
.tbp-label {
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, var(--vp-c-text-1));
  line-height: 1.4;
}

/* Fila de campo */
.tbp-field-row {
  display: flex;
  align-items: center;
  gap: var(--hp-space-2, 0.5rem);
}

/* Casilla de verificación */
.tbp-checkbox {
  width: 18px;
  height: 18px;
  min-width: 18px;
  border: 2px solid var(--hp-border-strong, var(--vp-c-border));
  border-radius: var(--hp-radius-sm, 4px);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: var(--hp-transition, 150ms ease);
  background: var(--hp-surface, var(--vp-c-bg));
  user-select: none;
}

.tbp-checkbox:hover {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-checkbox[data-state="checked"] {
  background: var(--hp-accent, #0369a1);
  border-color: var(--hp-accent, #0369a1);
}

.tbp-checkbox[data-state="checked"]::after {
  content: "✓";
  font-size: 11px;
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-checkbox[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

/* Radio */
.tbp-radio-group {
  display: flex;
  flex-direction: column;
  gap: var(--hp-space-2, 0.5rem);
}

.tbp-radio {
  width: 18px;
  height: 18px;
  min-width: 18px;
  border: 2px solid var(--hp-border-strong, var(--vp-c-border));
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: var(--hp-transition, 150ms ease);
  background: var(--hp-surface, var(--vp-c-bg));
}

.tbp-radio:hover {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-radio[aria-checked="true"] {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-radio[aria-checked="true"]::after {
  content: "";
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--hp-accent, #0369a1);
}

.tbp-radio[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

/* Interruptor */
.tbp-switch {
  width: 40px;
  height: 22px;
  min-width: 40px;
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
  border-radius: var(--hp-radius-full, 9999px);
  cursor: pointer;
  position: relative;
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  transition: var(--hp-transition, 150ms ease);
  user-select: none;
  display: block;
}

.tbp-switch:hover {
  border-color: var(--hp-border-strong, var(--vp-c-border));
}

.tbp-switch[data-state="checked"] {
  background: var(--hp-accent, #0369a1);
  border-color: var(--hp-accent, #0369a1);
}

.tbp-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  background: var(--hp-surface, var(--vp-c-bg));
  border-radius: 50%;
  box-shadow: var(--hp-shadow-sm, 0 1px 2px 0 rgb(0 0 0 / 0.05));
  transition: transform var(--hp-transition, 150ms ease);
}

.tbp-switch[data-state="checked"]::after {
  transform: translateX(18px);
}

.tbp-switch[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

/* Progreso */
.tbp-progress-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.tbp-progress {
  display: block;
  width: 100%;
  height: 8px;
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
  border-radius: var(--hp-radius-full, 9999px);
  overflow: hidden;
}

hp-progress-indicator {
  display: block;
  height: 100%;
  background: var(--hp-accent, #0369a1);
  border-radius: var(--hp-radius-full, 9999px);
  width: calc(var(--hp-progress-percentage, 0) * 1%);
  transition: width var(--hp-transition-slow, 200ms ease);
}

/* Separador */
.tbp-separator-h {
  display: block;
  width: 100%;
  height: 1px;
  background: var(--hp-border, var(--vp-c-divider));
  margin: 8px 0;
}

.tbp-separator-v {
  display: inline-block;
  width: 1px;
  height: 100%;
  background: var(--hp-border, var(--vp-c-divider));
}

/* Avatar */
.tbp-avatar {
  width: 40px;
  height: 40px;
  border-radius: var(--hp-radius-full, 9999px);
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tbp-avatar--lg {
  width: 56px;
  height: 56px;
}

.tbp-avatar-fallback {
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

/* Grupo de alternancia */
hp-toggle-group.tbp-toggle-group {
  display: inline-flex;
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, var(--vp-c-bg));
  overflow: hidden;
}

.tbp-toggle-group {
  display: inline-flex;
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, var(--vp-c-bg));
  overflow: hidden;
}

hp-toggle.tbp-toggle {
  display: inline-flex;
  align-items: center;
}

.tbp-toggle {
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  background: transparent;
  border: none;
  border-right: 1px solid var(--hp-border, var(--vp-c-divider));
  color: var(--hp-text-secondary, var(--vp-c-text-2));
  cursor: pointer;
  transition: var(--hp-transition, 150ms ease);
  display: inline-flex;
  align-items: center;
}

.tbp-toggle:last-child {
  border-right: none;
}

.tbp-toggle:hover:not([disabled]):not([aria-pressed="true"]):not([data-state="on"]) {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
  color: var(--hp-text, var(--vp-c-text-1));
}

.tbp-toggle[aria-pressed="true"],
.tbp-toggle[data-state="on"] {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
  color: var(--hp-text, var(--vp-c-text-1));
}

.tbp-toggle[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

/* Pestañas */
hp-tabs.tbp-tabs {
  display: block;
  width: 100%;
}

.tbp-tabs {
  width: 100%;
}

hp-tab-list.tbp-tab-list {
  display: flex;
  border-bottom: 2px solid var(--hp-border, var(--vp-c-divider));
}

.tbp-tab-list {
  display: flex;
  border-bottom: 2px solid var(--hp-border, var(--vp-c-divider));
}

.tbp-tab {
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-4, 1rem);
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  color: var(--hp-text-secondary, var(--vp-c-text-2));
  transition: var(--hp-transition, 150ms ease);
  display: inline-flex;
  align-items: center;
}

.tbp-tab:hover {
  color: var(--hp-text, var(--vp-c-text-1));
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

.tbp-tab[data-state="selected"],
.tbp-tab[aria-selected="true"] {
  color: var(--hp-accent, #0369a1);
  border-bottom-color: var(--hp-accent, #0369a1);
}

.tbp-tab[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

hp-tab-panel.tbp-tab-panel {
  display: block;
}

.tbp-tab-panel {
  padding: var(--hp-space-4, 1rem) 0;
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, var(--vp-c-text-1));
}

hp-tab-panel.tbp-tab-panel[data-state="unselected"] {
  display: none;
}

/* Acordeón */
hp-accordion.tbp-accordion {
  display: block;
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius-md, 8px);
  overflow: hidden;
  background: var(--hp-surface, var(--vp-c-bg));
  width: 100%;
}

.tbp-accordion {
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius-md, 8px);
  overflow: hidden;
  background: var(--hp-surface, var(--vp-c-bg));
  width: 100%;
}

hp-accordion-item.tbp-accordion-item {
  display: block;
  border-bottom: 1px solid var(--hp-border, var(--vp-c-divider));
}

.tbp-accordion-item {
  border-bottom: 1px solid var(--hp-border, var(--vp-c-divider));
}

.tbp-accordion-item:last-child {
  border-bottom: none;
}

hp-accordion-trigger.tbp-accordion-trigger {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: var(--hp-space-3, 0.75rem) var(--hp-space-4, 1rem);
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
  cursor: pointer;
  text-align: left;
  transition: var(--hp-transition, 150ms ease);
}

.tbp-accordion-trigger {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: var(--hp-space-3, 0.75rem) var(--hp-space-4, 1rem);
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
  cursor: pointer;
  text-align: left;
  transition: var(--hp-transition, 150ms ease);
}

.tbp-accordion-trigger:hover:not([disabled]) {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

.tbp-accordion-trigger[aria-expanded="true"] {
  color: var(--hp-accent, #0369a1);
}

.tbp-accordion-trigger[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

.tbp-accordion-icon {
  font-size: 12px;
  transition: transform var(--hp-transition, 150ms ease);
  flex-shrink: 0;
}

.tbp-accordion-trigger[aria-expanded="true"] .tbp-accordion-icon {
  transform: rotate(180deg);
}

hp-accordion-content.tbp-accordion-content {
  display: block;
  padding: 0 var(--hp-space-4, 1rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

.tbp-accordion-content {
  display: block;
  padding: 0 var(--hp-space-4, 1rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

hp-accordion-content.tbp-accordion-content[data-state="closed"] {
  display: none;
}

/* Colapsable */
.tbp-collapsible {
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius, 6px);
  overflow: hidden;
  width: 100%;
}

.tbp-collapsible-trigger {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  padding: var(--hp-space-3, 0.75rem) var(--hp-space-4, 1rem);
  background: transparent;
  border: none;
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
  cursor: pointer;
  text-align: left;
  transition: var(--hp-transition, 150ms ease);
}

.tbp-collapsible-trigger:hover {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

.tbp-collapsible-content {
  display: block;
  padding: var(--hp-space-3, 0.75rem) var(--hp-space-4, 1rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, var(--vp-c-text-2));
  border-top: 1px solid var(--hp-border, var(--vp-c-divider));
}

/* Campo de formulario */
.tbp-field-stack {
  display: flex;
  flex-direction: column;
  gap: var(--hp-space-4, 1rem);
  width: 100%;
  max-width: 300px;
}

.tbp-field-inner {
  display: flex;
  flex-direction: column;
  gap: var(--hp-space-1, 0.25rem);
}

.tbp-field-label {
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
}

.tbp-field-desc {
  font-size: var(--hp-font-size-xs, 0.75rem);
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

.tbp-field-error {
  font-size: var(--hp-font-size-xs, 0.75rem);
  color: var(--hp-text-error, #dc2626);
}

.tbp-input {
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  border: 1px solid var(--hp-border-strong, var(--vp-c-border));
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, var(--vp-c-bg));
  color: var(--hp-text, var(--vp-c-text-1));
  width: 100%;
  transition: var(--hp-transition, 150ms ease);
}

.tbp-input:focus {
  outline: none;
  border-color: var(--hp-accent, #0369a1);
  box-shadow: 0 0 0 var(--hp-focus-outline-width, 2px) var(--hp-focus-outline-color, #2563eb);
}

.tbp-input--error {
  border-color: var(--hp-text-error, #dc2626);
}

/* Select */
.tbp-select {
  position: relative;
  display: inline-block;
  width: 100%;
  max-width: 280px;
}

.tbp-select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  border: 1px solid var(--hp-border-strong, var(--vp-c-border));
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, var(--vp-c-bg));
  color: var(--hp-text, var(--vp-c-text-1));
  cursor: pointer;
}

.tbp-select-trigger:hover {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-select-trigger[data-state="open"] {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-select-trigger[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

.tbp-select-value {
  flex: 1;
  min-width: 0;
  margin-right: 0.5rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tbp-select-trigger[data-placeholder] .tbp-select-value {
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

.tbp-select-icon {
  font-size: 0.85rem;
  color: var(--hp-text-secondary, var(--vp-c-text-2));
}

.tbp-select-content {
  position: absolute;
  top: calc(100% + 0.25rem);
  left: 0;
  z-index: 50;
  min-width: 100%;
  max-height: 18rem;
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, var(--vp-c-bg));
  box-shadow: var(--hp-shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1));
  overflow-y: auto;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    visibility 0.15s ease;
}

.tbp-select-content[data-state="open"] {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.tbp-select-item {
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, var(--vp-c-text-1));
  cursor: pointer;
}

.tbp-select-item:hover:not([aria-disabled="true"]) {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

.tbp-select-item[aria-selected="true"] {
  background: var(--hp-accent, #0369a1);
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-select-item[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

/* Combobox */
.tbp-combobox {
  position: relative;
  display: inline-block;
  width: 100%;
  max-width: 280px;
}

.tbp-combobox-input {
  display: block;
  width: 100%;
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, #0f172a);
  background: var(--hp-surface, #ffffff);
  border: 1px solid var(--hp-border-strong, #64748b);
  border-radius: var(--hp-radius, 6px);
  cursor: text;
}

.tbp-combobox-input:hover:not([disabled]):not([aria-disabled="true"]) {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-combobox-input:focus-visible {
  outline: 2px solid var(--hp-accent, #0369a1);
  outline-offset: 2px;
}

.tbp-combobox-input[aria-expanded="true"] {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-combobox-input[disabled],
.tbp-combobox-input[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

.tbp-combobox-input[data-placeholder] {
  color: var(--hp-text-secondary, #64748b);
}

.tbp-combobox-content {
  position: absolute;
  top: calc(100% + 0.25rem);
  left: 0;
  z-index: 50;
  min-width: 100%;
  max-height: 18rem;
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, #ffffff);
  box-shadow: var(--hp-shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1));
  overflow-y: auto;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    visibility 0.15s ease;
}

.tbp-combobox-content[data-state="open"] {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.tbp-combobox-option {
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, #0f172a);
  cursor: pointer;
}

.tbp-combobox-option:hover:not([aria-disabled="true"]) {
  background: var(--hp-bg-muted, #f1f5f9);
}

.tbp-combobox-option[aria-selected="true"] {
  background: var(--hp-accent, #0369a1);
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-combobox-option[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

/* Pin Input */
.tbp-pin {
  display: inline-flex;
  align-items: center;
  gap: var(--hp-space-2, 0.5rem);
}

.tbp-pin input[data-hp-pin-slot] {
  width: 2.75rem;
  height: 2.75rem;
  text-align: center;
  font-family: var(--vp-font-family-mono, monospace);
  font-size: 1.25rem;
  font-weight: 700;
  border: 2px solid var(--hp-border-strong, #cbd5e1);
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, #ffffff);
  color: var(--hp-text, #0f172a);
  box-sizing: border-box;
  outline: none;
  padding: 0;
  caret-color: var(--hp-accent, #0369a1);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.tbp-pin input[data-hp-pin-slot]::placeholder {
  color: var(--hp-text-secondary, #64748b);
  font-size: 1rem;
}

.tbp-pin input[data-hp-pin-slot]:hover:not(:disabled) {
  border-color: var(--hp-accent, #0369a1);
}

.tbp-pin input[data-hp-pin-slot]:focus {
  outline: none;
  border-color: var(--hp-accent, #0369a1);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--hp-accent, #0369a1) 20%, transparent);
}

.tbp-pin[data-state="complete"] input[data-hp-pin-slot] {
  border-color: var(--hp-color-success, #16a34a);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--hp-color-success, #16a34a) 20%, transparent);
}

.tbp-pin[aria-disabled="true"] input[data-hp-pin-slot] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

/* Tree View */
hp-tree.tbp-tree,
hp-tree-item.tbp-tree-item,
hp-tree-group.tbp-tree-group {
  display: block;
}

hp-tree-group.tbp-tree-group {
  display: none;
}

hp-tree-item.tbp-tree-item[data-state="open"] > hp-tree-group.tbp-tree-group,
hp-tree-item.tbp-tree-item[expanded]:not([data-state="closed"]) > hp-tree-group.tbp-tree-group {
  display: block;
}

.tbp-tree {
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius, 6px);
  padding: var(--hp-space-1, 0.25rem);
  background: var(--hp-surface, #ffffff);
  width: 220px;
}

.tbp-tree-item {
  padding: 0.3rem var(--hp-space-2, 0.5rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, #0f172a);
  border-radius: var(--hp-radius-sm, 4px);
  cursor: pointer;
  user-select: none;
  transition: background var(--hp-transition, 150ms ease);
}

.tbp-tree-item:hover:not([aria-disabled="true"]) {
  background: var(--hp-bg-muted, #f1f5f9);
}

.tbp-tree-item:focus-visible {
  outline: var(--hp-focus-outline-width, 2px) solid var(--hp-focus-outline-color, #2563eb);
  outline-offset: -2px;
}

.tbp-tree-item[aria-selected="true"] {
  background: var(--hp-bg-subtle, #f8fafc);
  color: var(--hp-accent, #0369a1);
  font-weight: var(--hp-font-weight-medium, 500);
}

.tbp-tree-item[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

.tbp-tree-item[aria-expanded]::before {
  content: "▶";
  display: inline-block;
  margin-right: 0.375rem;
  font-size: 0.55rem;
  transition: transform var(--hp-transition, 150ms ease);
  color: var(--hp-text-secondary, #64748b);
  vertical-align: middle;
}

.tbp-tree-item[aria-expanded="true"]::before {
  transform: rotate(90deg);
}

.tbp-tree-item[data-state="leaf"]::before {
  content: "•";
  display: inline-block;
  margin-right: 0.375rem;
  font-size: 0.65rem;
  color: var(--hp-text-secondary, #64748b);
  vertical-align: middle;
}

.tbp-tree-group {
  padding-left: var(--hp-space-3, 0.75rem);
  border-left: 1px solid var(--hp-border, #e2e8f0);
  margin-left: var(--hp-space-2, 0.5rem);
}

/* Tooltip */
/* Dropdown Menu */
.tbp-dropdown-menu {
  position: relative;
  display: inline-block;
}

.tbp-dropdown-menu-content {
  position: absolute;
  top: calc(100% + 0.25rem);
  left: 0;
  z-index: 50;
  min-width: 12rem;
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius, 6px);
  background: var(--hp-surface, #ffffff);
  box-shadow: var(--hp-shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1));
  padding: var(--hp-space-1, 0.25rem) 0;
  overflow-y: auto;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    visibility 0.15s ease;
}

.tbp-dropdown-menu-content[data-state="open"] {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.tbp-dropdown-menu-content hp-dropdown-menu-item {
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, #0f172a);
  cursor: pointer;
}

.tbp-dropdown-menu-content hp-dropdown-menu-item:hover:not([aria-disabled="true"]) {
  background: var(--hp-bg-muted, #f1f5f9);
}

.tbp-dropdown-menu-content hp-dropdown-menu-item[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

.tbp-dropdown-menu-content hp-dropdown-menu-separator {
  height: 1px;
  margin: var(--hp-space-1, 0.25rem) 0;
  background: var(--hp-border, #e2e8f0);
}

.tbp-dropdown-menu-content hp-dropdown-menu-label {
  padding: var(--hp-space-1, 0.25rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  color: var(--hp-text-secondary, #64748b);
  user-select: none;
}

/* Stepper */
hp-stepper.tbp-stepper {
  display: block;
  width: 100%;
}

.tbp-stepper {
  width: 100%;
}

hp-stepper-list.tbp-stepper-list {
  display: flex;
  align-items: flex-start;
  gap: 0;
}

.tbp-stepper-list {
  display: flex;
  align-items: flex-start;
  gap: 0;
  width: 100%;
  margin-bottom: var(--hp-space-4, 1rem);
}

hp-stepper-item.tbp-stepper-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  position: relative;
  gap: var(--hp-space-1, 0.25rem);
  cursor: pointer;
}

.tbp-stepper-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
  position: relative;
  gap: var(--hp-space-1, 0.25rem);
  cursor: pointer;
}

.tbp-stepper-item:not(:first-child)::before {
  content: "";
  position: absolute;
  top: 14px;
  right: 50%;
  left: -50%;
  height: 2px;
  background: var(--hp-border, #e2e8f0);
  z-index: 0;
}

.tbp-stepper-item[data-state="completed"]::before,
.tbp-stepper-item[data-state="active"]::before {
  background: var(--hp-accent, #0369a1);
}

.tbp-stepper-indicator {
  position: relative;
  z-index: 1;
  width: 28px;
  height: 28px;
  border-radius: var(--hp-radius-full, 9999px);
  border: 2px solid var(--hp-border-strong, #64748b);
  background: var(--hp-surface, #ffffff);
  color: var(--hp-text-secondary, #64748b);
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background var(--hp-transition, 150ms ease),
    border-color var(--hp-transition, 150ms ease),
    color var(--hp-transition, 150ms ease);
}

.tbp-stepper-item[data-state="active"] .tbp-stepper-indicator {
  border-color: var(--hp-accent, #0369a1);
  background: var(--hp-accent, #0369a1);
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-stepper-item[data-state="completed"] .tbp-stepper-indicator {
  border-color: var(--hp-accent, #0369a1);
  background: var(--hp-accent, #0369a1);
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-stepper-item[data-state="completed"] .tbp-stepper-indicator::after {
  content: "✓";
  font-size: 12px;
  color: var(--hp-accent-foreground, #ffffff);
}

.tbp-stepper-item[data-state="completed"] .tbp-stepper-indicator span {
  display: none;
}

.tbp-stepper-label {
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text-secondary, #64748b);
  text-align: center;
}

.tbp-stepper-item[data-state="active"] .tbp-stepper-label {
  color: var(--hp-accent, #0369a1);
  font-weight: var(--hp-font-weight-semibold, 600);
}

.tbp-stepper-item[data-state="completed"] .tbp-stepper-label {
  color: var(--hp-text, #0f172a);
}

.tbp-stepper-item[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

hp-stepper-panel.tbp-stepper-panel {
  display: block;
}

.tbp-stepper-panel {
  padding: var(--hp-space-3, 0.75rem) var(--hp-space-4, 1rem);
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius-md, 8px);
  background: var(--hp-surface, #ffffff);
  margin-bottom: var(--hp-space-3, 0.75rem);
}

hp-stepper-panel.tbp-stepper-panel[data-state="hidden"] {
  display: none;
}

.tbp-stepper-panel[data-state="hidden"] {
  display: none;
}

.tbp-stepper-panel-text {
  margin: 0;
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, #64748b);
}

.tbp-stepper-actions {
  display: flex;
  gap: var(--hp-space-2, 0.5rem);
  justify-content: flex-end;
}

hp-stepper-prev,
hp-stepper-next {
  display: inline-flex;
  align-items: center;
}

hp-stepper-prev[disabled],
hp-stepper-next[disabled] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

/* Context Menu */
.tbp-context-menu {
  position: relative;
  display: block;
}

.tbp-context-menu-trigger {
  display: block;
}

.tbp-context-menu-area {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.5rem 2rem;
  border: 2px dashed var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius, 0.5rem);
  cursor: context-menu;
  user-select: none;
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, #64748b);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.tbp-context-menu-area:hover {
  border-color: var(--hp-accent, #3b82f6);
  background: var(--hp-bg-muted, #f1f5f9);
}

hp-context-menu-trigger[data-state="open"] .tbp-context-menu-area {
  border-color: var(--hp-accent, #3b82f6);
  border-style: solid;
  background: var(--hp-bg-subtle, #e2e8f0);
}

.tbp-context-menu-content {
  position: absolute;
  z-index: 50;
  min-width: 12rem;
  background: var(--hp-surface, #fff);
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius, 0.5rem);
  box-shadow: var(--hp-shadow-lg, 0 8px 32px rgb(0 0 0 / 0.12), 0 2px 8px rgb(0 0 0 / 0.08));
  padding: var(--hp-space-1, 0.25rem) 0;
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s ease,
    visibility 0.15s ease;
}

.tbp-context-menu-content[data-state="open"] {
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

.tbp-context-menu-content hp-context-menu-item {
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, #0f172a);
  cursor: pointer;
}

.tbp-context-menu-content hp-context-menu-item:hover:not([aria-disabled="true"]) {
  background: var(--hp-bg-muted, #f1f5f9);
}

.tbp-context-menu-content hp-context-menu-item[aria-disabled="true"] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
}

.tbp-context-menu-content hp-context-menu-separator {
  height: 1px;
  margin: var(--hp-space-1, 0.25rem) 0;
  background: var(--hp-border, #e2e8f0);
}

.tbp-context-menu-content hp-context-menu-label {
  padding: var(--hp-space-1, 0.25rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  color: var(--hp-text-secondary, #64748b);
  user-select: none;
}

/* Tooltip */
.tbp-tooltip-wrap {
  display: inline-block;
  position: relative;
}

.tbp-tooltip-floating {
  background: var(--hp-text, var(--vp-c-text-1));
  color: var(--hp-surface, var(--vp-c-bg));
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-family: var(--vp-font-family-base);
  padding: var(--hp-space-1, 0.25rem) var(--hp-space-2, 0.5rem);
  border-radius: var(--hp-radius-sm, 4px);
  box-shadow: var(--hp-shadow-md, 0 4px 6px -1px rgb(0 0 0 / 0.1));
  white-space: nowrap;
  pointer-events: none;
}

/* Popover */
.tbp-popover-host {
  display: inline-block;
  position: relative;
}

.tbp-popover-content {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 50;
  min-width: 200px;
  background: var(--hp-surface, #ffffff);
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius-md, 8px);
  box-shadow: var(--hp-shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1));
  padding: var(--hp-space-3, 0.75rem);
  display: flex;
  flex-direction: column;
  gap: var(--hp-space-2, 0.5rem);
}

.tbp-popover-text {
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, #64748b);
  margin: 0;
}

/* Drawer (overlay Vue) */
.tbp-drawer-overlay {
  position: fixed;
  inset: 0;
  background: var(--hp-backdrop-bg, rgb(0 0 0 / 0.5));
  z-index: 1000;
}

.tbp-drawer-panel {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 300px;
  z-index: 1001;
  background: var(--hp-surface, #ffffff);
  border-right: 1px solid var(--hp-border, #e2e8f0);
  box-shadow: var(--hp-shadow-lg, 4px 0 24px rgb(0 0 0 / 0.15));
  display: flex;
  flex-direction: column;
  color: var(--hp-text, #0f172a);
}

.tbp-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--hp-space-4, 1rem) var(--hp-space-5, 1.25rem);
  border-bottom: 1px solid var(--hp-border, #e2e8f0);
}

.tbp-drawer-title {
  margin: 0;
  font-size: var(--hp-font-size-lg, 1.125rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  color: var(--hp-text, #0f172a);
  border: none;
  padding: 0;
}

.tbp-drawer-close {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.25rem;
  color: var(--hp-text-secondary, #64748b);
  padding: 4px 8px;
  border-radius: var(--hp-radius, 6px);
  line-height: 1;
  transition: background var(--hp-duration, 150ms);
}

.tbp-drawer-close:hover {
  background: var(--hp-surface-hover, #f1f5f9);
}

.tbp-drawer-body {
  padding: var(--hp-space-4, 1rem) var(--hp-space-5, 1.25rem);
  flex: 1;
  overflow-y: auto;
}

/* Diálogo (overlay Vue) */
.tbp-dialog-overlay {
  position: fixed;
  inset: 0;
  background: var(--hp-backdrop-bg, rgb(0 0 0 / 0.5));
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tbp-dialog-content {
  position: relative;
  z-index: 1001;
  background: var(--hp-surface, #ffffff);
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius-lg, 12px);
  box-shadow: var(--hp-shadow-lg, 0 10px 15px -3px rgb(0 0 0 / 0.1));
  padding: var(--hp-space-4, 1rem);
  width: 90%;
  max-width: 400px;
  color: var(--hp-text, #0f172a);
}

.tbp-dialog-title {
  font-size: var(--hp-font-size-lg, 1.125rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  color: var(--hp-text, #0f172a);
  margin: 0 0 var(--hp-space-2, 0.5rem);
  border: none;
  padding: 0;
}

.tbp-dialog-title--danger {
  color: var(--hp-text-error, #dc2626);
}

.tbp-dialog-body {
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text-secondary, #64748b);
  margin: 0 0 var(--hp-space-4, 1rem);
  line-height: 1.6;
}

.tbp-dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--hp-space-2, 0.5rem);
}

/* Badge */
.tbp-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--hp-radius-full, 9999px);
  font-family: inherit;
  font-size: var(--hp-font-size-xs, 0.75rem);
  font-weight: var(--hp-font-weight-semibold, 600);
  line-height: 1;
  white-space: nowrap;
  padding: 0.25rem 0.625rem;
  border: 1px solid transparent;
  box-sizing: border-box;
  vertical-align: middle;
}

.tbp-badge[data-size="sm"] {
  font-size: 0.6875rem;
  padding: 0.125rem 0.5rem;
}

.tbp-badge[data-size="lg"] {
  font-size: var(--hp-font-size-sm, 0.875rem);
  padding: 0.375rem 0.75rem;
}

.tbp-badge--default {
  background-color: var(--hp-bg-muted, #f1f5f9);
  color: var(--hp-text-secondary, #64748b);
  border-color: var(--hp-border, #e2e8f0);
}

.tbp-badge--success {
  background-color: var(--hp-color-success-bg, #f0fdf4);
  color: var(--hp-color-success, #16a34a);
  border-color: var(--hp-color-success-border, #bbf7d0);
}

.tbp-badge--warning {
  background-color: var(--hp-color-warning-bg, #fffbeb);
  color: var(--hp-color-warning, #d97706);
  border-color: var(--hp-color-warning-border, #fde68a);
}

.tbp-badge--danger {
  background-color: var(--hp-color-danger-bg, #fef2f2);
  color: var(--hp-color-danger, #dc2626);
  border-color: var(--hp-color-danger-border, #fecaca);
}

.tbp-badge--info {
  background-color: var(--hp-color-info-bg, #eff6ff);
  color: var(--hp-color-info, #2563eb);
  border-color: var(--hp-color-info-border, #bfdbfe);
}

/* Slider */
.tbp-slider {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  width: 100%;
  touch-action: none;
  user-select: none;
  cursor: default;
}

.tbp-slider-vert {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 0.375rem;
  width: fit-content;
  touch-action: none;
  user-select: none;
  cursor: default;
}

.tbp-slider [data-hp-slider-header],
.tbp-slider-vert [data-hp-slider-header] {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.8rem;
  font-weight: 500;
}

.tbp-slider [data-hp-slider-label],
.tbp-slider-vert [data-hp-slider-label] {
  color: var(--hp-text, #0f172a);
}

.tbp-slider [data-hp-slider-output],
.tbp-slider-vert [data-hp-slider-output] {
  color: var(--hp-text-muted, #64748b);
  font-variant-numeric: tabular-nums;
}

.tbp-slider [data-hp-slider-rail] {
  position: relative;
  height: var(--hp-slider-thumb-size, 18px);
  width: 100%;
}

.tbp-slider-vert [data-hp-slider-rail] {
  position: relative;
  width: var(--hp-slider-thumb-size, 18px);
  height: 100px;
}

.tbp-slider [data-hp-slider-track],
.tbp-slider-vert [data-hp-slider-track] {
  position: absolute;
  background-color: var(--hp-bg-muted, #f1f5f9);
  border: 1px solid var(--hp-border, #e2e8f0);
  border-radius: var(--hp-radius-full, 9999px);
  cursor: pointer;
  box-sizing: border-box;
}

.tbp-slider [data-hp-slider-track] {
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  height: var(--hp-slider-track-height, 6px);
  overflow: hidden;
}

.tbp-slider-vert [data-hp-slider-track] {
  left: 50%;
  right: auto;
  top: 0;
  bottom: 0;
  width: var(--hp-slider-track-height, 6px);
  height: auto;
  transform: translateX(-50%);
  overflow: visible;
}

.tbp-slider [data-hp-slider-range],
.tbp-slider-vert [data-hp-slider-range] {
  position: absolute;
  background-color: var(--hp-accent, #0369a1);
  border-radius: inherit;
}

.tbp-slider [data-hp-slider-range] {
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--hp-slider-percentage, 0%);
}

.tbp-slider-vert [data-hp-slider-range] {
  left: 0;
  right: 0;
  top: auto;
  bottom: 0;
  width: auto;
  height: var(--hp-slider-percentage, 0%);
}

.tbp-slider [data-hp-slider-thumb],
.tbp-slider-vert [data-hp-slider-thumb] {
  position: absolute;
  width: var(--hp-slider-thumb-size, 18px);
  height: var(--hp-slider-thumb-size, 18px);
  border-radius: 50%;
  background-color: var(--hp-accent, #0369a1);
  border: 2px solid var(--hp-surface, #ffffff);
  box-shadow: var(--hp-shadow, 0 1px 3px 0 rgb(0 0 0 / 0.1));
  cursor: grab;
  z-index: 1;
  box-sizing: border-box;
}

.tbp-slider [data-hp-slider-thumb] {
  top: 50%;
  left: var(--hp-slider-percentage, 0%);
  transform: translate(-50%, -50%);
}

.tbp-slider-vert [data-hp-slider-thumb] {
  top: auto;
  left: 50%;
  bottom: var(--hp-slider-percentage, 0%);
  transform: translate(-50%, 50%);
}

.tbp-slider[data-disabled] [data-hp-slider-track],
.tbp-slider[data-disabled] [data-hp-slider-thumb] {
  opacity: var(--hp-opacity-disabled, 0.5);
  cursor: not-allowed;
  pointer-events: none;
}

.tbp-slider[data-disabled] [data-hp-slider-range] {
  background-color: var(--hp-text-disabled, #94a3b8);
}

@media (prefers-reduced-motion: reduce) {
  .tbp-btn,
  .tbp-checkbox,
  .tbp-switch,
  .tbp-switch::after,
  .tbp-tab,
  .tbp-toggle,
  .tbp-accordion-trigger,
  .tbp-collapsible-trigger,
  .tbp-accordion-icon,
  .tbp-input,
  .tb-btn,
  .tbp-nav-trigger,
  .tbp-nav-indicator {
    transition: none;
  }
}

/* --- Navigation Menu (tbp) --- */
hp-navigation-menu.tbp-nav-menu {
  position: relative;
}

.tbp-nav-list {
  display: flex !important;
  flex-direction: row;
  align-items: center;
  gap: var(--hp-space-1, 0.25rem);
  list-style: none !important;
  padding: 0 !important;
  margin: 0 !important;
}

.tbp-nav-item {
  position: relative;
}

hp-navigation-menu-trigger.tbp-nav-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-family: inherit;
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--hp-radius, 6px);
  cursor: pointer;
  transition: background-color var(--hp-transition, 150ms);
}

hp-navigation-menu-trigger.tbp-nav-trigger:hover {
  background-color: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

hp-navigation-menu-trigger.tbp-nav-trigger[aria-expanded="true"] {
  background-color: color-mix(in srgb, var(--hp-accent, #0369a1) 12%, transparent);
  color: var(--hp-accent, #0369a1);
}

hp-navigation-menu-content.tbp-nav-content {
  background-color: var(--hp-surface, Canvas);
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius-md, 8px);
  box-shadow: var(--hp-shadow-lg, 0 8px 24px rgb(0 0 0 / 0.1));
  padding: var(--hp-space-2, 0.5rem);
  min-width: 160px;
}

.tbp-nav-panel-item {
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  color: var(--hp-text, var(--vp-c-text-1));
  border-radius: var(--hp-radius, 6px);
  cursor: pointer;
  transition: background-color var(--hp-transition, 150ms);
}

.tbp-nav-panel-item:hover {
  background-color: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

hp-navigation-menu-link.tbp-nav-link {
  display: inline-flex;
  padding: var(--hp-space-2, 0.5rem) var(--hp-space-3, 0.75rem);
  font-size: var(--hp-font-size-sm, 0.875rem);
  font-weight: var(--hp-font-weight-medium, 500);
  color: var(--hp-text, var(--vp-c-text-1));
  border-radius: var(--hp-radius, 6px);
  cursor: pointer;
  text-decoration: none;
  transition: background-color var(--hp-transition, 150ms);
}

hp-navigation-menu-link.tbp-nav-link:hover {
  background-color: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

hp-navigation-menu-link.tbp-nav-link[data-active] {
  color: var(--hp-accent, #0369a1);
  text-decoration: underline;
  text-underline-offset: 3px;
}

hp-navigation-menu-indicator.tbp-nav-indicator {
  position: absolute;
  bottom: 0;
  height: 2px;
  background: var(--hp-accent, #0369a1);
  border-radius: 1px;
  pointer-events: none;
  transition:
    left var(--hp-transition, 150ms),
    width var(--hp-transition, 150ms);
}

hp-toolbar.tbp-toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background: var(--hp-surface-raised, var(--vp-c-bg-elv));
  border: 1px solid var(--hp-border, var(--vp-c-divider));
  border-radius: var(--hp-radius, 6px);
}

.tbp-toolbar-btn {
  padding: 4px 10px;
  border: none;
  border-radius: calc(var(--hp-radius, 6px) - 2px);
  background: transparent;
  color: var(--hp-fg, var(--vp-c-text-1));
  font-size: 13px;
  cursor: pointer;
}

.tbp-toolbar-btn:hover {
  background: var(--hp-bg-muted, var(--vp-c-bg-mute));
}

.tbp-toolbar-btn:focus-visible {
  outline: 2px solid var(--hp-accent, #0369a1);
  outline-offset: 1px;
}

.tbp-toolbar-sep {
  width: 1px;
  height: 20px;
  border: none;
  background: var(--hp-border, var(--vp-c-divider));
  margin: 0 4px;
  flex-shrink: 0;
}
</style>
