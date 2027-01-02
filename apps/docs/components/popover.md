# Popover <span class="hp-badge">Nuevo</span>

El componente `hp-popover` implementa un contenido flotante anclado a un trigger, con posicionamiento computado, devolución del foco al trigger y cierre automático. Sigue el patrón [WAI-ARIA Dialog (Non-modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-popover` usando únicamente `@headless-primitives/utils/base.css`. El click, `Escape`, la devolución del foco al trigger y `aria-expanded` funcionan completamente.

<div class="hp-demo-card">
  <hp-popover>
    <hp-popover-trigger><button>Abrir Popover</button></hp-popover-trigger>
    <hp-popover-content>
      <p>Contenido del popover sin estilos.</p>
      <button onclick="this.closest('hp-popover').close()">Cerrar</button>
    </hp-popover-content>
  </hp-popover>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-popover align="start">
    <hp-popover-trigger>
      <button class="btn btn-primary">Abrir Popover</button>
    </hp-popover-trigger>
    <hp-popover-content class="popover-content">
      <h3 class="demo-pop-title">Título del Popover</h3>
      <p class="demo-pop-body">Contenido del popover flotante con información adicional.</p>
      <button class="btn btn-secondary" onclick="this.closest('hp-popover').close()">Cerrar</button>
    </hp-popover-content>
  </hp-popover>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-popover>
  <hp-popover-trigger>
    <button class="open-popover">Abrir Popover</button>
  </hp-popover-trigger>
  <hp-popover-content class="popover-content">
    <h3>Título</h3>
    <p>Contenido del popover.</p>
    <button onclick="this.closest('hp-popover').close()">Cerrar</button>
  </hp-popover-content>
</hp-popover>
```

```css [style.css]
hp-popover {
  display: inline-block;
  position: relative;
}
hp-popover-trigger {
  display: inline-block;
}

.popover-content {
  background: white;
  padding: 16px;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  border: 1px solid #e2e8f0;
  min-width: 200px;
}

.open-popover {
  padding: 8px 16px;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-popover class="inline-block">
  <hp-popover-trigger class="inline-block">
    <button class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
      Abrir Popover
    </button>
  </hp-popover-trigger>
  <hp-popover-content class="bg-white p-4 rounded-lg shadow-lg border border-gray-200 min-w-48">
    <h3 class="font-semibold mb-2 text-gray-900">Título</h3>
    <p class="mb-3 text-sm text-gray-600">Contenido del popover.</p>
    <button
      class="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200 text-sm"
      onclick="this.closest('hp-popover').close()"
    >
      Cerrar
    </button>
  </hp-popover-content>
</hp-popover>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/popover
```

```bash [npm]
npm install @headless-primitives/popover
```

```bash [yarn]
yarn add @headless-primitives/popover
```

```bash [bun]
bun add @headless-primitives/popover
```

:::

## Features

- ⌨️ `Escape` cierra el popover y, si el foco está en el contenido o en ningún elemento, lo lleva al trigger.
- ♿️ `role="dialog"`, `aria-expanded` y `aria-controls` gestionados automáticamente.
- 🎨 Sin estilos visuales (Headless) — posicionamiento computado automático.
- 📐 Alineamiento horizontal configurable (`start` / `end`) con flip vertical automático.
- 🖱️ Click fuera, hacer scroll en la página o en un contenedor del trigger, o cambiar el tamaño de la ventana cierran el popover.

## Anatomía

```html
<hp-popover>
  <hp-popover-trigger></hp-popover-trigger>
  <hp-popover-content></hp-popover-content>
</hp-popover>
```

## API Reference

### `hp-popover`

Contenedor principal que coordina trigger y content con posicionamiento computado.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                 | Por Defecto | Descripción                                                                                                                |
| -------------------- | -------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| `align`              | `"start"` \| `"end"` | `"start"`   | Borde del trigger con el que se alinea el content, según la dirección del texto. Con `dir="rtl"`, `"start"` es el derecho. |

#### Eventos

| Evento     | Detalle | Descripción                           |
| ---------- | ------- | ------------------------------------- |
| `hp-open`  | —       | Se emite cuando el popover se abre.   |
| `hp-close` | —       | Se emite cuando el popover se cierra. |

#### Métodos

| Método     | Descripción                    |
| ---------- | ------------------------------ |
| `open()`   | Abre el popover.               |
| `close()`  | Cierra el popover.             |
| `toggle()` | Alterna el estado del popover. |

Puedes llamarlos desde el clic de un botón que está fuera del popover: el clic que lo abre no lo cierra.

#### Al moverlo en el DOM

Un popover abierto que se mueve, o que se quita y se vuelve a añadir, sigue abierto. No emite ningún evento.

### `hp-popover-trigger`

Elemento que abre/cierra el popover al hacer click.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. |

#### Atributos ARIA gestionados automáticamente

- `tabindex="0"` — Habilitado cuando no está deshabilitado.
- `aria-expanded` — `"true"` abierto / `"false"` cerrado.
- `aria-controls` — ID del content cuando abierto.
- `aria-disabled="true"` — Presente mientras el trigger está deshabilitado. Un trigger deshabilitado no abre ni cierra el popover.

### `hp-popover-content`

Contenido flotante no modal con posicionamiento computado. No tiene focus trap: el foco puede salir del popover, que sigue abierto.

#### Atributos ARIA gestionados automáticamente

- `role="dialog"` — Siempre presente.
- `aria-hidden` — `"true"` cerrado / `"false"` abierto.
- `data-state` — `"open"` | `"closed"`.
- `data-side` — `"bottom"` | `"top"` (calculado automáticamente).
- `data-align` — Refleja el valor de `align`.
- `data-hp-overlay-content` — Presente siempre (usado por `base.css` para la visibilidad y el posicionamiento fijo).
- `id` — Generado automáticamente si no proporcionado.

#### Separación y ancho

El content se abre a 8px del trigger. Un `margin` se suma a esa distancia: `margin-top` cuando está debajo y `margin-bottom` cuando está encima. Los laterales lo separan del borde con el que se alinea.

```css
hp-popover-content {
  margin-block: 4px;
}
```

`translate` y `transform` también lo mueven, pero con ellos el backdrop de un modal abierto dentro del content, como un `hp-dialog`, cubre solo el content y no la ventana.

`base.css` le da el ancho de su texto, hasta `100vw - 16px`. Cámbialo con `width` o `max-width`.

Si tu CSS está dentro de un `@layer`, como las utilidades de Tailwind v4, `base.css` tiene prioridad porque no usa capas. En ese caso necesitas `!important`: por ejemplo, `w-80!` o `max-w-sm!`.

#### Cuando no cabe

El content se queda a 8px de los lados de la ventana y se abre hacia arriba si no cabe debajo. Dentro de un contenedor con `transform` que recorta, como un `hp-dialog` con scroll, se queda en la parte visible del contenedor.

Si cabe en la ventana, pero ni debajo ni encima del trigger, se desplaza y puede cubrirlo. Se cierra con `Escape` o con un clic fuera. Durante el primer medio segundo, un clic donde está el trigger cubierto no pulsa nada del content, así que un doble clic no activa un botón sin querer, ni un segundo toque mueve un slider. Después pulsa lo que hay encima.

Si es más alto que la parte visible, se queda junto al trigger. Con `overflow-y: auto` en `hp-popover-content`, en cambio, se acorta al lado con más espacio, tiene scroll y no cubre el trigger. Ese `overflow` recorta los paneles que se abren dentro, como el de un `hp-select`.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Dialog (Non-modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

### Navegación por teclado

| Tecla             | Acción                                                                                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter` / `Space` | Abre/cierra el popover desde el trigger.                                                                                                                 |
| `Escape`          | Cierra el popover. Si el foco está en el contenido o en ningún elemento, lo lleva al trigger.                                                            |
| `Tab`             | Recorre los elementos focusables del popover y continúa con el resto de la página. El popover sigue abierto, salvo que mover el foco desplace la página. |

Al abrirse, el popover no mueve el foco. Desde el trigger, `Tab` lo lleva al contenido.

`Escape` cierra un solo nivel. Si lo usa un componente abierto dentro del popover, como un `hp-select` o un `hp-dialog`, se cierra ese componente y el popover sigue abierto. Si el popover está dentro de un `hp-dialog`, el primer `Escape` cierra el popover y el siguiente, el diálogo. El `Escape` que cancela un texto en composición, por ejemplo en japonés, tampoco lo cierra.

Si abres un modal propio que no es un `<dialog>`, pon `inert` en el resto de la página. Un popover que queda dentro de un elemento con `inert` no usa el `Escape`: lo recibe tu modal, y el popover sigue abierto. Si solo está inerte otro popover abierto dentro de él, tampoco lo usa: al cerrarse, lo cerraría también. Un clic en el modal sí lo cierra, como cualquier clic fuera. Con `aria-hidden` y sin `inert`, el popover sigue usando el `Escape`.

### Clic fuera

Un clic cierra el popover si empieza y termina fuera de él y de su trigger. Seleccionar texto del contenido y soltar el botón fuera no lo cierra. Se cierra después de los manejadores de ese clic, así que un test que comprueba el estado tiene que esperar una tarea después de `click()`.

`stopPropagation()` no evita que un clic fuera lo cierre. Si tienes un panel propio en `<body>`, como un selector de fechas, y quieres que el popover siga abierto al usarlo, llama a `open()` en el clic del panel:

```js
datePicker.addEventListener("click", () => popover.open());
```

Vale si la llamada ocurre durante ese clic. Si un botón de fuera alterna el popover después de una espera, como un `fetch`, el clic ya lo ha cerrado y `toggle()` lo abre otra vez: lee el estado antes de la espera y llama después a `open()` o a `close()`.

Al cerrarse, el popover cierra antes lo que esté abierto dentro, como otro popover o un `hp-select`, y cada uno emite su `hp-close`.

Mientras haya un `hp-dialog`, `hp-alert-dialog` o `hp-drawer` abierto dentro del popover, hacer scroll o cambiar el tamaño de la ventana no lo cierra.
