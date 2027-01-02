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
- 📋 Participa en formularios HTML mediante `name` y `value`, sin añadir elementos a la página.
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

## Formularios

Con `name`, el combobox participa en su formulario: se envía su `name` con su `value`, que es el de la última opción elegida.

::: code-group

```html [index.html]
<form id="order">
  <label for="fruit">Fruta</label>
  <hp-combobox id="fruit" name="fruit" value="apple">
    <hp-combobox-input>
      <input type="text" />
    </hp-combobox-input>
    <hp-combobox-content>
      <hp-combobox-option value="apple">Manzana</hp-combobox-option>
      <hp-combobox-option value="banana">Plátano</hp-combobox-option>
    </hp-combobox-content>
  </hp-combobox>
  <button type="submit">Guardar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#order");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  new FormData(form).get("fruit"); // "apple"
});
```

:::

La entrada sigue los cambios de `name`, `value` y `disabled`, también los que hace el código. No se envía nada cuando el combobox:

- no tiene `name`;
- no tiene valor: `value` es `null`, o es `""` y ninguna opción tiene ese valor;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

**Escribir no cambia el valor.** Si el usuario elige «Manzana» y después escribe otra cosa, o borra el texto, sin elegir otra opción, se sigue enviando `apple`. Para quitar el valor, llama a `clear()`.

Para enviar también el texto, pon un `name` al `<input>`. Es un campo más del formulario, con su propia entrada. Usa un nombre distinto al del combobox: con el mismo, el formulario envía las dos.

`Enter` elige la opción destacada mientras la lista está abierta. Con la lista cerrada, sin ninguna opción destacada, o si la destacada es la del `value` y está deshabilitada, envía el formulario, como en cualquier `<input>`.

El envío usa `ElementInternals`, disponible desde Chrome 77, Firefox 98 y Safari 16.4. En un navegador sin esa API, el combobox funciona, pero no envía nada. La [guía de formularios](/guide/forms) explica cómo añadir un polyfill.

### Texto del valor

El `<input>` muestra el texto de la opción que tiene el `value`, también al cargar la página. Si esa opción se añade después, por ejemplo al recibir los datos de un servidor, el texto aparece con ella, salvo que el usuario ya haya escrito. El `value` se envía aunque su opción no exista todavía.

Ese texto no filtra la lista, ni tampoco el que vuelve con `form.reset()` o con el historial, o el de un `value` que cambias desde código: al abrirla están todas las opciones, hasta que el usuario escribe o elige una. La opción del `value` aparece destacada, así que `Enter` conserva el valor. Si el `value` no tiene opción, o la que tiene está deshabilitada, `Enter` no elige nada y envía el formulario.

Mientras el usuario escribe, la opción destacada es la primera que coincide. Si la aplicación añade o quita otras opciones con la lista abierta, la destacada sigue siendo la misma.

Si la aplicación quita la opción destacada, el cambio se aplica la próxima vez que el combobox se actualiza, por ejemplo cuando el usuario escribe o cuando tu código asigna `value`, no en el momento de quitarla. Al asignar otra vez el mismo `value`, si el usuario había llegado a esa opción con el teclado, se destaca la que ocupa su lugar; si era la del `value`, no se destaca ninguna.

Escribir otra vez el mismo `value`, como hace Vue en cada renderizado, no cambia el texto que el usuario está escribiendo.

Si el `<input>` no tiene `autocomplete`, el componente le pone `autocomplete="off"`, para que el navegador no muestre sus sugerencias encima de la lista.

### Etiquetas

Un `<label>` nativo, con el `id` del combobox en `for` o alrededor de él, le da su nombre accesible al `<input>`. Un clic en la etiqueta equivale a uno en el `<input>`: le da el foco y abre la lista. También puedes apuntar al `id` del `<input>`.

Si añades el `<label>` después del combobox, el `<input>` recibe el nombre cuando toma el foco. Con el `id` del `<input>` en `for`, lo recibe al momento.

Un `<label>` que rodea también otro control pertenece solo al primero. Un `aria-label` o un `aria-labelledby` en el `<input>` tienen prioridad.

Con `hp-label`, usa el `id` del `<input>`. Con el del combobox, el clic funciona, pero el `<input>` no recibe el nombre.

### Restablecer el formulario

`form.reset()` devuelve el combobox al valor que tenía cuando se añadió al documento por primera vez, aunque no tenga `name`, y el `<input>` al texto de esa opción. Sin valor inicial, el `<input>` queda vacío, aunque tenga su propio atributo `value`. Al volver atrás en el historial, el navegador restaura el último valor y el último texto. Ninguno de los dos casos emite eventos: si guardas el valor en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `combobox.value` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

Cambiar después el atributo `value` no cambia el valor inicial, y una copia hecha con `cloneNode()` toma como valor inicial el que tenía el combobox al copiarlo.

### Combobox deshabilitado

Un fieldset deshabilitado lo deshabilita igual que `disabled`: el `<input>` sale del orden de `Tab` y la lista se cierra si está abierta. La propiedad `disabled` del combobox no cambia.

Para el navegador, es un control de formulario deshabilitado: coincide con `:disabled` y, en Chromium, los eventos `click`, `dblclick`, `mousedown` y `mouseup` del ratón que ocurren dentro no llegan al combobox ni al resto de la página. Por eso, un clic ahí no cierra otro popup abierto.

`disabled` en `hp-combobox-input` bloquea el campo, pero el `value` se envía.

### Hidratación

Escribe el `<input>` en el HTML del servidor. Si falta y los componentes se cargan antes de la hidratación, el combobox crea el suyo, y React 19 encuentra un elemento que no está en el HTML y vuelve a crear el árbol en el cliente.

## API Reference

### `hp-combobox`

Contenedor raíz con filtrado y gestión de estado.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                      | Por Defecto | Descripción                                                                                            |
| -------------------- | ------------------------- | ----------- | ------------------------------------------------------------------------------------------------------ |
| `value`              | `string \| null`          | `null`      | Valor de la opción elegida. El `<input>` muestra [su texto](#texto-del-valor).                         |
| `name`               | `string`                  | `""`        | Nombre con el que se envía el combobox. Sin `name`, no se envía nada. Ver [Formularios](#formularios). |
| `form`               | `HTMLFormElement \| null` | `null`      | Formulario del combobox. El atributo `form="id"` elige uno que no lo contiene.                         |
| `open`               | `boolean`                 | `false`     | Estado abierto/cerrado.                                                                                |
| `disabled`           | `boolean`                 | `false`     | Deshabilita el combobox. Si la lista está abierta, la cierra. No se envía nada.                        |
| `placeholder`        | `string`                  | `""`        | Placeholder del input.                                                                                 |

#### Métodos

| Método                | Descripción                                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `openCombobox(edge?)` | Abre el popup. `edge`: `"first"` \| `"last"`.                                                                                                |
| `close()`             | Cierra el popup. Devuelve el foco al input solo si el foco está dentro del combobox: ver [Foco y cierre](#foco-y-cierre).                    |
| `toggle()`            | Alterna abierto/cerrado. No mueve el foco.                                                                                                   |
| `select(value)`       | Selecciona una opción por valor y cierra el popup, con la misma regla de foco que `close()`. También funciona con el combobox deshabilitado. |
| `clear()`             | Limpia la selección y el input.                                                                                                              |

#### Eventos

| Evento         | Detalle                  | Descripción                               |
| -------------- | ------------------------ | ----------------------------------------- |
| `hp-change`    | `{ value, label, item }` | Cuando se selecciona una opción.          |
| `hp-highlight` | `{ value, label, item }` | Cuando se destaca una opción con teclado. |
| `hp-open`      | —                        | Cuando el popup se abre.                  |
| `hp-close`     | —                        | Cuando el popup se cierra.                |

#### Qué cierra la lista

- **`Escape`**, esté donde esté el foco. Si hay varias capas abiertas, cierra solo la última que se abrió: dentro de un `hp-dialog`, el primer `Escape` cierra la lista y el siguiente, el diálogo. Un `Escape` que otro elemento ya usó (`preventDefault()`) no la cierra.
- **El foco que sale del combobox**, con `Tab`, con `Shift+Tab` o desde código. Una lista que se abrió desde código y nunca tuvo el foco sigue abierta. Ir a otra ventana y volver la deja como estaba.
- **Un clic fuera**, después de los manejadores de ese clic. La pulsación tiene que empezar y terminar fuera: si arrastras para seleccionar el texto del input y sueltas el botón fuera, la lista sigue abierta. `stopPropagation()` en ese clic no la mantiene abierta.
- **El scroll** de la página o de un contenedor del input, y un cambio de tamaño de la ventana. El scroll dentro de la lista no la cierra.
- **`disabled`** en `hp-combobox` o en `hp-combobox-input`, o en un fieldset que lo contiene.
- **El componente que la contiene**, por ejemplo un `hp-popover`, cuando se cierra.

El clic que abre la lista no la cierra, así que un botón fuera del combobox puede llamar a `openCombobox()` o a `toggle()`.

El scroll que causa el propio combobox, al mostrar la opción destacada o al filtrar las opciones mientras se escribe, no cierra la lista. Para no confundirlo con el del usuario, el combobox ignora cualquier scroll durante los dos frames siguientes (unos 33 ms a 60 Hz). El scroll hasta la opción destacada es instantáneo, también en una página con `scroll-behavior: smooth`.

Si es la aplicación la que quita opciones, por ejemplo al recibir los resultados de una búsqueda, y la página retrocede porque la lista es más corta, la lista se cierra.

Si el combobox está en un panel propio de la aplicación y un clic que empezó dentro del combobox lo oculta en el acto o le pone `data-state="closed"`, la lista se cierra con él. Si el panel se desvanece sin ese atributo, la lista queda abierta.

### `hp-combobox-input`

Wrapper del input nativo. Gestiona la vinculación ARIA con el listbox.

#### Qué `<input>` usa

El campo es el primer `<input>` de texto que haya dentro: sin `type`, o con `text`, `search`, `email`, `tel` o `url`. Un `type` que el navegador no conoce también cuenta, porque lo trata como `text`.

Los demás tipos, como `checkbox`, `hidden`, `password` o `number`, no son el campo y se quedan como están. Si no hay ninguno de texto, el componente añade un `<input type="text">` al final.

Puedes añadir o reemplazar el `<input>` después: el componente usa el nuevo y retira el que había añadido. Para no añadir uno de más, espera a que termine el código que crea el elemento o, mientras el navegador lee el HTML de la página, al evento `DOMContentLoaded`. Hasta entonces, la propiedad `nativeInput` de `hp-combobox-input` es `null`.

#### Pulsar el campo

Pulsar cualquier parte de `hp-combobox-input`, como su relleno o un icono, equivale a pulsar el `<input>`: le da el foco y abre la lista. Funciona con cualquier CSS, con ratón, pantalla táctil o lápiz. Si el `<input>` ya tiene el foco, lo conserva, con el cursor donde estaba.

Los controles que pongas dentro, como un botón para limpiar, un enlace, otro `<input>`, el `<label>` de otro control o un elemento con `tabindex` o con `role="button"`, también un `hp-button` deshabilitado, reciben su propia pulsación. Para que otro elemento no dé el foco al `<input>`, cancela su `mousedown` con `preventDefault()`. Con el combobox deshabilitado, pulsar el campo no hace nada.

#### Atributos ARIA gestionados automáticamente (en el `<input>` interno)

- `role="combobox"` — Identifica el elemento como un combobox.
- `aria-expanded` — Sincronizado con el estado abierto/cerrado.
- `aria-autocomplete="list"` — Indica que el combobox ofrece una lista de sugerencias.
- `aria-controls` — Vincula el input con el `hp-combobox-content`.
- `aria-activedescendant` — ID de la opción destacada, mientras la lista está abierta.

### `hp-combobox-content`

Popup listbox que contiene las opciones filtrables.

#### Atributos ARIA gestionados automáticamente

- `role="listbox"` — Identifica el contenedor como una lista de opciones.
- `data-state` — `"open"` | `"closed"` para estilizado CSS.
- `data-side` — `"bottom"` | `"top"`. El lado del campo en el que está la lista. Solo está presente mientras está abierta.
- `data-align` — `"start"`. Solo está presente mientras la lista está abierta.
- `aria-hidden` — Sincronizado con la visibilidad.

#### Posición

La lista se abre 6px debajo del campo y empieza en su borde izquierdo. El campo es `hp-combobox-input` con su borde, o el `<input>` si no hay `hp-combobox-input`. Si la lista no cabe debajo y sí encima, se abre encima. Si no cabe en ningún lado, o si un contenedor con `overflow` la cortaría por arriba, se queda debajo.

Mientras el usuario escribe, la lista sigue en el mismo lado aunque el filtro la haga más corta. Solo cambia si deja de caber ahí.

Si es más ancha que el campo y no cabe a la derecha, se mueve a la izquierda para no salir de la ventana. Dentro de un contenedor con `overflow` se mueve como mucho hasta el borde izquierdo de ese contenedor.

El componente calcula `top` y `left`. Para separar más la lista usa `margin-top`, que cuenta cuando está debajo, y `margin-bottom`, que cuenta cuando está encima.

El ancho es cosa del CSS. `base.css` da a la lista `min-width: 100%`, que es el ancho de `hp-combobox`, y puedes cambiarlo con tu propio `min-width`. Si el campo es más estrecho que `hp-combobox`, por ejemplo un `<input>` solo o con una etiqueta al lado, da a `hp-combobox` el ancho del campo o pon otro `min-width` a la lista. Sin `base.css`, añade `min-width: 100%`.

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

| Tecla              | Acción                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`        | Abre el popup o mueve el foco a la siguiente opción.                                                                                                  |
| `ArrowUp`          | Abre el popup o mueve el foco a la opción anterior.                                                                                                   |
| `Home`             | Mueve el foco a la primera opción.                                                                                                                    |
| `End`              | Mueve el foco a la última opción.                                                                                                                     |
| `Enter`            | Selecciona la opción destacada y cierra el popup.                                                                                                     |
| `Escape`           | Cierra el popup. El foco queda en el input.                                                                                                           |
| `Tab`, `Shift+Tab` | Cierra el popup y mueve el foco al control siguiente o al anterior. Si llegaste a la opción destacada con las flechas, `Home` o `End`, la selecciona. |
| `Cualquier texto`  | Filtra las opciones disponibles en el listbox.                                                                                                        |

`Tab` no selecciona la opción que la lista destaca por su cuenta, al abrirse o al escribir: nadie la eligió. Tampoco selecciona nada si escribes después de usar las flechas.

Mientras un método de entrada (japonés, chino, coreano) compone un texto, sus teclas son suyas: el `Enter` que confirma el texto no selecciona ninguna opción y el `Escape` que lo cancela no cierra la lista. El filtrado funciona igual.

### Foco y cierre

Mientras la lista está abierta, el foco se queda en el `<input>` y `aria-activedescendant` indica la opción destacada. Al cerrar:

- `close()` y `Escape` cierran la lista. Si el foco está dentro del combobox, en el `<input>` o en otro control que hayas puesto dentro (por ejemplo, un botón para limpiar), queda en el `<input>`. Si está en otro lugar de la página, se queda donde está: llamar a `close()` desde código no le quita el foco al control que lo tiene.
- Seleccionar una opción con el puntero devuelve el foco al `<input>`. `select(value)` sigue la misma regla que `close()`.
- `open = false` y `toggle()` cierran la lista y no mueven el foco.
- Un clic fuera deja el foco donde el clic lo puso. Si sigue en otro control dentro del combobox, porque lo que se pulsó no toma el foco, vuelve al `<input>`.
- `Escape` también lleva el foco al `<input>` si no estaba en ningún elemento, por ejemplo después de pulsar el texto de la lista.
- Pulsar una opción deshabilitada no cierra la lista ni le quita el foco al `<input>`.
- El foco vuelve al `<input>` sin desplazar la página.
- Cuando el componente devuelve el foco al `<input>`, lo hace antes de emitir `hp-change` y `hp-close`. Si un listener de `hp-close` mueve el foco, se queda donde lo dejó. Si lo mueve un listener de `hp-change`, solo se queda donde lo dejó cuando está fuera del combobox: la lista se cierra después de `hp-change`, y ese cierre devuelve al `<input>` el foco que esté en otro control dentro del combobox.
- Si la tecla que cierra es `Tab`, el foco también se queda donde lo dejó el listener: ese `Tab` queda cancelado y no llega a los elementos que rodean el combobox ni a `document`.
- El `<input>` abre la lista al recibir el foco, con el ratón o con el teclado, y con un clic aunque ya lo tenga, también en el relleno del campo. Un clic con la lista abierta la deja abierta.
- La lista sigue cerrada cuando el foco vuelve sin que el usuario vaya al `<input>`: cuando lo devuelve el propio componente, un menú (`role="menu"`), un modal (`aria-modal="true"`) o un `<dialog>` nativo que se cierra, o la ventana al volver de otra. Si el usuario llega con `Tab` desde un menú o un modal, se abre.
- Dentro de un `<label>` que contiene el combobox, el clic que elige una opción queda cancelado (`preventDefault()`): si no, el `<label>` volvería a abrir la lista. El clic en un enlace, un botón o un campo dentro de la opción no se cancela.
