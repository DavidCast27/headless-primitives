# Workflow: Crear un Nuevo Componente (Standard Lit 3)

Este documento es el orquestador principal para añadir un nuevo primitivo al monorepo. Sigue estos pasos para garantizar consistencia técnica y de diseño.

> Ver workflows especializados:
>
> - [Estándares de Estilo](./styling-standards.md) — Capas `base.css` y `@headless-primitives/styles`.
> - [Estándar de Documentación](./documentation-standard.md) — VitePress Premium.

## 0. Etapa de Referencia (Gold Standards)

Antes de escribir una sola línea de código, revisa estos componentes como referencia absoluta de la arquitectura actual:

- **`packages/vanilla/button`**: Componente simple, manejo de `disabled`, eventos básicos.
- **`packages/vanilla/accordion`**: Componentes compuestos (Padre > Item > Trigger/Content), navegación por teclado compleja, `@property` + `_sync()`.
- **`packages/vanilla/dialog`**: Overlays, backdrops, focus trap, `hp-dialog-close` como sub-elemento de acción.
- **`packages/vanilla/progress`**: Patrón `@property` + setter + `_sync()` para propiedades que actualizan el DOM síncronamente.

---

## 1. Scaffolding del Paquete

Crea la estructura base en `packages/vanilla/<nombre>/src/`.

```bash
mkdir -p packages/vanilla/<nombre>/src
```

### `package.json`

```json
{
  "name": "@headless-primitives/<nombre>",
  "version": "0.1.0",
  "description": "Headless <nombre> primitive",
  "type": "module",
  "main": "dist/index.js",
  "module": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "import": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      },
      "require": {
        "types": "./dist/index.d.cts",
        "module-sync": "./dist/index.js",
        "default": "./dist/index.umd.cjs"
      }
    }
  },
  "files": ["dist"],
  "sideEffects": true,
  "publishConfig": { "access": "public" },
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/DavidCast27/headless-primitives.git"
  },
  "homepage": "https://davidcast27.github.io/headless-primitives/",
  "bugs": { "url": "https://github.com/DavidCast27/headless-primitives/issues" },
  "scripts": {
    "build": "vite build && vite build --mode umd && tsc -p tsconfig.build.json && node ../../../scripts/emit-cjs-declarations.mjs",
    "test": "vitest run",
    "test:coverage": "vitest run --coverage",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "@headless-primitives/utils": "workspace:*",
    "lit": "^3.3.2"
  },
  "peerDependencies": {
    "lit": "^3.3.2"
  }
}
```

**Nota:** no declares `vite`, `vitest`, `happy-dom` ni `typescript` en el paquete. Las versiones están en el `package.json` de la raíz y son las mismas para todos los paquetes. `pnpm check:packages` rechaza un paquete que las declare.

**Nota:** `sideEffects` debe ser `true` en los componentes: importar el paquete registra el custom element, y con `false` los bundlers pueden eliminar `import "@headless-primitives/<nombre>"`.

**Nota:** `import` y `require` llevan cada uno su código y sus declaraciones. TypeScript deduce el formato de una declaración por su extensión: los `.d.ts` describen el módulo ES y los `.d.cts`, que `build` genera con `scripts/emit-cjs-declarations.mjs`, describen el bundle UMD. No apuntes `require.types` a un `.d.ts` (error `TS1471` con `node16`), ni uses una condición `types` fuera de `import` y `require`: Node la ignora, y sin `require` el paquete no carga con `require()`. `pnpm check:packages` rechaza ambos casos.

**Nota:** `require["module-sync"]` apunta al mismo archivo que `import`. Node lo usa desde la versión 22.12, y en la línea 20 desde la 20.19, que cargan módulos ES con `require()`: así `require()` funciona en Node sin DOM y devuelve las mismas clases que `import`. El bundle UMD de `default` incluye la versión de Lit para navegador y necesita un DOM; lo siguen usando los entornos que no cargan módulos ES con `require()`. Va antes de `default`, porque las condiciones se evalúan en orden.

**Nota:** un `.d.cts` no puede cargar un paquete externo que sea módulo ES, como `lit`; solo puede leer sus tipos. Por eso `build` falla, y explica cómo reescribir el código, si un archivo de `src/` reexporta valores de un paquete externo (`export { html } from "lit"`), lo importa solo por sus efectos (`import "lit"`) o le añade tipos (`declare module "lit"`).

### `tsconfig.json`

Usado por el editor y por `pnpm typecheck`; incluye los tests.

```json
{
  "extends": "../../../tsconfig.base.json",
  "include": ["src"]
}
```

### `tsconfig.build.json`

Usado solo por `build` para emitir las declaraciones.

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "outDir": "./dist",
    "rootDir": "./src",
    "declaration": true,
    "emitDeclarationOnly": true,
    "noEmit": false
  },
  "exclude": ["src/**/*.test.ts", "src/**/*.spec.ts"]
}
```

**Nota:** `noEmit: false` es obligatorio: `tsconfig.base.json` define `noEmit: true` y sin este override el paquete se publica sin `.d.ts`. Los tests se excluyen solo aquí para no publicar sus declaraciones.

### `vite.config.ts`

```typescript
import { defineConfig } from "vitest/config";
import { libraryConfig } from "../../../scripts/vite-library.mjs";

export default defineConfig(libraryConfig(__dirname, "HeadlessPrimitives<Nombre>"));
```

**Nota:** `build` ejecuta Vite dos veces con esta configuración. `vite build` genera `dist/index.js`, el módulo ES, que importa `lit` y los otros paquetes `@headless-primitives/*` en lugar de incluirlos: todo lo que importe debe estar en `dependencies`. `vite build --mode umd` genera `dist/index.umd.cjs`, que lo incluye todo porque lo carga una etiqueta `<script>`. El segundo argumento es su nombre global: `HeadlessPrimitives` más el nombre del paquete en PascalCase. `pnpm check:packages` comprueba las tres reglas, y que el paquete se puede importar en Node sin DOM.

---

## 2. Implementación Técnica

Todo import o export relativo dentro de `src/` lleva la extensión `.js`, aunque el archivo sea `.ts`; el build falla con `TS2835` si falta.

### `src/index.ts` — Re-exportaciones

```typescript
export * from "./<nombre>.js";
export * from "./types.js"; // si el paquete tiene types.ts
```

**Nota:** Asegúrate de que cada interfaz o tipo esté definido en un solo archivo. Si defines `<Nombre>Options` en `types.ts`, no la re-declares en `<nombre>.ts` — eso causaría un error de exportación duplicada en el build.

### `src/types.ts` — Interfaces y tipos

Define aquí todas las interfaces públicas. No las definas en `<nombre>.ts` para evitar duplicados en el build.

```typescript
export interface <Nombre>Options {
  // ...
}
```

### `src/<nombre>.ts` — Implementación

```typescript
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-<nombre>")
export class Headless<Nombre> extends HeadlessElement {
  // Para propiedades que actualizan el DOM síncronamente (requerido por happy-dom):
  // Usa el patrón @property + setter + _sync() (ver ADR 0011)
  private _value = "";

  @property({ type: String, reflect: true })
  get value(): string {
    return this._value;
  }
  set value(v: string) {
    this._value = v;
    this._sync();
  }

  // También con getter/setter: un campo de clase (`disabled = false`) no llama a _sync()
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
    super.connectedCallback(); // SIEMPRE primero
    this.setAttribute("data-hp-component", "<nombre>");
    // Sync síncrono para tests + rAF para SSR/VitePress
    this._sync();
    requestAnimationFrame(() => this._sync());
  }

  disconnectedCallback() {
    super.disconnectedCallback(); // SIEMPRE
    // Limpia event listeners globales si los hay
  }

  private _sync() {
    // Actualiza atributos ARIA y data-state síncronamente
    this.setAttribute("data-state", this._value ? "active" : "inactive");
  }

  // Usa this.emit() — el prefijo hp- se añade automáticamente
  private _onChange() {
    this.emit("change", { value: this._value });
  }
}
```

### Reglas críticas de implementación

| Regla         | Correcto                                  | Incorrecto                               |
| ------------- | ----------------------------------------- | ---------------------------------------- |
| Registro      | `@customElement("hp-...")`                | `customElements.define(...)` en index.ts |
| Eventos       | `this.emit("change")` → emite `hp-change` | `new CustomEvent("hp-change", ...)`      |
| IDs únicos    | `this.hpId`                               | `Math.random().toString(36)`             |
| Visibilidad   | `data-state="open/closed"` + CSS          | `style.display`, `style.visibility`      |
| Inline styles | Solo valores de posición calculados       | `zIndex`, `position`, `opacity`          |
| Propiedades   | `@property` con getter/setter             | `@property() value = ""`                 |
| Super calls   | `super.connectedCallback()` siempre       | Omitir el super                          |

---

## 3. Pruebas Unitarias (`src/<nombre>.test.ts`)

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // activa @customElement — NUNCA importar y definir manualmente
import type { Headless<Nombre> } from "./<nombre>.js"; // type-only import

describe("Hp<Nombre>", () => {
  let el: Headless<Nombre>;

  beforeEach(() => {
    el = document.createElement("hp-<nombre>") as Headless<Nombre>;
    document.body.appendChild(el);
  });

  afterEach(() => {
    el.remove();
  });

  // Cubre siempre:
  it("inicializa data-hp-component", () => {
    expect(el.getAttribute("data-hp-component")).toBe("<nombre>");
  });

  it("tiene los atributos ARIA correctos", () => {
    expect(el.getAttribute("role")).toBe("...");
  });

  it("responde a interacción de teclado", () => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    // assert...
  });

  it("emite hp-change al cambiar estado", () => {
    let detail: any = null;
    el.addEventListener("hp-change", (e: any) => { detail = e.detail; });
    // trigger...
    expect(detail).toBeDefined();
  });

  it("respeta el atributo disabled", () => {
    el.setAttribute("disabled", "");
    // assert que no cambia estado...
  });
});
```

**Nota sobre happy-dom:** El ciclo async de Lit (`updated()`, `willUpdate()`) no corre en happy-dom. Para propiedades que deben actualizar el DOM, usa el patrón setter + `_sync()`. Ver [ADR 0011](../../docs/adr/0011-uuid-uid-and-property-sync-pattern.md).

---

## 4. Integración al Playground (`apps/playground`)

### 4.1 Añadir dependencia

Edita `apps/playground/package.json` y añade la dependencia en `dependencies`:

```json
"@headless-primitives/<nombre>": "workspace:*"
```

Luego ejecuta `pnpm install` desde la raíz del monorepo.

### 4.2 Crear demo modular

**`apps/playground/src/demos/<nombre>.demo.ts`:**

```typescript
import { ComponentDemo } from "../types";
import "../styles/<nombre>.css";

export const <nombre>Demo: ComponentDemo = {
  title: "<Nombre> primitive",
  description: "Descripción breve.",
  html: `
    <div style="padding: 2rem;">
      <hp-<nombre>>
        ...
      </hp-<nombre>>
    </div>
  `,
  init: () => {
    // Lógica JS adicional si es necesaria
  },
};
```

**Estilos de la demo.** Si la demo usa el mismo CSS que la de la documentación (paso de documentación, más abajo), no crees este archivo: importa el de la documentación en la demo con `import "@demo-styles/<nombre>.css"`. Solo si el CSS es distinto, crea `apps/playground/src/styles/<nombre>.css` e impórtalo con `import "../styles/<nombre>.css"`:

```css
/* Estilos de la demo — usa clases específicas para evitar colisiones */
.demo-<nombre> { ... }
```

### 4.3 Registrar en `apps/playground/src/main.ts`

Añade en orden:

```typescript
// Imports de primitivos (sección superior)
import "@headless-primitives/<nombre>";

// Import de demo
import { <nombre>Demo } from "./demos/<nombre>.demo";

// En ROUTES
const ROUTES = {
  // ...existentes...
  "<nombre>": <nombre>Demo,
};
```

### 4.4 Añadir botón en `apps/playground/index.html`

```html
<li><button class="nav-item" data-comp="<nombre>"><Nombre></button></li>
```

---

## 5. Estilos Base (`base.css`)

Edita `packages/vanilla/utils/src/base.css`:

```css
/* Display block para los nuevos custom elements */
hp-<nombre >,
hp-<nombre > -trigger,
hp-<nombre > -content {
  display: block;
}

/* Visibilidad via data-state (si aplica) */
/* Si es un panel: añadir a sección A. Paneles */
hp-<nombre > -content[data-state="closed"] {
  display: none;
}

/* Si es un overlay: añadir a sección B. Overlays */
hp-<nombre > -content[data-hp-overlay-content][data-state="closed"] {
  display: none;
}
```

### 5.1 Regla compartida de `hidden` (obligatorio)

`base.css` tiene una sola regla compartida, `:where(...)[hidden]`, que enumera todos los elementos `hp-*` para que el atributo `hidden` del consumidor los oculte.

- Añade a esa lista **cada etiqueta** que registra el componente (la raíz y todas sus partes), respetando el orden alfabético.
- No escribas una regla `[hidden]` propia por componente.
- El test `packages/vanilla/utils/src/hidden.test.ts` falla si falta una etiqueta registrada. Corre en el paquete `utils`, no en el del componente: los tests del componente pasan aunque falte, y `main` queda en rojo tras el merge.

---

## 6. Documentación (`apps/docs`)

### 6.1 Crear página

Crea `apps/docs/components/<nombre>.md` siguiendo el [Estándar Premium](./documentation-standard.md).

Los estilos de sus demos van en `apps/docs/.vitepress/theme/component-styles/<nombre>.css`. Agrega su `@import` en `component-styles/index.css` y limita los selectores a clases propias de la demo. Si el playground usa el mismo CSS, comparte este archivo en lugar de copiarlo; en un archivo compartido usa tokens `--hp-*`, o dale un valor de respaldo a cada `--vp-*`, que en el playground no existe.

### 6.2 Registrar en sidebar

Edita `apps/docs/.vitepress/config.ts` y añade la entrada en la sección `sidebar`:

```typescript
{ text: "<Nombre>", link: "/components/<nombre>" }
```

### 6.3 Registrar el primitivo en la documentación

Añade la dependencia en `apps/docs/package.json` y ejecuta `pnpm install` desde la raíz:

```json
"@headless-primitives/<nombre>": "workspace:*"
```

Luego añade el import en `apps/docs/.vitepress/theme/register-primitives.ts`:

```typescript
import "@headless-primitives/<nombre>";
```

**Nota:** no lo importes en `theme/index.ts`. Los paquetes necesitan el DOM y un import estático rompe el build SSR (`HTMLElement is not defined`); `index.ts` carga `register-primitives.ts` solo en el navegador.

---

## 7. Checklist Final

Antes de hacer commit, verifica:

- [ ] `pnpm --filter "./packages/vanilla/<nombre>" build` — sin errores
- [ ] `pnpm --filter "./packages/vanilla/<nombre>" test` — todos los tests pasan
- [ ] `pnpm --filter "./packages/vanilla/<nombre>" typecheck` — sin errores TypeScript
- [ ] Todas las etiquetas nuevas están en la regla compartida `[hidden]` de `base.css` y `pnpm -C packages/vanilla/utils run test` pasa
- [ ] `pnpm build && pnpm check:packages` — el contenido publicado es correcto
- [ ] Playground carga y la demo funciona visualmente
- [ ] Documentación renderiza correctamente en VitePress
- [ ] Bloques de instalación muestran npm/pnpm/Yarn/Bun
- [ ] `pnpm run lint` — sin warnings de Oxlint
- [ ] ADR creado si la decisión de diseño lo amerita (`docs/adr/`)

---

## Resumen de Reglas de Oro

- **Base**: Extiende `HeadlessElement`, usa `@customElement("hp-...")`.
- **IDs**: Usa `this.hpId` (uuid). Nunca `Math.random()`.
- **Eventos**: `this.emit("nombre")` → emite `hp-nombre` automáticamente.
- **Formularios**: un componente con un valor que se envía extiende `FormAssociatedElement`, sin crear un `<input type="hidden">`. Ver [ADR 0016](../../docs/adr/0016-form-participation-element-internals.md).
- **Propiedades reactivas**: `@property` con getter/setter y `_sync()` para DOM síncrono; campo de clase solo si la propiedad no toca el DOM.
- **Tests**: `import "./index.js"` + type-only imports. Nunca `customElements.define()` manual.
- **Sin estilos visuales**: Los primitivos son Headless. Solo CSS funcional en el componente.
- **SSR**: `super.connectedCallback()` + `_sync()` + `requestAnimationFrame(() => _sync())`.
