# Quick Start

## ¿Qué resolvemos verdaderamente?

Las grandes librerías pre-cocinadas como Material/Chakra secuestran tu libertad de diseño e imponen cargas inmensas y su caprichoso JS. Nuestra aproximación _Headless_ te entrega puramente las interacciones avanzadas de UI: manejo perimetral de foco y ARIA encapsulados subatémicamente desde etiquetas amigables (`<hp-dialog>`, `<hp-button>`). Tú dominas el estilo.

## Instalación global

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/button
```

```bash [npm]
npm install @headless-primitives/button
```

```bash [yarn]
yarn add @headless-primitives/button
```

```bash [bun]
bun add @headless-primitives/button
```

:::

## Uso básico

Dentro de tu script base:

```javascript
import "@headless-primitives/button";
```

En tu marcado (HTML):

```html
<hp-button aria-pressed="true" class="tu-clase-css">¡Así de natural!</hp-button>
```

> Los componentes se registran automáticamente al importar el paquete. No necesitas llamar a `customElements.define()` manualmente.

## Renderizado en servidor (SSR)

Los paquetes se pueden importar en el servidor. En Node, sin DOM, la importación no falla y no registra ningún elemento: los elementos se registran cuando el mismo módulo se carga en el navegador. No hace falta comprobar `window` antes de importar.

Aquí «servidor» significa Node. Los entornos edge y worker, como Cloudflare Workers o el runtime Edge de Vercel, no están cubiertos: si la resolución de módulos no usa la condición `node`, se carga la versión de Lit para navegador, que necesita un DOM.

| En el servidor (Node)               | Soportado                                                  |
| ----------------------------------- | ---------------------------------------------------------- |
| Importar un paquete con `import`    | Sí                                                         |
| Importar un paquete con `require()` | Sí, en Node 22.12 o posterior, y en Node 20 desde la 20.19 |
| Renderizar un componente            | No                                                         |

En las demás versiones (Node 20.18 y anteriores, Node 21, y de la 22.0 a la 22.11), `require()` carga el bundle UMD (`dist/index.umd.cjs`). Ese archivo incluye la versión de Lit para navegador y necesita un DOM: usa `import`. Node 22.12, y de la 23.0 a la 23.4, cargan el módulo ES e imprimen un `ExperimentalWarning`; Node 20.19, 22.13 y 23.5 no lo imprimen.

Los componentes no se renderizan en el servidor. El servidor emite el marcado `<hp-*>` tal como lo escribes, y cada componente añade su `role`, sus atributos ARIA y su `data-state` en el navegador, cuando el elemento se registra. Hasta entonces los elementos no responden, y [`base.css`](/guide/base-css) mantiene oculto el contenido de diálogos, popovers y tooltips.

### Hidratación con React

Si el servidor renderiza el marcado `<hp-*>` y React lo hidrata en el navegador, como hace Next.js, registra los elementos después de la hidratación. Un `import` estático en un Client Component los registra antes: los elementos añaden sus atributos (`role`, `tabindex`, `data-state`, `aria-*`, `data-hp-component`) al HTML del servidor, y React, en desarrollo, informa de que ese HTML ya no coincide:

```text
A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.
```

Un efecto se ejecuta después de la hidratación, y nunca en el servidor:

```tsx
"use client";

import { useEffect } from "react";

export function SaveButton() {
  useEffect(() => {
    import("@headless-primitives/button");
  }, []);

  return <hp-button>Guardar</hp-button>;
}
```

El aviso solo aparece en desarrollo (`next dev`): los componentes funcionan igual con las dos formas, y la compilación de producción no lo muestra. La otra opción es no renderizar esa parte en el servidor, con [`ssr: false`](/guide/frameworks#preguntas-frecuentes): el componente que se carga así puede usar un `import` estático.

El efecto cubre la hidratación del propio componente, no la de los límites que llegan después por streaming, como un `<Suspense>` alrededor de un componente de servidor asíncrono: cuando ese límite se hidrata, el elemento ya está registrado y React muestra el mismo aviso. Para esos casos usa `ssr: false`, o `suppressHydrationWarning` en el elemento `hp-*`, que se aplica a los atributos de ese elemento.

Con Vue 3.5 (`createSSRApp`), en una prueba con button, dialog y tabs, la hidratación no mostró avisos con los elementos registrados antes ni después de montar la aplicación. Nuxt, SvelteKit y Angular no se han probado: si ves avisos de hidratación, registra los elementos cuando el componente ya esté montado.
