# Guía para Agentes de IA en `headless-primitives`

¡Hola, compañero agente IA (Gemini, Claude, Cursor, o cualquier otro)! Al escribir, sugerir o modificar código en este repositorio, DEBES seguir estrictamente las siguientes reglas arquitectónicas y de diseño.

## 1. Base Tecnológica: Lit 3 + HeadlessElement

> **Actualización (ADR 0010, ADR 0011):** El proyecto migró de Vanilla JS puro a **Lit 3** como base para todos los componentes. La clase `HeadlessElement` (en `@headless-primitives/utils`) extiende `LitElement` con Light DOM garantizado y es la única base permitida para nuevos componentes.

- **Todos los componentes extienden `HeadlessElement`**, no `HTMLElement` directamente.
- **Usa `@customElement("hp-nombre")`** del decorador de `@headless-primitives/utils` para registrar el elemento. Este decorador incluye el guard de SSR y la verificación de duplicados — no uses `customElements.define()` manualmente.
- **Usa `@property()` de `lit/decorators.js`** para propiedades reactivas observadas desde atributos HTML.
- **Usa `this.emit("nombre", detail?)`** de `HeadlessElement` para emitir eventos. El prefijo `hp-` se añade automáticamente. No uses `new CustomEvent(...)` directamente.
- **Usa `this.hpId`** para IDs únicos por instancia (basado en `uuid`). No uses `Math.random()`.
- **Escribe `data-hp-component` antes que el `tabindex` por defecto** del componente, y no escribas el `tabindex` de una parte antes de que esta se conecte. `hp-toolbar` distingue por ese orden el `tabindex` propio de un componente del que eligió el autor. Lo comprueba `packages/vanilla/utils/src/tabindex-order.test.ts`.
- **Sin frameworks de UI:** React, Vue, Svelte, Angular, Astro siguen prohibidos en el código fuente de los primitivos.

### Patrón de un componente nuevo

```typescript
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-mi-componente")
export class HeadlessMiComponente extends HeadlessElement {
  private _disabled = false;

  @property({ type: Boolean, reflect: true })
  get disabled(): boolean {
    return this._disabled;
  }
  set disabled(v: boolean) {
    this._disabled = v;
    this._sync();
  }

  connectedCallback() {
    super.connectedCallback(); // SIEMPRE llamar super primero
    this.setAttribute("data-hp-component", "mi-componente");
    this._sync();
    requestAnimationFrame(() => this._sync()); // para SSR/VitePress
  }

  disconnectedCallback() {
    super.disconnectedCallback(); // SIEMPRE llamar super
  }

  private _sync() {
    // Actualiza atributos ARIA y data-state síncronamente
  }
}
```

### Patrón `@property` + setter + `_sync()` (ADR 0011)

happy-dom (entorno de test) no ejecuta el ciclo async de Lit. Para propiedades que deben actualizar el DOM síncronamente, usa setter explícito:

```typescript
private _value: number | null = null;

@property({ type: Number })
get value(): number | null { return this._value; }
set value(v: number | null) {
  this._value = v;
  this._sync(); // DOM se actualiza síncronamente
}
```

**No uses `updated()` ni `willUpdate()`** para sincronizar atributos ARIA o `data-state` — no corren en happy-dom.

**Usa un campo de clase solo si la propiedad no toca el DOM** (`@property() showDelay = 300`). El campo pasa por el accessor de Lit, pero Lit refleja el atributo de forma asíncrona y nada llama a `_sync()`. Si el valor afecta a ARIA, a `data-state` o a otro elemento, usa getter/setter: React 19 y Vue asignan propiedades, también después de montar.

- **No cambies `useDefineForClassFields: false`** en `tsconfig.base.json`. Con `true`, cada campo tapa el accessor de Lit y asignar la propiedad no tiene efecto. Un test de `utils` lo comprueba en todos los paquetes.
- **Con `reflect: true`, añade `useDefault: true`** si el valor inicial no es `false` ni `null`, tanto en campos como en getter/setter. Sin él, Lit escribe el valor por defecto como atributo (`value=""`).
- **Un setter de texto acepta `null` y `undefined`** (`this._value = v ?? ""`): React y Vue los asignan para vaciar una propiedad, y el DOM los escribiría como texto.
- **No escribas el `disabled` de un grupo en el `disabled` propio del ítem**: guarda el heredado aparte. Al habilitar el grupo, un ítem deshabilitado por el consumidor sigue deshabilitado.
- **Al leer `value` o `disabled` de otro elemento, usa la propiedad** y deja el atributo como alternativa: el atributo llega más tarde.

### Imports relativos

Todo import o export relativo dentro de `src/` lleva la extensión `.js` (por ejemplo `./types.js`). Sin ella, los `.d.ts` publicados no funcionan con `moduleResolution` `node16`/`nodenext`; el build falla con `TS2835`.

### `index.ts` — solo re-exportaciones

```typescript
// CORRECTO — @customElement ya registró el elemento
export { HeadlessMiComponente } from "./mi-componente.js";

// INCORRECTO — no hagas esto
if (typeof window !== "undefined") {
  customElements.define("hp-mi-componente", HeadlessMiComponente);
}
```

### Tests — importar desde `index.ts`

```typescript
// CORRECTO
import "./index.js"; // activa el decorador @customElement
import type { HeadlessMiComponente } from "./mi-componente.js";

// INCORRECTO
import { HeadlessMiComponente } from "./mi-componente.js";
if (!customElements.get("hp-mi-componente")) customElements.define(...);
```

---

## 2. Web Components y API Headless

- **Contenido como hijos, sin `<slot>`:** El contenido son los hijos que escribe el consumidor, y se quedan donde los puso. No definas `render()` ni añadas `<slot>`: el componente renderiza sobre sí mismo (Light DOM), así que un `<slot>` pasa a ser un hijo más, no proyecta nada y, dentro del shadow root de otro componente, se queda con el contenido de los slots de ese root ([#163](https://github.com/DavidCast27/headless-primitives/issues/163)). El test `packages/vanilla/utils/src/light-dom-render.test.ts` falla si un elemento registrado renderiza un `<slot>`. No uses patrones de props similares a React.
- **Visibilidad via `data-state`:** Controla visibilidad con `data-state="open|closed"` + CSS. Nunca con `style.display`, `style.visibility`, `style.opacity` o `style.zIndex` para visibilidad.
- **Inline styles permitidos solo para valores de posicionamiento calculados:** las coordenadas (`style.top`, `style.left` en un popover; `style.top/left/transform` para centrar un dialog) y lo que un panel necesita para caber donde se coloca: `max-width`, `max-height`, `right` y `margin-right` (los escribe `Positioner`, también en los menús de `MenuController`). Los que no son coordenadas se quitan al cerrar y se restaura el valor inline que tenía la página. Nunca para mostrar, ocultar o dar apariencia.

---

## 3. Filosofía 100% "Headless"

- **Sin Estilos visuales:** No introduzcas colores, bordes, sombras ni clases de utilidad (Tailwind) en los componentes.
- `base.css` es solo estructural: fondo, color, borde, radio y sombra de los paneles van en `packages/vanilla/styles/src/`.
- Solo son válidos estilos de **comportamiento funcional** (posicionamiento de overlay, layout de container).
- El consumidor aplica sus propios estilos via `data-state`, `data-hp-*` y atributos ARIA.

---

## 4. Accesibilidad (a11y) ante todo

- Añade y manipula correctamente los atributos `aria-*` según los estándares W3C.
- Agrega atributos `role` apropiados.
- Implementa manejo estricto del foco (Focus Management) en modales, popovers y menús.
- Implementa navegación completa por teclado (Tab, Esc, Enter, Espacio, flechas).

---

## 5. Diseño de API y Estado

- Los componentes se controlan mediante **atributos HTML** (`@property` con `reflect: true`) y **propiedades/métodos JS**.
- Prefijo `hp-` para etiquetas de custom elements: `<hp-dialog>`, `<hp-popover>`, etc.
- Prefijo `hp-` para eventos personalizados: `hp-change`, `hp-open`, `hp-close`, `hp-dismiss`.
- Emite eventos con `this.emit("nombre", detail)` — nunca con `new CustomEvent("hp-nombre", ...)`.
- Los eventos `hp-*` hacen bubbling: un contenedor que escucha `hp-close` o `hp-change` debe ignorar los que vienen de componentes anidados ([#83](https://github.com/DavidCast27/headless-primitives/issues/83)).
- **Formularios:** un componente que guarda un valor que un formulario puede enviar extiende `FormAssociatedElement` (`ElementInternals`). Nunca crea un `<input type="hidden">`. `hp-select` y `hp-color-picker` todavía lo hacen: no los copies ([ADR 0016](docs/adr/0016-form-participation-element-internals.md)).

---

## 6. Documentación y Registro de Decisiones (ADR)

- **Architecture Decision Records:** Cada decisión de diseño profundo, arquitectura o cambio tecnológico importante **DEBE** documentarse en `docs/adr/` con el formato `[numero-secuencial]-[nombre-decision].md`.
- **Documentación del Componente:** Cada componente nuevo **DEBE** tener su página en `apps/docs/components/[nombre].md` siguiendo el **Estándar Premium v2** ([ADR 0012](docs/adr/0012-premium-documentation-template-v2.md)):
  - **Identidad**: Badge "Nuevo" y guía de instalación con bloque multi-gestor (pnpm...).
  - **Features**: Lista rápida destacando teclado, accesibilidad, etc.
  - **Demos y Code Flavors**: Demo principal y código CSS/Tailwind.
  - **Anatomía**: Snippet único en bloque de HTML con el árbol de etiquetas `hp-*`.
  - **API Reference**: Una subsección `### \`hp-parte\`` por cada custom element.
  - **Accesibilidad**: Tabla interactiva de teclas.

---

## 7. Playground-Driven Development

Ningún primitivo puede darse por concluido sin integrarse al `apps/playground` ([ADR 0007](docs/adr/0007-modular-playground-architecture.md)):

1. Registrar como dependencia en `apps/playground/package.json`.
2. Crear `apps/playground/src/demos/[nombre].demo.ts`.
3. Añadir el CSS de la demo:
   - **Si las demos del playground y de la documentación usan el mismo CSS**, compartir el archivo: una sola copia en `apps/docs/.vitepress/theme/component-styles/[nombre].css`, importada en la demo con `import "@demo-styles/[nombre].css"`. No crear una copia en el playground.
   - **Si el CSS es distinto**, un archivo por app: el del playground va en `apps/playground/src/styles/[nombre].css` y se importa con `import "../styles/[nombre].css"`.
4. Registrar en el objeto `ROUTES` de `apps/playground/src/main.ts`.
5. Añadir botón de navegación en `apps/playground/index.html`.

---

## 8. Calidad de Código

- **Linting:** Usamos **Oxlint** (no ESLint). Configuración en `.oxlintrc.json`.
- **Formatting:** Usamos **Oxfmt** (no Prettier). Ejecuta `pnpm run format` antes de hacer commit.
- **Testing:** Todo componente **DEBE** tener `[nombre].test.ts` con Vitest + happy-dom cubriendo: atributos ARIA, estados disabled, interacción con teclado y eventos custom.
- **Tests en un navegador:** `tests/browser` prueba con Playwright los paquetes ya construidos, en un Chromium real. Usa ese lugar para lo que happy-dom no puede comprobar: foco, teclado y ratón reales, layout o transiciones. Ejecuta `pnpm build` antes de `pnpm test:browser`. En la máquina de un desarrollador no ejecutes `playwright install`: indica un Chromium instalado en la variable `HP_CHROMIUM` ([CONTRIBUTING.md](CONTRIBUTING.md#tests-en-un-navegador)).
- **Componente nuevo en `tests/browser`:** añádelo a `subjects/layers.ts`. Si se abre sobre la página, va en `layers` y tiene que cumplir las reglas de cierre de los demás; si no, en `notLayers` con el motivo. Uno que se abre sobre la página va además en `subjects/panels.ts`: en `panels` si su posición se calcula con código, y entonces tiene que cumplir las reglas de `placement.spec.ts`, o en `notPanels` con el motivo. Todo paquete va también en `subjects/lists.ts`: en `lists` si las flechas recorren sus items, y entonces tiene que cumplir las reglas de teclado de `navigation.spec.ts`, o en `notLists` con el motivo. Si un cambio tuyo arregla algo de `known-failures.ts`, borra su línea en el mismo PR. Nunca añadas una línea para algo que antes funcionaba. Los Pull Requests solo usan Chromium: lo que es distinto en Firefox o WebKit está en `known-failures-by-browser.ts` y lo comprueba un workflow semanal ([CONTRIBUTING.md](CONTRIBUTING.md#firefox-y-webkit)).
- **Partes de un componente nuevo:** añádelo también a `tests/browser/subjects/parts.ts`: en `parts` con su HTML y lo que hace el usuario, o en `noParts` con el motivo. Tiene que funcionar si sus partes llegan tarde o se reemplazan, y después de moverlo, copiarlo, anidarlo o quitarlo y volver a añadirlo. Lo que falla hoy está en `known-failures-parts.ts`.
- **Commits:** Seguimos **Conventional Commits** (`feat:`, `fix:`, `chore:`, `docs:`). Commitlint los valida automáticamente.

---

## 9. Estructura de un Nuevo Componente

```
packages/vanilla/mi-componente/
├── package.json          # name: @headless-primitives/mi-componente
│                         # dependencies: @headless-primitives/utils, lit
│                         # peerDependencies: lit
├── tsconfig.json         # extends: ../../../tsconfig.base.json
├── tsconfig.build.json   # Emisión de declaraciones (nodenext), usado por build
├── vite.config.ts        # libraryConfig() de scripts/vite-library.mjs + happy-dom test env
└── src/
    ├── mi-componente.ts  # Implementación con HeadlessElement + @customElement
    ├── mi-componente.test.ts  # Tests (import "./index.js", type-only imports)
    ├── types.ts          # Interfaces y tipos (si aplica)
    └── index.ts          # Solo re-exportaciones (sin customElements.define)
```

**`package.json` mínimo:** no declares `vite`, `vitest`, `happy-dom` ni `typescript`. Todos los paquetes usan las versiones de la raíz, y `pnpm check:packages` rechaza uno que las declare.

```json
{
  "dependencies": {
    "@headless-primitives/utils": "workspace:*",
    "lit": "^3.3.2"
  },
  "peerDependencies": {
    "lit": "^3.3.2"
  }
}
```

### Build: dos archivos por paquete

Copia `vite.config.ts`, el script `build` y el bloque `exports` de un paquete existente, y cambia el segundo argumento de `libraryConfig()`: es el nombre global del UMD, `HeadlessPrimitives` más el nombre del paquete en PascalCase (`HeadlessPrimitivesAlertDialog` para `alert-dialog`). El build ejecuta Vite dos veces, porque los dos archivos publicados necesitan lo contrario:

- `dist/index.js` (ES module) **no incluye** `lit` ni los otros paquetes `@headless-primitives/*`: los importa. Así una app puede tener una sola copia de Lit y de `utils`, y el paquete se puede importar en Node sin DOM ([#225](https://github.com/DavidCast27/headless-primitives/issues/225)). Todo lo que ese archivo importa debe estar en `dependencies`.
- `dist/index.umd.cjs` (UMD) **incluye todo**: es el archivo que carga una etiqueta `<script>`, donde nadie resuelve imports.

`pnpm check:packages` falla si un paquete no cumple alguna de las dos reglas, tiene otro nombre global o no se puede importar en Node. Para la primera lee los imports de `src/`: si importas un paquete solo por sus tipos, usa `import type`. Importar es lo único soportado en el servidor: los componentes no se renderizan allí.

---

## 10. Lecciones Aprendidas: Compatibilidad con VitePress

### Inicialización del componente raíz

Llama `_sync()` síncronamente en `connectedCallback` **y** en un `requestAnimationFrame` para cubrir el caso SSR/VitePress donde los hijos pueden llegar después del padre:

```typescript
connectedCallback() {
  super.connectedCallback();
  this._sync();
  requestAnimationFrame(() => this._sync());
}
```

**Nunca uses** `Promise.resolve().then()` — en VitePress/Vue la hydration puede no ejecutar la microtask en el momento correcto.

### Nombres de atributos

- Usa atributos simples: `value`, `open`, `selected`.
- Evita `default-value` — VitePress puede ignorar atributos desconocidos durante SSR.

### Visibilidad de paneles/contenido

Usa `data-state` + CSS, nunca el atributo nativo `hidden`:

```css
hp-tab-panel[data-state="unselected"] {
  display: none;
}
```

### El atributo `hidden` en el elemento del consumidor

Lo anterior se refiere a la visibilidad que gestiona el componente. El consumidor sí puede poner `hidden` en cualquier elemento `hp-*`, y `base.css` lo respeta con una sola regla compartida, `:where(...)[hidden]`, que enumera todos los elementos de la librería.

**Al crear un componente, añade cada una de sus etiquetas a esa lista.** El test `packages/vanilla/utils/src/hidden.test.ts` falla si un elemento registrado no está en ella. No escribas una regla `[hidden]` propia por componente.

### Demos en Markdown de VitePress

- Sin líneas en blanco entre elementos custom dentro de `<div class="hp-demo-card">`.
- Contenido en una sola línea cuando sea posible.
- Usa variables CSS de VitePress: `--vp-c-divider`, `--vp-c-brand-1`, etc.
- Los estilos de la demo van en `apps/docs/.vitepress/theme/component-styles/[nombre].css`, importado desde su `index.css`. No uses bloques `<style>` en el `.md`. Si el encabezado del archivo dice que es compartido, el playground también lo usa: revisa las dos demos al cambiarlo y usa tokens `--hp-*`, o dale un valor de respaldo a cada `--vp-*`, que allí no existe.
- Esos archivos se cargan en todas las páginas: limita cada selector a una clase propia de la demo.

### Configuración de VitePress

El archivo `apps/docs/.vitepress/config.ts` debe tener:

```typescript
export default defineConfig({
  vue: {
    template: {
      compilerOptions: {
        isCustomElement: (tag) => tag.startsWith("hp-"),
      },
    },
  },
});
```

---

## ADRs de referencia

| ADR                                                           | Decisión                                           |
| ------------------------------------------------------------- | -------------------------------------------------- |
| [0001](docs/adr/0001-vanilla-vs-lit.md)                       | Contexto histórico: por qué se empezó con Vanilla  |
| [0002](docs/adr/0002-light-dom-vs-shadow-dom.md)              | Light DOM sobre Shadow DOM                         |
| [0010](docs/adr/0010-headlesselement-lit-migration.md)        | Migración completa a HeadlessElement + Lit         |
| [0011](docs/adr/0011-uuid-uid-and-property-sync-pattern.md)   | UUID para IDs y patrón @property + \_sync()        |
| [0016](docs/adr/0016-form-participation-element-internals.md) | Formularios con ElementInternals, sin input oculto |
| [0017](docs/adr/0017-shared-layers.md)                        | Un orden compartido para lo que se abre encima     |
