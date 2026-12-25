# Tag Group <span class="hp-badge">Nuevo</span>

`hp-tag-group` es un grupo de tags con un solo tab stop, navegación por flechas y eliminación opcional por tag: filtros activos, etiquetas editables o los valores elegidos en un formulario. Usa el patrón WAI-ARIA Grid, con una fila por tag.

<script setup>
import { onMounted } from "vue";

// The component only asks: removing the tag is up to the consumer
onMounted(() => {
  document.querySelectorAll(".demo-tag-removal").forEach((group) => {
    group.addEventListener("hp-remove", (event) => event.target.remove());
  });
});
</script>

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-tag-group class="demo-tag-removal" aria-label="Lenguajes"><hp-tag value="ts" removable><hp-tag-content>TypeScript <hp-tag-dismiss aria-label="Quitar TypeScript">×</hp-tag-dismiss></hp-tag-content></hp-tag><hp-tag value="rust" removable><hp-tag-content>Rust <hp-tag-dismiss aria-label="Quitar Rust">×</hp-tag-dismiss></hp-tag-content></hp-tag></hp-tag-group>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-tag-group class="demo-tag-group demo-tag-removal" aria-label="Filtros activos"><hp-tag value="react" removable><hp-tag-content>React<hp-tag-dismiss aria-label="Quitar React">×</hp-tag-dismiss></hp-tag-content></hp-tag><hp-tag value="vue" removable><hp-tag-content>Vue<hp-tag-dismiss aria-label="Quitar Vue">×</hp-tag-dismiss></hp-tag-content></hp-tag><hp-tag value="svelte" removable><hp-tag-content>Svelte<hp-tag-dismiss aria-label="Quitar Svelte">×</hp-tag-dismiss></hp-tag-content></hp-tag><hp-tag value="lit" disabled><hp-tag-content>Lit</hp-tag-content></hp-tag></hp-tag-group>
</div>

<CodeSnippet>
<Flavor only="css">

::: code-group

```html [index.html]
<hp-tag-group class="filters" aria-label="Filtros activos">
  <hp-tag value="react" removable>
    <hp-tag-content>
      React
      <hp-tag-dismiss aria-label="Quitar React">×</hp-tag-dismiss>
    </hp-tag-content>
  </hp-tag>
</hp-tag-group>
```

```css [style.css]
.filters {
  gap: 0.5rem;
}

.filters hp-tag {
  padding: 0.25rem 0.5rem;
  border: 1px solid #cbd5e1;
  border-radius: 9999px;
}

.filters hp-tag:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.filters hp-tag[data-disabled] {
  opacity: 0.5;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-tag-group class="gap-2" aria-label="Filtros activos">
  <hp-tag
    class="rounded-full border px-2 py-1 data-[disabled]:opacity-50 focus-visible:outline-2"
    value="react"
    removable
  >
    <hp-tag-content>
      React
      <hp-tag-dismiss class="size-6 rounded-full" aria-label="Quitar React">×</hp-tag-dismiss>
    </hp-tag-content>
  </hp-tag>
</hp-tag-group>
```

:::

</Flavor>
</CodeSnippet>

## Eliminar un tag

El componente **no quita tags del DOM**: emite `hp-remove` y tú decides. Así React, Vue y similares conservan el control de sus nodos.

```js
const group = document.querySelector("hp-tag-group");

group.addEventListener("hp-remove", (event) => {
  // El evento burbujea: ignora los de un grupo anidado
  if (event.target.closest("hp-tag-group") !== group) return;

  event.target.remove(); // o actualiza el estado de tu framework con event.detail.value
});
```

Cuando el tag con foco sale del DOM, el grupo mueve el foco al siguiente tag utilizable, o al anterior si era el último. Si no queda ninguno, lo recibe el propio grupo. Funciona igual si lo quitas más tarde (por ejemplo, tras una petición) o si tu framework vuelve a renderizar la lista. Si no lo quitas, o si el usuario ya puso el foco en otro sitio, el foco no se mueve.

::: tip Con un diálogo de confirmación
Si pides confirmación antes de eliminar, **cierra el diálogo antes de quitar el tag**. Al cerrarse, el foco vuelve al tag y el grupo puede moverlo al siguiente. Si quitas el tag con el diálogo abierto, el foco se pierde.

```js
dialog.close();
tag.remove();
```

:::

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/tag-group @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/tag-group @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/tag-group @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/tag-group @headless-primitives/utils
```

:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/tag-group";
```

## Features

- ⌨️ Un solo tab stop, flechas, `Home`, `End` y eliminación con `Delete` / `Backspace`.
- ♿️ Grid WAI-ARIA con el nombre de cada fila tomado del texto del tag.
- 🎯 El foco se recoloca solo cuando quitas el tag enfocado.
- 🎨 Sin estilos visuales (Headless): se estiliza con `data-disabled`, `data-removable` y `data-state`.

## Anatomía

```html
<hp-tag-group>
  <hp-tag>
    <hp-tag-content>
      <hp-tag-dismiss></hp-tag-dismiss>
    </hp-tag-content>
  </hp-tag>
</hp-tag-group>
```

## API Reference

### `hp-tag-group`

Contenedor raíz. Gestiona el tab stop y el foco. Dale un nombre accesible con `aria-label` o `aria-labelledby`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                |
| -------------------- | --------- | ----------- | -------------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita todos los tags |

#### Atributos ARIA gestionados automáticamente

- `role="grid"`, o `role="group"` mientras no tenga tags.
- `aria-disabled="true"` mientras esté deshabilitado.
- `tabindex="-1"` solo mientras no haya ningún tag utilizable, para poder recibir el foco.

### `hp-tag`

Un tag. Es el elemento que recibe el foco.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                        |
| -------------------- | --------- | ----------- | -------------------------------------------------- |
| `value`              | `string`  | `""`        | Identifica al tag. Debe ser único dentro del grupo |
| `disabled`           | `boolean` | `false`     | Se salta al navegar y no se puede eliminar         |
| `removable`          | `boolean` | `false`     | Permite eliminarlo con el teclado y con su botón   |

#### Eventos

| Evento      | Detalle             | Descripción                     |
| ----------- | ------------------- | ------------------------------- |
| `hp-remove` | `{ value: string }` | El usuario pide eliminar el tag |

#### Atributos ARIA gestionados automáticamente

- `role="row"` y `tabindex` (`0` en el tab stop del grupo, `-1` en el resto).
- `aria-label` - El texto del tag, sin el del botón de cierre ni el contenido oculto. Si defines `aria-label` o `aria-labelledby`, se respeta. El componente anota el nombre que generó en `data-hp-label`: no modifiques ese atributo.
- `aria-disabled="true"` y `data-disabled` si el tag o el grupo están deshabilitados.
- `data-removable` si es `removable`.

El nombre generado sigue lo que calcula el navegador: omite el contenido oculto y separa con espacios lo que no se muestra en línea (bloques, `<br>`, imágenes o los hijos de una caja flex). Por eso, si le das `display: flex` a `hp-tag-content`, `Re<b>act</b>` se lee "Re act". No lee `::before`, `::after`, `text-transform` ni `aria-labelledby` internos, y un cambio de estilos sin cambios en el DOM del grupo no lo recalcula: en esos casos define `aria-label`.

### `hp-tag-content`

La celda que contiene el texto y el botón. Recibe `role="gridcell"`.

### `hp-tag-dismiss`

Botón de cierre, opcional. Queda fuera del orden de tabulación. Dale un nombre accesible que identifique al tag, como `aria-label="Quitar React"`.

#### Atributos ARIA gestionados automáticamente

- `role="button"` y `tabindex="-1"`.
- `aria-disabled="true"` si el tag o el grupo están deshabilitados.
- `data-state` - `"open"` | `"closed"`. Es `"closed"` si el tag no es `removable`, y `base.css` lo oculta.

## Accesibilidad

Basado en el [patrón WAI-ARIA Grid](https://www.w3.org/WAI/ARIA/apg/patterns/grid/). No se usa `listbox`, porque un `option` no debe contener elementos interactivos.

El grupo no incluye selección: para elegir entre opciones usa [`hp-toggle-group`](./toggle-group.md). Para etiquetas de solo lectura usa [`hp-badge`](./badge.md) o una lista HTML.

### Navegación por teclado

| Tecla                      | Acción                                       |
| -------------------------- | -------------------------------------------- |
| `Tab` / `Shift` + `Tab`    | Entra y sale del grupo                       |
| `ArrowRight` / `ArrowDown` | Siguiente tag utilizable (vuelve al primero) |
| `ArrowLeft` / `ArrowUp`    | Tag utilizable anterior (vuelve al último)   |
| `Home` / `End`             | Primer o último tag utilizable               |
| `Delete` / `Backspace`     | Pide eliminar el tag, si es `removable`      |
| `Enter` / `Space`          | Activa `hp-tag-dismiss`, si tiene el foco    |

Las flechas no se invierten en textos de derecha a izquierda. Dentro de un campo editable, las teclas conservan su comportamiento normal.
