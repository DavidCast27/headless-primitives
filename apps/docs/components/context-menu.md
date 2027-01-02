# Context Menu <span class="hp-badge">Nuevo</span>

El componente `hp-context-menu` muestra un menú contextual posicionado en el cursor al hacer clic derecho o con `Shift+F10`. Implementa el patrón [WAI-ARIA Menu](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/).

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-context-menu` usando únicamente `@headless-primitives/utils/base.css`. El clic derecho, la navegación por teclado y la visibilidad funcionan completamente sin estilos adicionales.

> El fondo y el borde del panel los añade esta documentación para que la demo sea legible: `base.css` lo deja transparente.

<div class="hp-demo-card">
  <hp-context-menu id="bare-context-menu">
    <hp-context-menu-trigger>
      <div class="demo-cm-bare-area">
        Haz clic derecho aquí (sin estilos)
      </div>
    </hp-context-menu-trigger>
    <hp-context-menu-content>
      <hp-context-menu-item value="1">Opción 1</hp-context-menu-item>
      <hp-context-menu-item value="2">Opción 2</hp-context-menu-item>
    </hp-context-menu-content>
  </hp-context-menu>
</div>

### Con estilos personalizados

El componente estilizado usando clases CSS y variables de tema.

<div class="hp-demo-card">
  <hp-context-menu class="demo-context-menu">
    <hp-context-menu-trigger class="demo-cm-trigger">
      <div class="demo-cm-trigger-area">
        Haz clic derecho aquí
      </div>
    </hp-context-menu-trigger>
    <hp-context-menu-content class="demo-cm-content">
      <hp-context-menu-label>Acciones</hp-context-menu-label>
      <hp-context-menu-item value="copy">📋 Copiar</hp-context-menu-item>
      <hp-context-menu-item value="cut">✂️ Cortar</hp-context-menu-item>
      <hp-context-menu-item value="paste">📎 Pegar</hp-context-menu-item>
      <hp-context-menu-separator></hp-context-menu-separator>
      <hp-context-menu-item value="delete" disabled>🗑️ Eliminar</hp-context-menu-item>
    </hp-context-menu-content>
  </hp-context-menu>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-context-menu>
  <hp-context-menu-trigger>
    <div class="trigger-area">Clic derecho aquí</div>
  </hp-context-menu-trigger>
  <hp-context-menu-content class="menu-content">
    <hp-context-menu-label>Acciones</hp-context-menu-label>
    <hp-context-menu-item value="copy">Copiar</hp-context-menu-item>
    <hp-context-menu-item value="cut">Cortar</hp-context-menu-item>
    <hp-context-menu-separator></hp-context-menu-separator>
    <hp-context-menu-item value="delete" disabled>Eliminar</hp-context-menu-item>
  </hp-context-menu-content>
</hp-context-menu>
```

```css [style.css]
hp-context-menu-content[data-state="closed"] {
  display: none;
}
hp-context-menu-content[data-state="open"] {
  position: absolute;
  background: var(--vp-c-bg);
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  min-width: 160px;
  max-height: 20rem;
  overflow-y: auto;
  padding: 4px 0;
  z-index: 100;
}
hp-context-menu-item {
  padding: 6px 12px;
  cursor: pointer;
}
hp-context-menu-item:hover {
  background: var(--vp-c-bg-soft);
}
hp-context-menu-item[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}
hp-context-menu-separator {
  height: 1px;
  background: var(--vp-c-divider);
  margin: 4px 0;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-context-menu>
  <hp-context-menu-trigger>
    <div class="p-8 border-2 border-dashed rounded-lg text-center">Clic derecho aquí</div>
  </hp-context-menu-trigger>
  <hp-context-menu-content
    class="absolute z-50 bg-white border rounded-md shadow-lg min-w-[160px] max-h-80 overflow-y-auto py-1 data-[state=closed]:hidden"
  >
    <hp-context-menu-item value="copy" class="px-3 py-1.5 cursor-pointer hover:bg-gray-100"
      >Copiar</hp-context-menu-item
    >
    <hp-context-menu-item value="cut" class="px-3 py-1.5 cursor-pointer hover:bg-gray-100"
      >Cortar</hp-context-menu-item
    >
  </hp-context-menu-content>
</hp-context-menu>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/context-menu
```

```bash [npm]
npm install @headless-primitives/context-menu
```

```bash [yarn]
yarn add @headless-primitives/context-menu
```

```bash [bun]
bun add @headless-primitives/context-menu
```

:::

## Features

- ⌨️ Soporte completo de navegación por teclado (`Shift+F10`, flechas, Enter, Escape, Home, End) y búsqueda por tecleo.
- ♿️ Accesibilidad WAI-ARIA incorporada (`role="menu"`, foco real en los ítems).
- 🎨 Sin estilos visuales (Headless) — posicionamiento en las coordenadas del cursor, dentro de la ventana y del contenedor con scroll.
- 📏 Soporte para separadores y etiquetas de sección para organizar opciones.
- 🔒 Gestión de estados deshabilitados por ítem o para el menú completo.

## Anatomía

```html
<hp-context-menu>
  <hp-context-menu-trigger></hp-context-menu-trigger>
  <hp-context-menu-content>
    <hp-context-menu-label></hp-context-menu-label>
    <hp-context-menu-item value="action1"></hp-context-menu-item>
    <hp-context-menu-separator></hp-context-menu-separator>
    <hp-context-menu-item value="action2"></hp-context-menu-item>
  </hp-context-menu-content>
</hp-context-menu>
```

## API Reference

### `hp-context-menu`

Contenedor raíz del menú contextual.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                        |
| -------------------- | --------- | ----------- | -------------------------------------------------- |
| `open`               | `boolean` | `false`     | Estado abierto/cerrado del menú.                   |
| `disabled`           | `boolean` | `false`     | Impide abrir el menú y cierra el que esté abierto. |

#### Métodos

| Método            | Descripción                                                                     |
| ----------------- | ------------------------------------------------------------------------------- |
| `openMenu(edge?)` | Abre el menú con el foco en el primer ítem o, con `"last"`, en el último.       |
| `close()`         | Cierra el menú y devuelve el foco al elemento que lo tenía antes de abrirlo.    |
| `toggle()`        | Alterna entre abierto y cerrado. También desde el `click` de un botón de fuera. |

#### Eventos

| Evento         | Detalle                  | Descripción                                                                                                                                                                                       |
| -------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hp-select`    | `{ value, label, item }` | Se emite al seleccionar una opción.                                                                                                                                                               |
| `hp-highlight` | `{ value, label, item }` | Se emite al destacar una opción: al abrir el menú, al navegar con el teclado, al pasar el puntero por ella o cuando un cambio en las opciones mueve el destacado (como máximo una vez por tarea). |
| `hp-open`      | —                        | Se emite cuando el menú se abre.                                                                                                                                                                  |
| `hp-close`     | —                        | Se emite cuando el menú se cierra.                                                                                                                                                                |

#### Abrir y cerrar desde un botón de fuera

El menú se cierra al empezar la pulsación, antes del `click` del botón. Usa `toggle()` en ese `click`: sabe que esa pulsación acaba de cerrar el menú y lo deja cerrado.

```js
button.addEventListener("click", () => menu.toggle());
```

`openMenu()` y `open = true` siempre abren, también en ese `click`. Por eso, si tu página guarda su propio estado y asigna `open` (por ejemplo, `menu.open = !isOpen`), el menú se vuelve a abrir: el componente no puede distinguir ese botón de uno que solo abre. Tampoco puede si `toggle()` se llama más tarde, después de un `setTimeout` o de una petición.

### `hp-context-menu-trigger`

Área sensible al clic derecho que dispara el menú.

### `hp-context-menu-content`

Contenedor flotante que alberga los ítems del menú. Su esquina se coloca en el punto exacto del cursor. Se abre hacia la derecha y hacia abajo, o hacia la izquierda con `dir="rtl"`, y cambia de lado si no cabe y sí cabe en el otro.

El panel se coloca en la parte visible de la ventana y de los contenedores que lo recortan: los que tienen un `overflow` distinto de `visible`, `contain: paint` o `content-visibility: auto`. Al moverse por los ítems solo se desplaza el panel, no esos contenedores:

- Si no cabe en ninguno de los dos lados, se aparta del cursor lo necesario.
- Si es más grande que esa parte visible, tiene un `max-height` o un `max-width` en línea mientras está abierto. Para llegar a todos los ítems necesita `overflow-y: auto`, que `base.css` ya incluye.
- Sin un ancho propio, es tan ancho como necesita su contenido, también cerca de un borde. Si las etiquetas pueden ser largas, define un `max-width`: sin él, una sola etiqueta puede hacer el panel tan ancho como la ventana.
- Para que ese ancho no dependa de la posición, tiene también un `margin-right` y un `right` en línea mientras está abierto. Al cerrarse recupera los que hayas definido en línea.
- Si no cabe ni encima ni debajo del cursor, un encabezado o un pie fijo de la página que se pinte por encima del panel puede cubrir el primer o el último ítem.

Cuando el panel no puede mostrar el ítem que recibe el foco, el navegador desplaza los contenedores y eso cierra el menú. Ocurre si el panel no tiene `overflow-y: auto` o si su propio CSS le impide caber.

También se aplica dentro de un elemento escalado o con `zoom`. Lo que recorta un `clip-path` no se tiene en cuenta. Dentro de un elemento rotado o inclinado, al moverse por los ítems se desplazan también los contenedores.

El menú se cierra al presionar fuera de él (`pointerdown`), cuando el foco pasa a un elemento de fuera, al hacer scroll en la página o en un contenedor del trigger y al cambiar el tamaño de la ventana. Un clic sin pulsación previa, como `element.click()` o el de un lector de pantalla, también lo cierra. Al cerrarse, cierra lo que esté abierto dentro.

`Escape` cierra solo lo último que se abrió. Con el foco en el menú o en el área del trigger, la tecla sigue hasta la página ya cancelada (`event.defaultPrevented`), y el menú se cierra cuando llega a `window`: si la página la detiene antes con `stopPropagation()`, sigue abierto. Con el foco en otro lugar, la página no la recibe. Si un elemento del panel la cancela antes, el menú sigue abierto.

#### Atributos ARIA gestionados automáticamente

- `role="menu"` — Identifica el elemento como un menú de acciones.
- `data-state` — `"open"` | `"closed"` para animaciones CSS.
- `data-side` — `"inline-end"` | `"inline-start"`. El lado del cursor en el que está, según la dirección del texto.
- `data-align` — `"start"` si se abre hacia abajo, `"end"` si se abre hacia arriba.
- `aria-hidden` — Sincronizado con el estado de visibilidad.
- `tabindex="-1"` — El contenedor recibe el foco solo si ningún ítem puede tenerlo o si se presiona una etiqueta, para que las teclas sigan llegando al menú.

#### Foco

Mientras el menú está abierto, el foco está en el ítem destacado. Al cerrar, vuelve al elemento que lo tenía antes del clic derecho o de la tecla que abrió el menú, y ya está ahí cuando se emiten `hp-select` y `hp-close`. Si ese elemento era el trigger y la página lo reemplazó, vuelve al trigger actual. No vuelve si pasó a otro elemento, por ejemplo uno que se presionó fuera del menú o al que lo movió un listener de `hp-select`. Al presionar una zona vacía de la página, el foco queda en la página.

### `hp-context-menu-item`

Opción individual dentro del menú.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                   |
| -------------------- | --------- | ----------- | ----------------------------- |
| `value`              | `string`  | `""`        | Identificador único del ítem. |
| `disabled`           | `boolean` | `false`     | Deshabilita el ítem.          |

#### Atributos ARIA gestionados automáticamente

- `role="menuitem"` — Identifica el elemento como un ítem de menú.
- `aria-disabled` — Sincronizado con la propiedad `disabled`.
- `tabindex="-1"` — El menú le da el foco; nunca es una parada de tabulación.
- `data-highlighted` — Presente en el ítem que tiene el foco, el que `Enter` activa, mientras el menú está abierto. Usa `hp-context-menu-item[data-highlighted]` para estilizarlo: también lo recibe el ítem que está bajo el puntero. `base.css` le da un fondo y el anillo de foco.

### `hp-context-menu-separator`

Línea divisoria para separar grupos de ítems (`role="separator"`).

### `hp-context-menu-label`

Encabezado de sección para agrupar ítems (`role="presentation"`).

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Menu](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/).

### Navegación por teclado

| Tecla                        | Acción                                                                                                                        |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `Clic derecho` / `Shift+F10` | Abre el menú en la posición exacta del cursor.                                                                                |
| `ArrowDown`                  | Mueve el foco al siguiente ítem; del último pasa al primero.                                                                  |
| `ArrowUp`                    | Mueve el foco al ítem anterior; del primero pasa al último.                                                                   |
| `Home`                       | Salta al primer ítem del menú.                                                                                                |
| `End`                        | Salta al último ítem del menú.                                                                                                |
| Caracteres                   | Mueve el foco al siguiente ítem cuyo texto empieza por ellos. En un campo de texto dentro del panel, se escriben en el campo. |
| `Enter` / `Space`            | Selecciona el ítem destacado y cierra el menú.                                                                                |
| `Escape`                     | Cierra el menú y devuelve el foco al elemento que lo tenía antes.                                                             |
| `Tab`                        | Cierra el menú y pasa al elemento siguiente al que tenía el foco.                                                             |

### Campos dentro del menú

No se admite un `hp-select` ni un `hp-combobox` dentro del panel: `role="menu"` solo acepta ítems de menú, y un lector de pantalla puede no anunciar el campo o no dejar llegar a él. Para un panel con campos, usa [`hp-popover`](/components/popover).
