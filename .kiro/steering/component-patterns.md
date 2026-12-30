---
inclusion: auto
description: Patrones de HeadlessElement, estructura de archivos, convenciones de nombres, eventos, compatibilidad VitePress y checklist de playground para nuevos componentes.
---

# Patrones de Componentes — headless-primitives

## Stack tecnológico

Lit 3, HeadlessElement, TypeScript, Vite, Vitest (happy-dom), Oxlint/Oxfmt, pnpm workspaces.

## Estructura de archivos de un componente nuevo

```
packages/vanilla/<name>/
├── package.json          # name: @headless-primitives/<name>
│                         # dependencies: @headless-primitives/utils, lit
│                         # peerDependencies: lit
├── tsconfig.json         # extends: ../../../tsconfig.base.json
├── vite.config.ts        # library mode + happy-dom test env
└── src/
    ├── <name>.ts         # implementación con HeadlessElement + @customElement
    ├── <name>.test.ts    # tests (import "./index", type-only imports)
    ├── types.ts          # interfaces y tipos públicos (si aplica)
    └── index.ts          # solo re-exportaciones
```

`index.ts` solo re-exporta. **Nunca** llamar `customElements.define()` manualmente.

## Patrón base de componente

```typescript
import { HeadlessElement, customElement } from "@headless-primitives/utils";
import { property } from "lit/decorators.js";

@customElement("hp-<name>")
export class Headless<Name> extends HeadlessElement {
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
    this.setAttribute("data-hp-component", "<name>");
    this._sync();
    requestAnimationFrame(() => this._sync()); // seguridad SSR/VitePress
  }

  disconnectedCallback() {
    super.disconnectedCallback(); // SIEMPRE llamar super
  }

  private _sync() {
    // Actualiza atributos ARIA y data-state síncronamente
  }
}
```

## Patrón `@property` + setter + `_sync()` (crítico para tests)

happy-dom no ejecuta el ciclo async de Lit. Para propiedades que deben actualizar el DOM síncronamente:

```typescript
private _value = "";

@property({ type: String })
get value() { return this._value; }
set value(v: string) {
  this._value = v;
  this._sync(); // DOM se actualiza síncronamente
}
```

**No usar** `updated()` ni `willUpdate()` para sincronizar atributos ARIA o `data-state`.

**Nunca declares una propiedad reactiva como campo de clase** (`@property() value = ""`). El build emite campos nativos que tapan el accessor de Lit, así que un valor asignado como propiedad (lo que hacen React 19 y Vue) no actualiza ni refleja nada. Usa siempre getter/setter, aunque la propiedad no toque el DOM. Varios componentes existentes todavía tienen ese patrón ([#82](https://github.com/DavidCast27/headless-primitives/issues/82)): no lo copies.

## Eventos, estado y atributos

- **Eventos**: `this.emit("change", { value })` → dispara `hp-change` (prefijo `hp-` automático)
- **Formularios**: un componente con un valor que se envía extiende `FormAssociatedElement`, sin crear un `<input type="hidden">` ([ADR 0016](../../docs/adr/0016-form-participation-element-internals.md))
- **IDs únicos**: `this.hpId` (UUID) — nunca usar `Math.random()`
- **Visibilidad**: SIEMPRE usar `data-state="open|closed"` + CSS. NUNCA `style.display`, `style.visibility`, `style.opacity` para show/hide
- **Inline styles permitidos SOLO para**: `top`, `left`, `transform` y, para que un panel quepa donde se coloca, `max-width`, `max-height`, `right`, `margin-right` (valores de posicionamiento computado; estos últimos se quitan al cerrar)

## Convenciones de nombres

| Elemento        | Patrón                               | Ejemplo                                        |
| --------------- | ------------------------------------ | ---------------------------------------------- |
| Custom Elements | `hp-<name>`                          | `hp-button`, `hp-dialog-content`               |
| Eventos         | `hp-<action>`                        | `hp-change`, `hp-open`, `hp-close`             |
| Data attributes | `data-hp-<purpose>`                  | `data-hp-component`, `data-hp-overlay-content` |
| State enum      | `data-state="<enum>"`                | `data-state="open"`, `data-state="on"`         |
| CSS variables   | `--hp-<role>` / `--hp-<comp>-<prop>` | `--hp-accent`, `--hp-button-bg`                |

## Compatibilidad con VitePress

- Llamar `_sync()` síncronamente en `connectedCallback` Y en `requestAnimationFrame` para cubrir SSR
- Usar atributos simples: `value`, `open`, `selected` — evitar `default-value`
- Visibilidad de paneles con `data-state` + CSS, nunca el atributo nativo `hidden`
- En demos Markdown: sin líneas en blanco entre elementos custom dentro de `<div class="hp-demo-card">`

## Componentes compuestos (padre–hijo)

- Cada parte es su propia clase: `HeadlessAccordion`, `HeadlessAccordionItem`, etc.
- Cada parte registra su propio custom element
- Comunicación padre–hijo via custom events. Los `hp-*` hacen bubbling: ignora los de componentes anidados
- Exportar todo desde `index.ts`

## Eliminación a cargo del consumidor

`hp-tag-group` no quita nodos: emite `hp-remove` y el consumidor actualiza el DOM, para que los frameworks conserven sus nodos. El grupo recuerda el tag enfocado y su posición **antes** de la eliminación, porque el navegador manda el foco a `body` antes de que corra el `MutationObserver`. Chrome además dispara `focusout` al quitar o mover el nodo enfocado; happy-dom no.

## Overlays por hover o foco

`hp-hover-card` delega en el root los eventos de sus partes (`pointerover`/`pointerout`, `focusin`/`focusout` con `relatedTarget`), así las partes que llegan tarde no necesitan cableado. Solo el foco `:focus-visible` abre o mantiene abierta la tarjeta, y el puntero `touch` no cuenta. Un nodo quitado bajo el puntero no emite `pointerout`: mientras está abierta se escucha `pointerover` en `document`. Para reaccionar a un clic externo sin pisar a la página, escucha en captura y actúa en un `setTimeout`. Si una animación depende del lado, cambia una variable CSS y no el nombre, para que no se repita. Mientras haya un overlay abierto en el contenido la tarjeta no se cierra (si no, quedaría invisible dentro de ella); un `MutationObserver` avisa cuando se cierra, o cuando se quita el elemento enfocado, que Firefox y WebKit no notifican con `focusout`. Si en un `focusout` el elemento sigue siendo `document.activeElement`, lo que perdió el foco fue la ventana. Solo los cambios del usuario emiten `hp-open-change`. `positionOverlay` acepta cualquier `OverlayAnchor`, por ejemplo una línea de un enlace partido.

## Tests — convenciones

```typescript
import "./index";  // CRÍTICO: activa el decorador @customElement
import type { Headless<Name> } from "./<name>"; // import solo de tipo
```

## Playground — checklist al crear componente nuevo

1. Registrar como dependencia en `apps/playground/package.json`
2. Crear `apps/playground/src/demos/<name>.demo.ts`
3. Estilos de la demo: si usa el mismo CSS que la demo de la documentación, importar ese archivo con `import "@demo-styles/<name>.css"`, sin copiarlo. Solo si el CSS es distinto, crear `apps/playground/src/styles/<name>.css` e importarlo con `import "../styles/<name>.css"`
4. Registrar en `ROUTES` de `apps/playground/src/main.ts`
5. Añadir botón en `apps/playground/index.html`
6. Registrar también en `apps/docs/package.json`

## CSS Custom Properties expuestas por componente (patrón viewport)

Algunos componentes calculan valores dinámicos y los exponen como CSS custom properties en el elemento para que el consumidor pueda usarlos en estilos (ej: efectos de fade). Se establecen con `this.style.setProperty(...)` en el elemento correspondiente.

Ejemplo en `hp-scroll-area-viewport`:

```typescript
this.style.setProperty("--scroll-area-overflow-y-start", `${this.scrollTop}px`);
this.style.setProperty("--scroll-area-overflow-y-end", `${overflowYEnd}px`);
```

Estas variables **no heredan por defecto** (para rendimiento). El consumidor debe declararlas como `inherit` en los hijos que las necesiten.
