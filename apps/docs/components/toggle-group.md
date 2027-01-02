# Toggle Group <span class="hp-badge">Nuevo</span>

El componente `hp-toggle-group` permite seleccionar una o múltiples opciones de un conjunto con interacción de tipo "presionar". Soporta modo `single` y `multiple`, orientación y roving tabindex.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-toggle-group` usando únicamente `@headless-primitives/utils/base.css`. La selección, el estado `data-state="on/off"` y el teclado funcionan completamente.

<div class="hp-demo-card">
  <hp-toggle-group value="a">
    <hp-toggle value="a">Toggle A</hp-toggle>
    <hp-toggle value="b">Toggle B</hp-toggle>
  </hp-toggle-group>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-tg-stack">
    <div>
      <p class="demo-tg-label">Single</p>
      <hp-toggle-group value="center" class="demo-group">
        <hp-toggle value="left" class="demo-toggle">Left</hp-toggle>
        <hp-toggle value="center" class="demo-toggle">Center</hp-toggle>
        <hp-toggle value="right" class="demo-toggle">Right</hp-toggle>
      </hp-toggle-group>
    </div>
    <div>
      <p class="demo-tg-label">Multiple</p>
      <hp-toggle-group type="multiple" value="bold" class="demo-group">
        <hp-toggle value="bold" class="demo-toggle"><b>B</b></hp-toggle>
        <hp-toggle value="italic" class="demo-toggle"><i>I</i></hp-toggle>
        <hp-toggle value="underline" class="demo-toggle"><u>U</u></hp-toggle>
      </hp-toggle-group>
    </div>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<!-- Single mode -->
<hp-toggle-group value="center" type="single">
  <hp-toggle value="left" class="my-toggle">Left</hp-toggle>
  <hp-toggle value="center" class="my-toggle">Center</hp-toggle>
  <hp-toggle value="right" class="my-toggle">Right</hp-toggle>
</hp-toggle-group>

<!-- Multiple mode -->
<hp-toggle-group type="multiple" value="bold,italic">
  <hp-toggle value="bold" class="my-toggle">B</hp-toggle>
  <hp-toggle value="italic" class="my-toggle">I</hp-toggle>
  <hp-toggle value="underline" class="my-toggle">U</hp-toggle>
</hp-toggle-group>
```

```css [style.css]
hp-toggle-group {
  display: inline-flex;
  gap: 0;
}
.my-toggle {
  padding: 6px 12px;
  border: 1px solid #e5e7eb;
  cursor: pointer;
}
.my-toggle[data-state="on"] {
  background: #3b82f6;
  color: #fff;
  border-color: #3b82f6;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-toggle-group
  value="center"
  class="inline-flex rounded-md border border-gray-200 overflow-hidden"
>
  <hp-toggle
    value="left"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Left</hp-toggle
  >
  <hp-toggle
    value="center"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Center</hp-toggle
  >
  <hp-toggle
    value="right"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Right</hp-toggle
  >
</hp-toggle-group>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/toggle-group
```

```bash [npm]
npm install @headless-primitives/toggle-group
```

```bash [yarn]
yarn add @headless-primitives/toggle-group
```

```bash [bun]
bun add @headless-primitives/toggle-group
```

:::

## Features

- ⌨️ Flechas (según orientación), `Home`, `End`, `Enter`/`Space`.
- ♿️ `role="group"`, `role="button"`, `aria-pressed`, `aria-orientation` automáticos.
- 🎨 Sin estilos visuales (Headless).
- 🔀 Modo `single` (exclusivo) o `multiple`.
- 📐 Orientación configurable (`horizontal` / `vertical`).
- 📝 Envía los toggles presionados con el formulario, con `name`.

## Anatomía

```html
<hp-toggle-group>
  <hp-toggle value="opt1"></hp-toggle>
  <hp-toggle value="opt2"></hp-toggle>
</hp-toggle-group>
```

## Formularios

Con `name`, el grupo participa en su formulario como un conjunto de controles nativos con el mismo `name`:

- `type="multiple"`, como varios `<input type="checkbox">`: una entrada por cada toggle presionado, en el orden de la página.
- `type="single"`, como varios `<input type="radio">`: una sola entrada.

::: code-group

```html [index.html]
<form id="editor">
  <hp-toggle-group name="format" type="multiple" value="bold,italic" aria-label="Formato">
    <hp-toggle value="bold">B</hp-toggle>
    <hp-toggle value="italic">I</hp-toggle>
    <hp-toggle value="underline">U</hp-toggle>
  </hp-toggle-group>
  <button type="submit">Guardar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#editor");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  new FormData(form).getAll("format"); // ["bold", "italic"]
});
```

:::

Con `type="multiple"`, lee las entradas con `getAll()`: `get()` y `Object.fromEntries()` devuelven solo una.

Las entradas siguen los cambios de `name`, `value`, `type` y `disabled`, y los de los toggles: los que se añaden, se quitan, se deshabilitan o cambian de `value`. Ya están actualizadas en `hp-change`. Hay dos casos en los que se actualizan en una microtarea, así que un `FormData` creado en la misma tarea todavía tiene las anteriores:

- Cambias más de 20 toggles presionados uno a uno en la misma tarea. Añadirlos o quitarlos todos juntos, por ejemplo con `innerHTML`, `append(...toggles)` o un `DocumentFragment`, cuenta como un solo cambio.
- Cambias el `disabled` de un `<fieldset>` nativo que está dentro del grupo.

No se envía nada cuando el grupo:

- no tiene `name`;
- no tiene ningún toggle presionado;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

Tampoco se envía:

- Un toggle presionado que está deshabilitado, como un checkbox nativo. Su valor sigue en `group.value`.
- Un valor de `group.value` que no es el de ningún toggle. Si el toggle llega después, aparece presionado y se envía.

Dos toggles con el mismo `value` se presionan a la vez y, con `type="multiple"`, envían una entrada cada uno. Con `type="single"` y varios valores en `value`, se envía solo el primero en el orden de la página.

El grupo también aparece en `form.elements`, y el atributo `form="id"` lo asocia con un formulario que no lo contiene.

El envío usa `ElementInternals`, disponible desde Chrome 77, Firefox 98 y Safari 16.4. En un navegador sin esa API, el grupo funciona, pero no envía nada. La [guía de formularios](/guide/forms) explica cómo añadir un polyfill.

### `required` y validación

`required` solo escribe `aria-required="true"`. **No valida nada**: un formulario con un grupo `required` sin selección se envía igualmente. Comprueba la selección en tu código, por ejemplo con `new FormData(form).has("format")`.

### Etiquetas

Un `<label>` nativo, con `for` o alrededor del grupo, le da nombre accesible. Un clic en él no presiona ningún toggle ni mueve el foco. `hp-label` con `for` hace lo mismo. Un `<label>` que rodea también otro control pertenece solo al primero.

### Restablecer el formulario

`form.reset()` devuelve el grupo al valor que tenía cuando se añadió al documento por primera vez, aunque no tenga `name`. Al volver atrás en el historial, el navegador restaura la última selección. Ninguno de los dos casos emite eventos: si guardas el valor en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `group.value` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

Una copia hecha con `cloneNode()` toma como valor inicial el de su atributo `value`. Si copias un grupo mientras su propio `disabled` está activo, los toggles de la copia siguen deshabilitados al habilitarla.

### Grupo deshabilitado

Dentro de un fieldset deshabilitado, el grupo queda deshabilitado igual que con `disabled`, y se anuncia así. Su propiedad `disabled` no cambia.

Para el navegador, es un control de formulario deshabilitado y coincide con `:disabled`. En Chromium, los clics del mouse dentro de un grupo deshabilitado no llegan a la página, así que no cierran un popup abierto que espera el clic, como el de `hp-popover`. Un control dentro de un toggle del grupo sigue funcionando, pero el clic tampoco sale del grupo: un listener delegado en un contenedor, como los de React, no lo recibe.

### Hidratación

El grupo no añade elementos, así que se puede cargar antes o después de la hidratación. En el servidor, React y Vue no escriben `value` si es un array: pasa un texto (`value="bold,italic"`) para que el HTML ya tenga la selección, que también es el valor al que vuelve `form.reset()`.

## API Reference

### `hp-toggle-group`

Contenedor raíz con gestión de selección.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto    | Descripción                                                                                                                             |
| -------------------- | ------------------------------ | -------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `type`               | `"single"` \| `"multiple"`     | `"single"`     | Modo de selección.                                                                                                                      |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"horizontal"` | Orientación del grupo.                                                                                                                  |
| `disabled`           | `boolean`                      | `false`        | Deshabilita todo el grupo, también los toggles de grupos anidados. Al quitarlo, siguen deshabilitados los que lo estaban por su cuenta. |
| `required`           | `boolean`                      | `false`        | Marca el grupo como requerido. No valida el formulario.                                                                                 |
| `name`               | `string`                       | `""`           | Nombre con el que se envía cada toggle presionado. Sin `name`, no se envía nada. Ver [Formularios](#formularios).                       |
| `form`               | `HTMLFormElement \| null`      | `null`         | Formulario del grupo. El atributo `form="id"` elige uno que no lo contiene.                                                             |

#### Propiedades

| Propiedad | Tipo       | Descripción                     |
| --------- | ---------- | ------------------------------- |
| `value`   | `string[]` | Array de valores seleccionados. |

Al leer `value` se obtiene siempre un array. Al asignarlo también se acepta:

- Un texto, que da el mismo resultado que el atributo: los valores se separan con comas (`"bold,italic"`).
- Un número, que equivale a su texto.
- `null`, `undefined`, `false` o `""`, que dejan el grupo sin ningún toggle presionado.

El atributo `value` da el valor inicial y después sigue a la propiedad. Escribirlo con el grupo ya en la página no cambia la selección: asigna la propiedad. Al mover el grupo a otro lugar, la selección se conserva.

#### Eventos

| Evento      | Detalle               | Descripción                 |
| ----------- | --------------------- | --------------------------- |
| `hp-change` | `{ value: string[] }` | Cuando cambia la selección. |

#### Atributos ARIA gestionados automáticamente

- `role` — `"radiogroup"` con `type="single"` y `"group"` con `type="multiple"`.
- `aria-orientation` — Sincronizado con `orientation`.
- `aria-required` — Presente cuando `required` es `true`.
- `aria-disabled` — Presente con `disabled` o dentro de un fieldset deshabilitado. Un `aria-disabled` propio se conserva.

### `hp-toggle`

Toggle individual. El elemento lo define [`@headless-primitives/toggle`](/components/toggle), y `toggle-group` lo incluye: importarlo registra ambos tags. Dentro del grupo el estado es del grupo: asignar `pressed` se ignora y `toggle()` equivale a un click. Fuera de un grupo funciona [por sí solo](/components/toggle#solo-o-dentro-de-un-grupo).

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `value`              | `string`  | `""`        | Valor único del toggle. |
| `disabled`           | `boolean` | `false`     | Deshabilita el toggle.  |

#### Propiedades de solo lectura

| Propiedad | Tipo      | Descripción                   |
| --------- | --------- | ----------------------------- |
| `pressed` | `boolean` | Si el toggle está presionado. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `aria-pressed` — `"true"` | `"false"`.
- `aria-disabled` — Presente con `disabled`, en un grupo deshabilitado o dentro de un fieldset deshabilitado.
- `data-state` — `"on"` | `"off"`.
- `tabindex` — `0` en un solo toggle del grupo, `-1` en los demás (roving). Lo gestiona el grupo o, dentro de `hp-toolbar`, la toolbar.

## Accesibilidad

Implementa roving tabindex y gestión de foco según orientación.

El grupo tiene una sola parada de `Tab` mientras algún toggle se pueda usar. Se entra por:

- `type="single"`: el toggle presionado; si no hay, el último que tuvo el foco; si no, el primero.
- `type="multiple"`: el último que tuvo el foco; si no hay, el primero presionado; si no, el primero.

Los toggles deshabilitados, ocultos o `inert` se omiten. Dentro de `hp-toolbar`, la parada de `Tab` es la de la toolbar.

Si el toggle con foco se elimina, se oculta o se deshabilita, el foco pasa al siguiente que se pueda usar o, si no hay, al anterior. Si la página vuelve a crear los toggles, el foco pasa al nuevo que tiene el mismo `value`.

### Navegación por teclado

| Tecla                                              | Acción                                 |
| -------------------------------------------------- | -------------------------------------- |
| `Tab` / `Shift+Tab`                                | Entra al grupo o sale de él.           |
| `ArrowRight` (horizontal) / `ArrowDown` (vertical) | Siguiente toggle.                      |
| `ArrowLeft` (horizontal) / `ArrowUp` (vertical)    | Toggle anterior.                       |
| `Home`                                             | Primer toggle.                         |
| `End`                                              | Último toggle.                         |
| `Enter` / `Space`                                  | Alterna el estado del toggle con foco. |

Con texto de derecha a izquierda, en un grupo horizontal `ArrowLeft` va al siguiente y `ArrowRight` al anterior. Las flechas con `Alt`, `Ctrl` o `Meta` quedan para el navegador. Dentro de una `hp-toolbar` con la misma orientación, estas dos reglas aún no se aplican: las flechas son las de la toolbar.
