# Select <span class="hp-badge">Nuevo</span>

El componente `hp-select` implementa el patrón [WAI-ARIA Select-only Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/), con popup anchored, navegación completa por teclado con `aria-activedescendant` y soporte nativo de formularios HTML.

## Demostración

### Sin estilos (solo base.css)

> El fondo y el borde del panel los añade esta documentación para que la demo sea legible: `base.css` lo deja transparente.

<div class="hp-demo-card">
  <hp-select>
    <hp-select-trigger>
      <hp-select-value></hp-select-value>
    </hp-select-trigger>
    <hp-select-content>
      <hp-select-item value="apple">Apple</hp-select-item>
      <hp-select-item value="banana">Banana</hp-select-item>
      <hp-select-item value="cherry">Cherry</hp-select-item>
    </hp-select-content>
  </hp-select>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-select class="demo-select" placeholder="Selecciona una fruta">
    <hp-select-trigger class="demo-trigger">
      <hp-select-value class="demo-value"></hp-select-value>
      <span class="demo-icon">▼</span>
    </hp-select-trigger>
    <hp-select-content class="demo-content">
      <hp-select-item value="apple">🍎 Apple</hp-select-item>
      <hp-select-item value="banana">🍌 Banana</hp-select-item>
      <hp-select-item value="cherry">🍒 Cherry</hp-select-item>
      <hp-select-item value="date" disabled>📅 Date (deshabilitado)</hp-select-item>
      <hp-select-item value="elderberry">🫐 Elderberry</hp-select-item>
    </hp-select-content>
  </hp-select>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-select name="fruit" placeholder="Elige una fruta">
  <hp-select-trigger>
    <hp-select-value></hp-select-value>
    <span aria-hidden="true">▼</span>
  </hp-select-trigger>
  <hp-select-content>
    <hp-select-item value="apple">Manzana</hp-select-item>
    <hp-select-item value="banana">Plátano</hp-select-item>
    <hp-select-item value="date" disabled>Dátil</hp-select-item>
  </hp-select-content>
</hp-select>
```

```css [style.css]
hp-select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 1rem;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  cursor: pointer;
}

hp-select-trigger[aria-expanded="true"] {
  border-color: #3b82f6;
  box-shadow: 0 0 0 1px #3b82f6;
}

hp-select-content[data-state="closed"] {
  display: none;
}

hp-select-item[aria-selected="true"] {
  background: #eff6ff;
  color: #3b82f6;
  font-weight: 500;
}

hp-select-item[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-select name="fruit" placeholder="Elige una fruta" class="w-full max-w-xs">
  <hp-select-trigger
    class="flex items-center justify-between gap-2 w-full px-4 py-2 text-sm bg-white border border-gray-300 rounded-md cursor-pointer hover:border-blue-500"
  >
    <hp-select-value class="flex-1 truncate"></hp-select-value>
    <span aria-hidden="true">▼</span>
  </hp-select-trigger>
  <hp-select-content
    class="absolute z-50 min-w-full max-h-48 overflow-y-auto mt-1 bg-white border border-gray-300 rounded-md shadow-lg"
  >
    <hp-select-item value="apple" class="px-4 py-2 text-sm cursor-pointer hover:bg-gray-100"
      >Manzana</hp-select-item
    >
    <hp-select-item value="banana" class="px-4 py-2 text-sm cursor-pointer hover:bg-gray-100"
      >Plátano</hp-select-item
    >
  </hp-select-content>
</hp-select>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/select
```

```bash [npm]
npm install @headless-primitives/select
```

```bash [yarn]
yarn add @headless-primitives/select
```

```bash [bun]
bun add @headless-primitives/select
```

:::

## Features

- ⌨️ Navegación completa: flechas, `Home`, `End`, `Escape`, `Enter`/`Space`, `Tab`.
- ♿️ `role="combobox"`, `role="listbox"`, `role="option"`, `aria-expanded` y `aria-selected` automáticos.
- 🎨 Sin estilos visuales (Headless) — posicionamiento computado automático.
- 📋 Integración con formularios HTML via `<input type="hidden">` generado.
- 🔒 Items deshabilitados individualmente.

## Anatomía

```html
<hp-select>
  <hp-select-trigger>
    <hp-select-value></hp-select-value>
  </hp-select-trigger>
  <hp-select-content>
    <hp-select-item value="option-1"></hp-select-item>
    <hp-select-item value="option-2"></hp-select-item>
  </hp-select-content>
</hp-select>
```

## API Reference

### `hp-select`

Contenedor raíz con gestión de estado y formularios.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo             | Por Defecto | Descripción                                             |
| -------------------- | ---------------- | ----------- | ------------------------------------------------------- |
| `value`              | `string \| null` | `null`      | Valor seleccionado.                                     |
| `open`               | `boolean`        | `false`     | Estado abierto/cerrado.                                 |
| `disabled`           | `boolean`        | `false`     | Deshabilita el select. Cierra la lista si está abierta. |
| `name`               | `string`         | `""`        | Nombre para integración con formularios.                |
| `placeholder`        | `string`         | `""`        | Texto cuando no hay selección.                          |
| `required`           | `boolean`        | `false`     | Campo requerido en formularios.                         |

#### Métodos

| Método              | Descripción                                                                    |
| ------------------- | ------------------------------------------------------------------------------ |
| `openSelect(edge?)` | Abre el select. `edge`: `"first"` \| `"last"`.                                 |
| `close()`           | Cierra el select y lleva el foco al trigger. Si ya está cerrado, no hace nada. |
| `toggle()`          | Alterna abierto/cerrado.                                                       |
| `select(value)`     | Selecciona un item por valor, también si el select está deshabilitado.         |
| `clear()`           | Limpia la selección (`value = null`).                                          |

Puedes llamarlos desde el clic de un botón que está fuera del select: el clic que lo abre no lo cierra.

#### Eventos

| Evento         | Detalle                  | Descripción                                                                                                                                                 |
| -------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hp-change`    | `{ value, label, item }` | Cuando el usuario selecciona un item.                                                                                                                       |
| `hp-highlight` | `{ value, label, item }` | Cuando un item se destaca: al abrir la lista, al navegar con el teclado o cuando un cambio en los items mueve el destacado (como máximo una vez por tarea). |
| `hp-open`      | —                        | Cuando el popup se abre.                                                                                                                                    |
| `hp-close`     | —                        | Cuando el popup se cierra.                                                                                                                                  |

#### Cierre con un clic fuera

Un clic cierra la lista si empieza y termina fuera del select, y deja el foco en el control pulsado. Si el foco sigue en un control de la lista, pasa al trigger. Se cierra después de los manejadores de ese clic, así que un test que comprueba el estado tiene que esperar una tarea después de `click()`.

`stopPropagation()` no evita que un clic fuera la cierre. Para que siga abierta, llama a `openSelect()` durante ese clic.

#### Cierre cuando sale el foco

La lista se cierra cuando el foco pasa del select a un elemento de fuera, también si lo mueve el código. El foco se queda donde está. Si lo mueve un listener de `hp-change`, `hp-close` se emite después de todos los listeners de `hp-change`. Si abres la lista por código y el foco nunca entra en el select, moverlo no la cierra.

#### Cierre al deshabilitar

La lista se cierra al deshabilitar el select o su trigger, y `hp-close` se emite una vez. Si la abres por código con el select o el trigger deshabilitado, pulsar un item no cambia el valor.

#### Al moverlo en el DOM

Un select abierto que se mueve, o que se quita y se vuelve a añadir, sigue abierto. No emite `hp-open` ni `hp-close`.

#### Cierre al hacer scroll

La lista se cierra al hacer scroll en la página o en un contenedor del trigger, y al cambiar el tamaño de la ventana. El foco solo pasa al trigger si estaba en la lista. El scroll dentro de la lista no la cierra.

La excepción es el scroll que hace el propio select para mostrar el item activo, al abrir o al moverse con el teclado. Para no confundirlo con el del usuario, el select ignora cualquier scroll durante los dos frames siguientes (unos 33 ms a 60 Hz). Ese scroll es instantáneo, también en una página con `scroll-behavior: smooth`.

Si la aplicación quita items mientras la lista está abierta, el item activo sigue en ella y la página retrocede porque la lista es más corta, la lista se cierra.

### `hp-select-trigger`

Botón que abre/cierra el popup.

#### Atributos ARIA gestionados automáticamente

- `role="combobox"` — Siempre presente.
- `aria-expanded` — `"true"` | `"false"`.
- `aria-disabled` — Sincronizado con `disabled`.
- `aria-controls` — ID del content.
- `aria-activedescendant` — ID del item activo. Solo está presente mientras la lista está abierta.
- `tabindex="0"` — Siempre focusable.

### `hp-select-value`

Muestra el texto del valor seleccionado o placeholder.

### `hp-select-content`

Popup listbox con los items.

#### Atributos ARIA gestionados automáticamente

- `role="listbox"` — Siempre presente.
- `data-state` — `"open"` | `"closed"`.
- `data-side` — `"bottom"` | `"top"`. El lado del trigger en el que está la lista. Solo está presente mientras está abierta.
- `data-align` — `"start"`. Solo está presente mientras la lista está abierta.
- `aria-hidden` — Sincronizado con estado.

#### Posición

La lista se abre 6px debajo del trigger. Si no cabe debajo y sí encima, se abre encima. Si no cabe en ningún lado, o si un contenedor con `overflow` la cortaría por arriba, se queda debajo.

Si es más ancha que el campo y no cabe a la derecha, se mueve a la izquierda para no salir de la ventana. Dentro de un contenedor con `overflow` se mueve como mucho hasta el borde izquierdo de ese contenedor.

El componente calcula `top` y `left`. Para separar más la lista usa `margin-top`, que cuenta cuando está debajo, y `margin-bottom`, que cuenta cuando está encima.

### `hp-select-item`

Opción individual.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                   |
| -------------------- | --------- | ----------- | ----------------------------- |
| `value`              | `string`  | `""`        | Identificador único del item. |
| `disabled`           | `boolean` | `false`     | Deshabilita el item.          |

#### Atributos ARIA gestionados automáticamente

- `role="option"` — Siempre presente.
- `aria-selected` — `"true"` | `"false"`.
- `aria-disabled` — Sincronizado con `disabled`.
- `data-highlighted` — Presente en el item activo, el que indica `aria-activedescendant` en el trigger, mientras la lista está abierta. El foco no pasa a los items: usa `hp-select-item[data-highlighted]` para estilizar el item que `Enter` selecciona, y también `Tab` cuando se llegó a él con las flechas, `Home` o `End`. `base.css` le dibuja el anillo de foco.
- `tabindex="-1"` — Los items no son paradas de `Tab` y no reciben el foco al pulsarlos: el foco permanece en el trigger.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Select-only Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).

### Navegación por teclado

Al abrir, el foco permanece en el trigger y `aria-activedescendant` indica el item activo: las teclas de la lista funcionan desde el trigger. Pulsar con el ratón un item u otra parte de la lista tampoco mueve el foco: mientras la lista está abierta, el select cancela ese `mousedown` (`defaultPrevented` es `true`), por lo que el texto de la lista no se puede seleccionar con el ratón. No se cancela la pulsación sobre el trigger, sobre un enlace, un botón o un campo dentro del select, ni sobre un elemento con `draggable="true"`. Los items deshabilitados se omiten.

| Tecla               | Lista cerrada                         | Lista abierta                                                                                                                                                         |
| ------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter` / `Space`   | Abre el select.                       | Selecciona el item activo y cierra.                                                                                                                                   |
| `ArrowDown`         | Abre y activa el primer item.         | Activa el siguiente item.                                                                                                                                             |
| `ArrowUp`           | Abre y activa el último item.         | Activa el item anterior.                                                                                                                                              |
| `Home`              | —                                     | Activa el primer item habilitado.                                                                                                                                     |
| `End`               | —                                     | Activa el último item habilitado.                                                                                                                                     |
| `Escape`            | —                                     | Cierra. Si el foco está en la lista o en ningún elemento, lo lleva al trigger.                                                                                        |
| `Tab` / `Shift+Tab` | Pasa al control siguiente o anterior. | Cierra y pasa al control siguiente o anterior al select. Selecciona el item activo solo si se llegó a él con las flechas, `Home` o `End` desde que se abrió la lista. |

Al elegir un item, el foco ya está en el trigger cuando se emite `hp-change`. Si un listener de `hp-change` o de `hp-close` lo mueve a otro campo, se queda ahí, también cuando la tecla es `Tab`.

Si la página cancela `Tab` con `preventDefault()` antes de que llegue al select, la lista sigue abierta y no se selecciona nada.

Dentro de un `<label>` que contiene el select, el clic que elige un item queda cancelado: si no, el `<label>` pulsaría el botón del trigger y abriría la lista otra vez. El clic en un enlace, un botón o un campo dentro del item no se cancela.

`Escape` cierra un solo nivel: si el select está dentro de un `hp-popover` o un `hp-dialog`, el primer `Escape` cierra la lista y el siguiente, el contenedor. Si un elemento del select usa la tecla antes y la cancela con `preventDefault()`, la lista sigue abierta.
