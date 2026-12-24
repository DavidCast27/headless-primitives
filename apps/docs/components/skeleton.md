# Skeleton <span class="hp-badge">Nuevo</span>

El componente `hp-skeleton` es un placeholder de carga para contenido pendiente. Solo expone el estado (`data-state="loading | loaded"` y `aria-busy`): el aspecto y la animación quedan en manos del consumidor.

## Demostración

### Sin estilos (solo base.css)

Mientras carga, `base.css` oculta el contenido y el elemento no tiene tamaño ni apariencia propios. Con `loading="false"` se muestra el contenido real.

<div class="hp-demo-card">
  <hp-skeleton><span>Contenido pendiente (no visible)</span></hp-skeleton>
  <hp-skeleton loading="false"><span>Contenido cargado</span></hp-skeleton>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div style="display: flex; gap: 1rem; align-items: center;">
    <hp-skeleton as="circle" class="demo-skeleton"></hp-skeleton>
    <div style="display: flex; flex-direction: column; gap: 8px;">
      <hp-skeleton as="text" class="demo-skeleton"></hp-skeleton>
      <hp-skeleton as="text" class="demo-skeleton"></hp-skeleton>
    </div>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-skeleton as="circle" class="my-skeleton">
  <img src="user.jpg" alt="Ada Lovelace" />
</hp-skeleton>
<hp-skeleton as="text" class="my-skeleton">Ada Lovelace</hp-skeleton>
```

```css [style.css]
.my-skeleton[data-state="loading"] {
  background: #e5e7eb;
  border-radius: 6px;
}

.my-skeleton[data-state="loading"][as="circle"] {
  width: 48px;
  height: 48px;
  border-radius: 50%;
}

.my-skeleton[data-state="loading"][as="text"] {
  width: 12rem;
  height: 1rem;
}

/* Forced colors remove backgrounds, so outline the placeholder instead */
@media (forced-colors: active) {
  .my-skeleton[data-state="loading"] {
    border: 1px solid CanvasText;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .my-skeleton[data-state="loading"] {
    animation: pulse 1.5s ease-in-out infinite;
  }
}

@keyframes pulse {
  50% {
    opacity: 0.5;
  }
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-skeleton
  as="text"
  class="data-[state=loading]:h-4 data-[state=loading]:w-48 data-[state=loading]:rounded data-[state=loading]:bg-gray-200 forced-colors:data-[state=loading]:border motion-safe:data-[state=loading]:animate-pulse"
>
  Ada Lovelace
</hp-skeleton>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/skeleton @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/skeleton @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/skeleton @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/skeleton @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
Las reglas que muestran el elemento como bloque y ocultan el contenido mientras carga viven en `base.css`. Sin esa hoja de estilos, **el contenido pendiente se ve y recibe foco**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/skeleton";
```

## Features

- ⏳ Estado de carga expuesto con `data-state` (`loading`, `loaded`).
- ♿️ `aria-busy` sincronizado; el contenido oculto no recibe foco ni se anuncia.
- 🎨 Sin estilos visuales ni animaciones (Headless).
- 🧩 Hint semántico opcional con `as` (`text`, `circle`, `rect`).
- ⚡️ Controlable con el atributo o la propiedad `loading`.

## Anatomía

```html
<hp-skeleton></hp-skeleton>
```

El contenido real va como hijo directo (Light DOM); no se necesita `<slot>`.

## API Reference

### `hp-skeleton`

Elemento único que envuelve el contenido real.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto | Descripción                                                                                  |
| -------------------- | ------------------------------ | ----------- | -------------------------------------------------------------------------------------------- |
| `loading`            | `boolean`                      | `true`      | Estado de carga, reflejado. A diferencia de `disabled`, `loading="false"` significa cargado. |
| `as`                 | `"text" \| "circle" \| "rect"` | `undefined` | Hint para estilizar la forma del placeholder. No cambia el comportamiento.                   |

#### Atributos ARIA gestionados automáticamente

- `aria-busy` — `"true"` mientras carga, `"false"` al terminar.
- `data-state` — `"loading"` | `"loaded"`.

#### Tamaño del placeholder

El contenido se oculta con `content-visibility: hidden`, por lo que no ocupa espacio mientras carga. Define `width` y `height` sobre `[data-state="loading"]`. El elemento debe ser de bloque o inline-block: con `display: inline` o `display: contents` el contenido no se oculta.

#### Antes de que cargue el script

`base.css` también oculta el contenido mientras el componente no está registrado, salvo con `loading="false"`. Así no se ve ni recibe foco antes de tiempo.

::: warning Si el script no carga, el contenido no aparece
Con JavaScript desactivado o si falla la descarga, el contenido queda oculto y sin placeholder, porque todavía no hay `data-state`. No envuelvas contenido esencial que ya venga en el HTML, o márcalo con `loading="false"`.
:::

#### Navegadores sin `content-visibility`

En esos navegadores el contenido pendiente seguiría visible y con foco, así que `base.css` aplica este fallback:

```css
@supports not (content-visibility: hidden) {
  hp-skeleton[data-state="loading"],
  hp-skeleton:not(:defined):not([loading="false"]) {
    visibility: hidden;
  }
}
```

A cambio, se oculta también el placeholder (fondo, borde y animación del elemento), y un descendiente con `visibility: visible` puede seguir mostrándose.

## Accesibilidad

El componente no es interactivo y no añade navegación por teclado. Mientras carga, su contenido queda fuera del orden de tabulación y del árbol de accesibilidad.

`aria-busy` no se anuncia de forma consistente en los lectores de pantalla. Si el usuario debe enterarse de la carga, añade un único mensaje con `role="status"` en la región (no uno por skeleton).

Si una región vuelve a `loading`, el foco que estaba dentro se pierde y pasa a `body`. Mantén fuera del skeleton el control que dispara la recarga.

| Tecla | Acción                                                  |
| ----- | ------------------------------------------------------- |
| `Tab` | Omite el contenido oculto mientras `loading` es `true`. |

<style>
.demo-skeleton[data-state="loading"] {
  background: var(--vp-c-default-soft);
  border-radius: 6px;
}
.demo-skeleton[data-state="loading"][as="circle"] {
  width: 48px;
  height: 48px;
  border-radius: 50%;
}
.demo-skeleton[data-state="loading"][as="text"] {
  width: 12rem;
  height: 1rem;
}
@media (forced-colors: active) {
  .demo-skeleton[data-state="loading"] {
    border: 1px solid CanvasText;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .demo-skeleton[data-state="loading"] {
    animation: demo-skeleton-pulse 1.5s ease-in-out infinite;
  }
}
@keyframes demo-skeleton-pulse {
  50% {
    opacity: 0.5;
  }
}
</style>
