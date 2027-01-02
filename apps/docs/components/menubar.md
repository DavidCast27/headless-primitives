# Menubar <span class="hp-badge">Nuevo</span>

`hp-menubar` es una barra de menús como la de una aplicación de escritorio (Archivo, Editar, Ver), con submenús, ítems marcables y búsqueda por tecleo. Sigue el patrón [WAI-ARIA Menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/) y mueve el foco real del DOM, sin `aria-activedescendant`.

## Demostración

### Sin estilos (solo base.css)

`base.css` coloca la barra en fila, posiciona los paneles y oculta los cerrados.

> Para que la demo sea legible, esta documentación añade el fondo, el borde y el relleno vertical de los paneles, el relleno lateral de triggers e ítems y la línea del separador, con sus márgenes. Nada de eso viene de `base.css`.

<div class="hp-demo-card">
  <hp-menubar class="mbr-docs-plain" aria-label="Menú de ejemplo sin estilos">
    <hp-menubar-menu value="file">
      <hp-menubar-trigger>Archivo</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-item value="new">Nuevo</hp-menubar-item>
        <hp-menubar-item value="open">Abrir</hp-menubar-item>
        <hp-separator></hp-separator>
        <hp-menubar-sub>
          <hp-menubar-sub-trigger>Compartir ›</hp-menubar-sub-trigger>
          <hp-menubar-sub-content>
            <hp-menubar-item value="email">Correo</hp-menubar-item>
            <hp-menubar-item value="link">Enlace</hp-menubar-item>
          </hp-menubar-sub-content>
        </hp-menubar-sub>
      </hp-menubar-content>
    </hp-menubar-menu>
    <hp-menubar-menu value="edit">
      <hp-menubar-trigger>Editar</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-item value="undo">Deshacer</hp-menubar-item>
        <hp-menubar-item value="redo" disabled>Rehacer</hp-menubar-item>
      </hp-menubar-content>
    </hp-menubar-menu>
  </hp-menubar>
</div>

### Con estilos personalizados

El menú **Ver** tiene un ítem marcable y un grupo de opciones. `Space` cambia el valor sin cerrar el menú.

<div class="hp-demo-card">
  <hp-menubar class="mbr-docs" aria-label="Menú principal">
    <hp-menubar-menu value="file">
      <hp-menubar-trigger>Archivo</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-item value="new">Nuevo</hp-menubar-item>
        <hp-menubar-item value="open">Abrir</hp-menubar-item>
        <hp-separator></hp-separator>
        <hp-menubar-sub>
          <hp-menubar-sub-trigger>Compartir</hp-menubar-sub-trigger>
          <hp-menubar-sub-content>
            <hp-menubar-item value="email">Correo</hp-menubar-item>
            <hp-menubar-item value="link">Enlace</hp-menubar-item>
          </hp-menubar-sub-content>
        </hp-menubar-sub>
        <hp-separator></hp-separator>
        <hp-menubar-item value="print" disabled>Imprimir</hp-menubar-item>
      </hp-menubar-content>
    </hp-menubar-menu>
    <hp-menubar-menu value="edit">
      <hp-menubar-trigger>Editar</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-item value="undo">Deshacer</hp-menubar-item>
        <hp-menubar-item value="redo">Rehacer</hp-menubar-item>
      </hp-menubar-content>
    </hp-menubar-menu>
    <hp-menubar-menu value="view">
      <hp-menubar-trigger>Ver</hp-menubar-trigger>
      <hp-menubar-content>
        <hp-menubar-checkbox-item value="toolbar" checked>Barra de herramientas</hp-menubar-checkbox-item>
        <hp-separator></hp-separator>
        <hp-menubar-radio-group value="100" aria-label="Zoom">
          <hp-menubar-radio-item value="50">50 %</hp-menubar-radio-item>
          <hp-menubar-radio-item value="100">100 %</hp-menubar-radio-item>
          <hp-menubar-radio-item value="200">200 %</hp-menubar-radio-item>
        </hp-menubar-radio-group>
      </hp-menubar-content>
    </hp-menubar-menu>
  </hp-menubar>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-menubar class="menubar" aria-label="Main">
  <hp-menubar-menu value="file">
    <hp-menubar-trigger>File</hp-menubar-trigger>
    <hp-menubar-content>
      <hp-menubar-item value="new">New</hp-menubar-item>
      <hp-separator></hp-separator>
      <hp-menubar-sub>
        <hp-menubar-sub-trigger>Share</hp-menubar-sub-trigger>
        <hp-menubar-sub-content>
          <hp-menubar-item value="email">Email</hp-menubar-item>
        </hp-menubar-sub-content>
      </hp-menubar-sub>
    </hp-menubar-content>
  </hp-menubar-menu>
  <hp-menubar-menu value="view">
    <hp-menubar-trigger>View</hp-menubar-trigger>
    <hp-menubar-content>
      <hp-menubar-checkbox-item value="toolbar" checked>Toolbar</hp-menubar-checkbox-item>
      <hp-menubar-radio-group value="100" aria-label="Zoom">
        <hp-menubar-radio-item value="100">100%</hp-menubar-radio-item>
        <hp-menubar-radio-item value="200">200%</hp-menubar-radio-item>
      </hp-menubar-radio-group>
    </hp-menubar-content>
  </hp-menubar-menu>
</hp-menubar>
```

```css [style.css]
.menubar {
  gap: 4px;
  padding: 4px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
}

.menubar :is(hp-menubar-content, hp-menubar-sub-content) {
  min-width: 12rem;
  padding: 4px;
  color: #111827;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 8px;
}

/* :where() lets the trigger rule below win; hidden items must stay hidden */
.menubar :where([role^="menuitem"]:not([hidden])) {
  display: block;
  padding-block: 6px;
  padding-inline: 28px 12px;
  border-radius: 4px;
  cursor: pointer;
  user-select: none;
}

.menubar hp-menubar-trigger {
  padding-inline: 12px;
}

.menubar hp-menubar-trigger[data-state="open"],
.menubar hp-menubar-sub-trigger[data-state="open"],
.menubar [data-highlighted] {
  color: #111827;
  background: #f3f4f6;
}

.menubar [aria-disabled="true"] {
  opacity: 0.45;
  cursor: not-allowed;
}

/* "›" is a mirrored character: in RTL the browser draws it as "‹" */
.menubar hp-menubar-sub-trigger::after {
  content: "›" / "";
  float: inline-end;
}

.menubar [data-state="checked"]::before {
  content: "✓" / "";
  float: inline-start;
  margin-inline-start: -18px;
}

.menubar hp-separator {
  display: block;
  height: 1px;
  margin: 4px 0;
  background: #e5e7eb;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-menubar class="gap-1 rounded-lg border border-gray-300 p-1" aria-label="Main">
  <hp-menubar-menu value="view">
    <hp-menubar-trigger
      class="cursor-pointer rounded px-3 py-1.5 data-[state=open]:bg-gray-100 data-[state=open]:text-gray-900"
      >View</hp-menubar-trigger
    >
    <hp-menubar-content
      class="min-w-48 rounded-lg border border-gray-300 bg-white p-1 text-gray-900"
    >
      <hp-menubar-checkbox-item
        class="cursor-pointer rounded px-3 py-1.5 data-[highlighted]:bg-gray-100 data-[highlighted]:text-gray-900 data-[state=checked]:font-semibold"
        value="toolbar"
        checked
        >Toolbar</hp-menubar-checkbox-item
      >
      <hp-separator class="my-1 block h-px bg-gray-200"></hp-separator>
      <hp-menubar-item
        class="cursor-pointer rounded px-3 py-1.5 data-[highlighted]:bg-gray-100 data-[highlighted]:text-gray-900 aria-disabled:opacity-45"
        value="reload"
        >Reload</hp-menubar-item
      >
    </hp-menubar-content>
  </hp-menubar-menu>
</hp-menubar>
```

:::

`base.css` no usa `@layer`, así que gana a las utilidades de Tailwind v4 en lo que define: `display` de la barra, triggers, ítems, grupos, submenús y paneles, y `position`, `z-index`, `top`, `left` y `width` de los paneles. Para el ancho de un panel usa `min-w-*`. `hp-separator` sí necesita `block`.

</Flavor>

</CodeSnippet>

## Cuándo usarlo

| Componente                                          | Úsalo para                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------ |
| `hp-menubar`                                        | Los comandos de una aplicación, repartidos en varios menús siempre a la vista. |
| [`hp-dropdown-menu`](/components/dropdown-menu)     | Las acciones de un solo botón.                                                 |
| [`hp-navigation-menu`](/components/navigation-menu) | La navegación de un sitio: enlaces a páginas o secciones.                      |

No uses un menubar para navegar por un sitio. Los roles de menú prometen comandos y un manejo de teclado propio de aplicaciones.

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/menubar @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/menubar @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/menubar @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/menubar @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
Las reglas que colocan la barra en fila, posicionan los paneles y ocultan los cerrados viven en `base.css`.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/menubar";
```

Los separadores son `hp-separator`, de su propio paquete. `menubar` no depende de él: instálalo e impórtalo si lo usas. `base.css` no le da aspecto, así que necesita tus estilos o la hoja opcional.

```bash
pnpm add @headless-primitives/separator
```

```js
import "@headless-primitives/separator";
```

### Hoja de estilos opcional

El paquete `@headless-primitives/styles` incluye colores, marcas de los ítems, la flecha de los submenús, los separadores dentro de un panel y soporte para forced colors.

```bash
pnpm add @headless-primitives/styles
```

```js
import "@headless-primitives/styles/menubar.css";
```

La hoja no usa `@layer`. Para cambiar algo, escribe un selector de igual o mayor especificidad y cárgalo después.

La hoja reserva el espacio de las marcas en los paneles con ítems marcables. Estos pueden estar dentro de hasta dos envoltorios, como un `<div role="group">` alrededor de un `hp-menubar-radio-group`. Con más niveles, la marca se superpone al texto.

## Features

- ⌨️ Teclado completo según el patrón Menubar, con búsqueda por tecleo y soporte de derecha a izquierda.
- 🗂️ Submenús anidados que se abren con teclado, clic o hover.
- ☑️ Ítems de tipo checkbox y grupos de opciones excluyentes.
- 📐 Paneles posicionados automáticamente, que cambian de lado o se desplazan para quedar dentro de la ventana y del contenedor.
- 🎨 Sin estilos visuales (Headless).

## Anatomía

```html
<hp-menubar>
  <hp-menubar-menu>
    <hp-menubar-trigger></hp-menubar-trigger>
    <hp-menubar-content>
      <hp-menubar-item></hp-menubar-item>
      <hp-separator></hp-separator>
      <hp-menubar-checkbox-item></hp-menubar-checkbox-item>
      <hp-menubar-radio-group>
        <hp-menubar-radio-item></hp-menubar-radio-item>
      </hp-menubar-radio-group>
      <hp-menubar-sub>
        <hp-menubar-sub-trigger></hp-menubar-sub-trigger>
        <hp-menubar-sub-content>
          <hp-menubar-item></hp-menubar-item>
        </hp-menubar-sub-content>
      </hp-menubar-sub>
    </hp-menubar-content>
  </hp-menubar-menu>
</hp-menubar>
```

Los ítems marcables son elementos propios, no `hp-checkbox` ni `hp-radio`. Esos son controles de formulario, con roles que no son válidos dentro de un menú y un manejo de teclado que choca con el de este.

## API Reference

Las propiedades no se reflejan en atributos HTML: un selector como `[checked]` o `[open]` no sigue el estado. Para estilizar, usa los atributos `data-*` y ARIA de la tabla [Atributos gestionados](#atributos-gestionados-automaticamente).

### `hp-menubar`

La barra. Decide qué menú está abierto. Dale un nombre accesible con `aria-label` o `aria-labelledby`.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                                                                                 |
| -------------------- | --------- | ----------- | --------------------------------------------------------------------------------------------------------------------------- |
| `value`              | `string`  | `""`        | `value` del menú abierto, o `""` si todos están cerrados. Asignarlo abre o cierra sin mover el foco a los ítems.            |
| `disabled`           | `boolean` | `false`     | Impide abrir menús, cierra el que esté abierto y deja la barra sin parada de tabulación. Asignar `value` sigue funcionando. |

| Evento            | Detalle             | Descripción                               |
| ----------------- | ------------------- | ----------------------------------------- |
| `hp-value-change` | `{ value: string }` | El usuario abrió, cambió o cerró un menú. |

### `hp-menubar-menu`

Empareja un trigger con su panel.

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                                        |
| -------------------- | -------- | ----------- | ------------------------------------------------------------------ |
| `value`              | `string` | generado    | Identifica el menú en `hp-menubar.value`. Si falta, se genera uno. |

### `hp-menubar-trigger`

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                      |
| -------------------- | --------- | ----------- | ------------------------------------------------ |
| `disabled`           | `boolean` | `false`     | Las flechas lo saltan y el clic no abre su menú. |

### `hp-menubar-content`

El panel de un menú. No tiene propiedades propias.

### `hp-menubar-item`

Una acción. Al activarla se cierran todos los menús y el foco vuelve al trigger.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                        |
| -------------------- | --------- | ----------- | ---------------------------------- |
| `value`              | `string`  | `""`        | Identifica el ítem en `hp-select`. |
| `disabled`           | `boolean` | `false`     | Se salta y no se puede activar.    |

| Evento      | Detalle                  | Descripción                |
| ----------- | ------------------------ | -------------------------- |
| `hp-select` | `{ value, label, item }` | El usuario activó el ítem. |

### `hp-menubar-checkbox-item`

Una opción que se activa y desactiva.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                        |
| -------------------- | --------- | ----------- | ---------------------------------- |
| `checked`            | `boolean` | `false`     | Si está marcado.                   |
| `value`              | `string`  | `""`        | Identifica el ítem en `hp-select`. |
| `disabled`           | `boolean` | `false`     | Se salta y no se puede activar.    |

| Evento      | Detalle                  | Descripción                      |
| ----------- | ------------------------ | -------------------------------- |
| `hp-change` | `{ checked: boolean }`   | El usuario cambió `checked`.     |
| `hp-select` | `{ value, label, item }` | Se emite después de `hp-change`. |

### `hp-menubar-radio-group`

Agrupa opciones excluyentes. Dale un nombre con `aria-label`.

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                      |
| -------------------- | -------- | ----------- | ------------------------------------------------ |
| `value`              | `string` | `""`        | `value` del ítem seleccionado, o `""` si no hay. |

| Evento      | Detalle             | Descripción                      |
| ----------- | ------------------- | -------------------------------- |
| `hp-change` | `{ value: string }` | El usuario seleccionó otro ítem. |

### `hp-menubar-radio-item`

Una opción del grupo. No tiene `checked`: está marcada cuando su `value` coincide con el del grupo, así que necesita un `value` no vacío.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                          |
| -------------------- | --------- | ----------- | ------------------------------------ |
| `value`              | `string`  | `""`        | Valor que toma el grupo al elegirla. |
| `disabled`           | `boolean` | `false`     | Se salta y no se puede activar.      |

| Evento      | Detalle                  | Descripción                                                  |
| ----------- | ------------------------ | ------------------------------------------------------------ |
| `hp-select` | `{ value, label, item }` | El usuario activó el ítem, aunque ya estuviera seleccionado. |

### `hp-menubar-sub`

Empareja un sub-trigger con su panel. Va dentro de un panel, y se puede anidar.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                                                  |
| -------------------- | --------- | ----------- | -------------------------------------------------------------------------------------------- |
| `open`               | `boolean` | `false`     | Si el submenú está abierto. Asignado con el menú cerrado, se aplica cuando ese menú se abre. |

Abrir o cerrar un submenú no emite eventos.

### `hp-menubar-sub-trigger`

El ítem que abre un submenú. No es una acción: nunca emite `hp-select`.

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                     |
| -------------------- | --------- | ----------- | --------------------------------------------------------------- |
| `disabled`           | `boolean` | `false`     | El usuario no puede abrir el submenú. `open` sigue funcionando. |

### `hp-menubar-sub-content`

El panel de un submenú. No tiene propiedades propias.

## Eventos

Todos burbujean, así que puedes escucharlos en `hp-menubar`. Solo se emiten por acciones del usuario, no al asignar una propiedad desde código. La excepción es `disabled`: si cierra un menú abierto, se emite `hp-value-change`.

| Evento            | Lo emite         | Detalle                  |
| ----------------- | ---------------- | ------------------------ |
| `hp-value-change` | `hp-menubar`     | `{ value }`              |
| `hp-select`       | el ítem activado | `{ value, label, item }` |
| `hp-change`       | ítem checkbox    | `{ checked }`            |
| `hp-change`       | grupo de radio   | `{ value }`              |

`label` es el texto del ítem sin espacios en los extremos, o `null` si no tiene. Incluye cualquier texto interior, como un atajo de teclado. `item` es el elemento.

```js
const menubar = document.querySelector("hp-menubar");

menubar.addEventListener("hp-value-change", (event) => {
  console.log(event.detail.value === "" ? "closed" : `open: ${event.detail.value}`);
});

menubar.addEventListener("hp-select", (event) => {
  console.log(event.detail.value, event.detail.label);
});

// Two elements emit hp-change: check which one
menubar.addEventListener("hp-change", (event) => {
  if (event.target.matches("hp-menubar-radio-group")) console.log(event.detail.value);
  else console.log(event.target.value, event.detail.checked);
});
```

### Mantener el menú abierto

Llama a `preventDefault()` en `hp-select`:

```js
menubar.addEventListener("hp-select", (event) => {
  if (event.detail.value === "zoom-in") event.preventDefault();
});
```

En un ítem checkbox o radio, esto mantiene el menú abierto pero no deshace el cambio.

### No hay `hp-open` ni `hp-close`

Para saber si un menú está abierto, usa `hp-value-change` en `hp-menubar`. Un `hp-close` que burbujeara desde un menubar dentro de un diálogo cerraría el diálogo.

## Comportamiento

- Activar un ítem lleva el foco al trigger, emite los eventos y cierra todos los menús. Así, un diálogo abierto desde `hp-select` devuelve el foco al trigger al cerrarse. Si cancelas `hp-select`, el foco vuelve al ítem.
- `Space` en un ítem checkbox o radio mantiene el menú abierto y el foco en el ítem; `Enter` y el clic lo cierran.
- Si el foco vuelve a un ítem cuyo menú ya se cerró, lo recibe el trigger de ese menú. Así, un diálogo abierto mientras el foco estaba en un ítem devuelve el foco al trigger al cerrarse, tanto `hp-dialog` como un `<dialog>` nativo.
- Asignar `value` no mueve el foco a los ítems. Si el foco estaba en el menú que se cierra, en su panel o en su trigger, pasa al trigger del menú que se abre.
- Pasar el puntero por otro trigger cambia de menú solo si ya hay uno abierto. En pantallas táctiles no hay hover.
- Un submenú se abre 100 ms después de posar el puntero en su sub-trigger y se cierra 300 ms después de abandonarlo, lo que da tiempo a llegar en diagonal.
- Un clic fuera de los paneles y de los triggers habilitados, o llevar el foco fuera, cierra el menú sin mover el foco. Se cierra al empezar la pulsación. Un clic sin pulsación previa, como `element.click()` o el de un lector de pantalla, también lo cierra, y el foco que estaba en el menú vuelve al trigger.
- `Escape` cierra un solo panel, el último que se abrió, también si el menú se abrió con `value` y el foco está fuera. Con el foco en el menubar, la tecla sigue hasta la página ya cancelada (`event.defaultPrevented`), y el panel se cierra cuando llega a `window`: si la página la detiene antes con `stopPropagation()`, sigue abierto. Con el foco en otro lugar, la página no la recibe. Si un elemento del panel la cancela antes, el menú sigue abierto.
- Los triggers e ítems deshabilitados u ocultos se saltan.
- La búsqueda por tecleo compara con el principio del texto y se reinicia tras 500 ms. Repetir un carácter recorre las coincidencias.

## Estilos y límites

### Campos dentro de un menú

No se admite un `hp-select` ni un `hp-combobox` dentro de un panel: `role="menu"` solo acepta ítems de menú, y un lector de pantalla puede no anunciar el campo o no dejar llegar a él. Para un panel con campos, usa [`hp-popover`](/components/popover).

### Junto a un toolbar

Coloca el menubar junto a un `hp-toolbar`, no dentro: el toolbar se queda con la única parada de tabulación y con las flechas.

### Los paneles no tienen `overflow`

`base.css` no lo define a propósito. Si lo añades a un panel, sus submenús anidados quedan recortados.

Por eso un panel nunca se acorta. Si no cabe ni debajo ni encima de su trigger, se desplaza y puede cubrirlo: se cierra con `Escape`, con `Tab` o con un clic fuera. Si es más alto que la parte visible, se queda junto a su trigger, y para ver el resto hay que desplazar la página o el contenedor.

Durante el primer medio segundo, un clic donde está el trigger cubierto no elige ningún item, así que un doble clic no activa nada. Después elige el item que hay encima.

Si un menú no tiene submenús, puedes dar a su panel `overflow-y: auto`. Entonces se acorta al lado con más espacio, tiene scroll y no cubre el trigger.

Un contenedor que recorta limita el espacio de los paneles. La hoja opcional de diálogo pone `overflow-y: auto` en `hp-dialog-content`, así que los menús abiertos dentro de `hp-dialog` se quedan dentro de la caja, y cubren el trigger si no caben a su lado.

Si el contenido del diálogo **siempre cabe en la ventana**, puedes quitar el recorte:

```css
hp-dialog-content.has-menubar {
  overflow: visible;
}
```

Usa esto solo en ese caso. El diálogo deja de tener scroll y `hp-dialog` bloquea el del `body`, así que lo que no quepa se pinta fuera de la caja y no se puede alcanzar.

Con contenido largo, haz scroll en un envoltorio interior que no contenga el menubar:

```html
<hp-dialog-content class="has-menubar">
  <hp-dialog-title>Document</hp-dialog-title>
  <hp-menubar aria-label="Main">…</hp-menubar>
  <div class="dialog-body">…</div>
</hp-dialog-content>
```

```css
hp-dialog-content.has-menubar {
  display: flex;
  flex-direction: column;
  overflow: visible;
}
hp-dialog-content.has-menubar > .dialog-body {
  min-height: 0;
  overflow-y: auto;
}
```

### Paneles cerrados

Los paneles cerrados tienen `display: none`. Si defines `display` en un panel, limítalo al estado abierto, o el panel cerrado se verá:

```css
.menubar hp-menubar-content[data-state="open"] {
  display: grid;
}
```

Una animación de salida necesita `transition-behavior: allow-discrete` en `display`:

```css
.menubar hp-menubar-content {
  opacity: 0;
  transition-property: opacity, display;
  transition-duration: 150ms;
  transition-behavior: allow-discrete;
}
.menubar hp-menubar-content[data-state="open"] {
  opacity: 1;
}
```

La hoja opcional ya anima la entrada de los paneles.

### Posición

El componente escribe `left` y `top` en el estilo en línea de cada panel y, si hacen falta, `right` y `margin-right`, que recuperan tu valor al cerrarse. No definas `left` ni `top` en tu CSS. Para separar un submenú de su panel, usa `margin-inline`: cuenta el margen del lado que queda junto al trigger.

### Atributos gestionados automáticamente

| Atributo           | Elementos                                     | Valor                                |
| ------------------ | --------------------------------------------- | ------------------------------------ |
| `data-state`       | triggers, sub-triggers y paneles              | `"open"` \| `"closed"`               |
| `data-state`       | ítems checkbox y radio                        | `"checked"` \| `"unchecked"`         |
| `data-side`        | `hp-menubar-content`                          | `"bottom"` \| `"top"`                |
| `data-side`        | `hp-menubar-sub-content`                      | `"inline-end"` \| `"inline-start"`   |
| `data-align`       | paneles                                       | `"start"` \| `"end"`                 |
| `data-highlighted` | ítems y sub-triggers                          | Presente en el que tiene el foco.    |
| `role`             | `hp-menubar`                                  | `menubar`                            |
| `role`             | triggers, ítems y sub-triggers                | `menuitem`                           |
| `role`             | ítems checkbox / radio                        | `menuitemcheckbox` / `menuitemradio` |
| `role`             | paneles                                       | `menu`                               |
| `role`             | grupo de radio                                | `group`                              |
| `role`             | `hp-menubar-menu` y `hp-menubar-sub`          | `none`                               |
| `aria-haspopup`    | triggers y sub-triggers                       | `menu`                               |
| `aria-expanded`    | triggers y sub-triggers                       | `"true"` \| `"false"`                |
| `aria-controls`    | triggers y sub-triggers                       | `id` de su panel.                    |
| `aria-labelledby`  | paneles                                       | `id` de su trigger.                  |
| `aria-checked`     | ítems checkbox y radio                        | `"true"` \| `"false"`                |
| `aria-disabled`    | triggers, ítems y sub-triggers deshabilitados | `"true"`                             |
| `tabindex`         | triggers                                      | `0` en uno, `-1` en el resto.        |
| `tabindex`         | ítems, sub-triggers y paneles                 | `-1`                                 |

Cada elemento del paquete lleva además `data-hp-component` con su nombre sin el prefijo `hp-`.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/). La barra es horizontal; no hay variante vertical.

### Navegación por teclado

| Tecla                                                 | En un trigger                                                         | En un panel                                                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `←` / `→`                                             | Trigger anterior o siguiente. Si había un menú abierto, abre el suyo. | Cierra o abre un submenú. Si no hay, pasa al menú de al lado.                                                                       |
| `↓`                                                   | Abre el menú y enfoca el primer ítem.                                 | Ítem siguiente, en círculo.                                                                                                         |
| `↑`                                                   | Abre el menú y enfoca el último ítem.                                 | Ítem anterior, en círculo.                                                                                                          |
| `Enter` / `Space`                                     | Abre el menú y enfoca el primer ítem.                                 | Activa el ítem o abre el submenú.                                                                                                   |
| `Home` / `End`                                        | Primer o último trigger.                                              | Primer o último ítem.                                                                                                               |
| `Escape`                                              | Cierra el menú abierto.                                               | Cierra este panel y enfoca su trigger.                                                                                              |
| `Tab`                                                 | Sale del menubar.                                                     | Cierra todo y sigue desde el menubar.                                                                                               |
| Carácter                                              | Trigger que empieza así.                                              | Ítem que empieza así.                                                                                                               |
| Con el foco en un control del panel que no es un ítem | No aplica.                                                            | El control recibe las teclas que usa, salvo `Escape` y `Tab`. Desde un campo de una sola línea de texto, `↓` y `↑` van a los ítems. |

En contextos de derecha a izquierda, `←` y `→` se invierten. La barra tiene una sola parada de tabulación mientras haya algún trigger habilitado.
