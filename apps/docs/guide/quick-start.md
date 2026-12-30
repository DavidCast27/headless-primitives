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

Los paquetes se pueden importar en el servidor. En Node, sin DOM, la importación no falla y no registra ningún elemento: los elementos se registran cuando el mismo módulo se carga en el navegador. Con un framework que renderiza en el servidor, como Next o VitePress, no necesitas un `import()` dinámico ni comprobar `window`.

| En el servidor                      | Soportado                     |
| ----------------------------------- | ----------------------------- |
| Importar un paquete con `import`    | Sí                            |
| Importar un paquete con `require()` | Sí, en Node 22.12 o posterior |
| Renderizar un componente            | No                            |

Los componentes no se renderizan en el servidor. El servidor emite el marcado `<hp-*>` tal como lo escribes, y cada componente añade su `role`, sus atributos ARIA y su `data-state` en el navegador, cuando el elemento se registra. Hasta entonces los elementos no responden, y [`base.css`](/guide/base-css) mantiene oculto el contenido de diálogos, popovers y tooltips.

En versiones anteriores de Node, `require()` carga el bundle UMD (`dist/index.umd.cjs`). Ese archivo incluye la versión de Lit para navegador y necesita un DOM: usa `import`.
