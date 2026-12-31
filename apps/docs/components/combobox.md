# Combobox <span class="hp-badge">Nuevo</span>

El componente `hp-combobox` implementa el patrón [WAI-ARIA Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) con filtrado en tiempo real, popup anchored y navegación completa por teclado.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-combobox` usando únicamente `@headless-primitives/utils/base.css`. El filtrado, la navegación por teclado y la gestión de estados funcionan completamente sin estilos adicionales.

> El fondo y el borde del panel los añade esta documentación para que la demo sea legible: `base.css` lo deja transparente.

<div class="hp-demo-card">
  <hp-combobox placeholder="Busca una fruta...">
    <hp-combobox-input><input type="text" placeholder="Escribe para filtrar..." /></hp-combobox-input>
    <hp-combobox-content>
      <hp-combobox-option value="apple">Apple</hp-combobox-option>
      <hp-combobox-option value="banana">Banana</hp-combobox-option>
      <hp-combobox-option value="cherry">Cherry</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>
</div>

### Con estilos personalizados

El componente estilizado usando clases CSS y variables de tema.

<div class="hp-demo-card">
  <hp-combobox placeholder="Busca una fruta..." class="demo-combobox">
    <hp-combobox-input class="demo-input">
      <input type="text" placeholder="Busca una fruta..." />
    </hp-combobox-input>
    <hp-combobox-content class="demo-content">
      <hp-combobox-option value="apple">🍎 Apple</hp-combobox-option>
      <hp-combobox-option value="banana">🍌 Banana</hp-combobox-option>
      <hp-combobox-option value="cherry">🍒 Cherry</hp-combobox-option>
      <hp-combobox-option value="date" disabled>📅 Date (deshabilitado)</hp-combobox-option>
      <hp-combobox-option value="elderberry">🫐 Elderberry</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-combobox placeholder="Busca...">
  <hp-combobox-input>
    <input type="text" placeholder="Escribe aquí..." />
  </hp-combobox-input>
  <hp-combobox-content class="my-content">
    <hp-combobox-option value="apple">Apple</hp-combobox-option>
    <hp-combobox-option value="banana">Banana</hp-combobox-option>
  </hp-combobox-content>
</hp-combobox>
```

```css [style.css]
hp-combobox-content[data-state="closed"] {
  display: none;
}
hp-combobox-option[data-state="hidden"] {
  display: none;
}
hp-combobox-option[aria-selected="true"] {
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}
hp-combobox-option[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-combobox placeholder="Busca..." class="w-full max-w-xs relative">
  <hp-combobox-input>
    <input
      type="text"
      class="w-full px-3 py-2 border rounded-md focus:ring-2 focus:ring-blue-500"
    />
  </hp-combobox-input>
  <hp-combobox-content
    class="absolute z-50 mt-1 w-full bg-white border rounded-md shadow-lg data-[state=closed]:hidden"
  >
    <hp-combobox-option
      value="apple"
      class="px-3 py-2 cursor-pointer hover:bg-gray-100 aria-selected:bg-blue-50"
    >
      Apple
    </hp-combobox-option>
  </hp-combobox-content>
</hp-combobox>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/combobox
```

```bash [npm]
npm install @headless-primitives/combobox
```

```bash [yarn]
yarn add @headless-primitives/combobox
```

```bash [bun]
bun add @headless-primitives/combobox
```

:::

## Features

- ⌨️ Soporte completo de navegación por teclado (flechas, Enter, Escape, Home, End).
- ♿️ Accesibilidad WAI-ARIA incorporada (`role="combobox"`, `aria-autocomplete`, `aria-activedescendant`).
- 🎨 Sin estilos visuales (Headless) — posicionamiento computado automático.
- 🔍 Filtrado en tiempo real basado en el input del usuario.
- 🔒 Soporte para opciones deshabilitadas y estados de carga.

## Anatomía

```html
<hp-combobox>
  <hp-combobox-input>
    <input type="text" />
  </hp-combobox-input>
  <hp-combobox-content>
    <hp-combobox-option value="opt1"></hp-combobox-option>
    <hp-combobox-option value="opt2"></hp-combobox-option>
  </hp-combobox-content>
</hp-combobox>
```

## API Reference

### `hp-combobox`

Contenedor raíz con filtrado y gestión de estado.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo             | Por Defecto | Descripción              |
| -------------------- | ---------------- | ----------- | ------------------------ |
| `value`              | `string \| null` | `null`      | Valor seleccionado.      |
| `open`               | `boolean`        | `false`     | Estado abierto/cerrado.  |
| `disabled`           | `boolean`        | `false`     | Deshabilita el combobox. |
| `placeholder`        | `string`         | `""`        | Placeholder del input.   |

#### Métodos

| Método                | Descripción                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `openCombobox(edge?)` | Abre el popup. `edge`: `"first"` \| `"last"`.                                                                             |
| `close()`             | Cierra el popup. Devuelve el foco al input solo si el foco está dentro del combobox: ver [Foco y cierre](#foco-y-cierre). |
| `toggle()`            | Alterna abierto/cerrado. No mueve el foco.                                                                                |
| `select(value)`       | Selecciona una opción por valor y cierra el popup, con la misma regla de foco que `close()`.                              |
| `clear()`             | Limpia la selección y el input.                                                                                           |

#### Eventos

| Evento         | Detalle                  | Descripción                               |
| -------------- | ------------------------ | ----------------------------------------- |
| `hp-change`    | `{ value, label, item }` | Cuando se selecciona una opción.          |
| `hp-highlight` | `{ value, label, item }` | Cuando se destaca una opción con teclado. |
| `hp-open`      | —                        | Cuando el popup se abre.                  |
| `hp-close`     | —                        | Cuando el popup se cierra.                |

#### Cierre al hacer scroll o pulsar fuera

La lista se cierra al hacer scroll en la página o en un contenedor del input, y al cambiar el tamaño de la ventana. El scroll dentro de la lista no la cierra.

La excepción es el scroll que causa el propio combobox, al mostrar la opción destacada o al filtrar las opciones mientras se escribe, si la lista se acorta y la página retrocede. Para no confundirlo con el del usuario, el combobox ignora cualquier scroll durante los dos frames siguientes (unos 33 ms a 60 Hz). El scroll hasta la opción destacada es instantáneo, también en una página con `scroll-behavior: smooth`.

Si es la aplicación la que quita opciones, por ejemplo al recibir los resultados de una búsqueda, y la página retrocede porque la lista es más corta, la lista se cierra.

Un clic fuera del combobox también cierra la lista, salvo que la pulsación haya empezado dentro: por ejemplo, al seleccionar con el ratón el texto del input y soltar el botón fuera. Ese clic tampoco cierra el `hp-popover` que contiene el combobox. Si el combobox está en un panel propio de la aplicación y ese clic lo oculta en el acto o le pone `data-state="closed"`, la lista se cierra con él; si el panel se desvanece sin ese atributo, la lista queda abierta.

### `hp-combobox-input`

Wrapper del input nativo. Gestiona la vinculación ARIA con el listbox.

#### Atributos ARIA gestionados automáticamente (en el `<input>` interno)

- `role="combobox"` — Identifica el elemento como un combobox.
- `aria-expanded` — Sincronizado con el estado abierto/cerrado.
- `aria-autocomplete="list"` — Indica que el combobox ofrece una lista de sugerencias.
- `aria-controls` — Vincula el input con el `hp-combobox-content`.
- `aria-activedescendant` — ID de la opción actualmente destacada.

### `hp-combobox-content`

Popup listbox que contiene las opciones filtrables.

#### Atributos ARIA gestionados automáticamente

- `role="listbox"` — Identifica el contenedor como una lista de opciones.
- `data-state` — `"open"` | `"closed"` para estilizado CSS.
- `aria-hidden` — Sincronizado con la visibilidad.

### `hp-combobox-option`

Opción individual dentro del listbox.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                       |
| -------------------- | --------- | ----------- | --------------------------------- |
| `value`              | `string`  | `""`        | Identificador único de la opción. |
| `disabled`           | `boolean` | `false`     | Deshabilita la opción.            |

#### Atributos ARIA gestionados automáticamente

- `role="option"` — Identifica el elemento como una opción de lista.
- `aria-selected` — Sincronizado con el estado de selección.
- `aria-disabled` — Refleja el estado deshabilitado.
- `data-state` — `"visible"` | `"hidden"` basado en el filtrado.
- `data-highlighted` — Presente en la opción destacada, la que indica `aria-activedescendant` en el `<input>`, mientras la lista está abierta. El foco se queda en el campo: usa `hp-combobox-option[data-highlighted]` para estilizar la opción que `Enter` selecciona. `base.css` le dibuja el anillo de foco.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/).

### Navegación por teclado

| Tecla             | Acción                                               |
| ----------------- | ---------------------------------------------------- |
| `ArrowDown`       | Abre el popup o mueve el foco a la siguiente opción. |
| `ArrowUp`         | Abre el popup o mueve el foco a la opción anterior.  |
| `Home`            | Mueve el foco a la primera opción.                   |
| `End`             | Mueve el foco a la última opción.                    |
| `Enter`           | Selecciona la opción destacada y cierra el popup.    |
| `Escape`          | Cierra el popup. El foco queda en el input.          |
| `Cualquier texto` | Filtra las opciones disponibles en el listbox.       |

### Foco y cierre

Mientras la lista está abierta, el foco se queda en el `<input>` y `aria-activedescendant` indica la opción destacada. Al cerrar:

- `close()` y `Escape` cierran la lista. Si el foco está dentro del combobox, en el `<input>` o en otro control que hayas puesto dentro (por ejemplo, un botón para limpiar), queda en el `<input>`. Si está en otro lugar de la página, se queda donde está: llamar a `close()` desde código no le quita el foco al control que lo tiene.
- Seleccionar una opción con el puntero devuelve el foco al `<input>`. `select(value)` sigue la misma regla que `close()`.
- `open = false`, `toggle()` y pulsar fuera del combobox cierran la lista y no mueven el foco.
- Cuando el componente devuelve el foco al `<input>`, lo hace antes de emitir `hp-change` y `hp-close`. Si un listener de `hp-close` mueve el foco, se queda donde lo dejó. Si lo mueve un listener de `hp-change`, solo se queda donde lo dejó cuando está fuera del combobox: la lista se cierra después de `hp-change`, y ese cierre devuelve al `<input>` el foco que esté en otro control dentro del combobox.
- El `<input>` abre la lista al recibir el foco, con el ratón o con el teclado. Cuando es el componente el que le devuelve el foco, la lista sigue cerrada.
