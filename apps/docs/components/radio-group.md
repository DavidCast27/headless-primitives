# Radio Group <span class="hp-badge">Nuevo</span>

El componente `hp-radio-group` permite seleccionar una sola opción de un conjunto mutuamente excluyente. Implementa el patrón [WAI-ARIA Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/) con roving tabindex.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-radio-group value="op1">
    <hp-radio value="op1"></hp-radio> Opción 1
    <hp-radio value="op2"></hp-radio> Opción 2
    <hp-radio value="op3" disabled></hp-radio> Deshabilitada
  </hp-radio-group>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-rg-stack">
    <hp-radio-group value="op1" class="demo-radio-group">
      <div class="demo-radio-item">
        <hp-radio value="op1" id="r-op1" class="demo-radio"></hp-radio>
        <hp-label for="r-op1">Opción Uno</hp-label>
      </div>
      <div class="demo-radio-item">
        <hp-radio value="op2" id="r-op2" class="demo-radio"></hp-radio>
        <hp-label for="r-op2">Opción Dos</hp-label>
      </div>
    </hp-radio-group>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-radio-group value="1" name="options">
  <div class="field-group">
    <hp-radio value="1" id="r1" class="my-radio"></hp-radio>
    <hp-label for="r1">Opción 1</hp-label>
  </div>
  <div class="field-group">
    <hp-radio value="2" id="r2" class="my-radio"></hp-radio>
    <hp-label for="r2">Opción 2</hp-label>
  </div>
</hp-radio-group>
```

```css [style.css]
.my-radio {
  width: 20px;
  height: 20px;
  border: 2px solid #ccc;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.my-radio[aria-checked="true"] {
  border-color: #0070f3;
}

.my-radio[aria-checked="true"]::after {
  content: "";
  width: 12px;
  height: 12px;
  background: #0070f3;
  border-radius: 50%;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-radio-group class="flex flex-col gap-2">
  <div class="flex items-center gap-2">
    <hp-radio
      value="1"
      id="r1"
      class="h-5 w-5 rounded-full border-2 border-gray-300 aria-checked:border-blue-600 flex items-center justify-center"
    ></hp-radio>
    <hp-label for="r1">Opción 1</hp-label>
  </div>
</hp-radio-group>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/radio-group
```

```bash [npm]
npm install @headless-primitives/radio-group
```

```bash [yarn]
yarn add @headless-primitives/radio-group
```

```bash [bun]
bun add @headless-primitives/radio-group
```

:::

## Features

- ⌨️ Navegación con flechas, `Home`, `End` — selección automática al navegar, salvo [dentro de un toolbar](#dentro-de-un-toolbar).
- ♿️ `role="radiogroup"`, `role="radio"`, `aria-checked` y `aria-orientation` automáticos.
- 🎨 Sin estilos visuales (Headless).
- 🔒 Soporte para items individuales deshabilitados y grupo completo deshabilitado.
- 📐 Orientación configurable (`horizontal` / `vertical`).
- 📋 Participa en formularios HTML mediante `name`, sin añadir elementos a la página.

## Anatomía

```html
<hp-radio-group>
  <hp-radio value="1"></hp-radio>
  <hp-radio value="2"></hp-radio>
</hp-radio-group>
```

## Formularios

Con `name`, el grupo participa en su formulario como un grupo de `<input type="radio">` nativos: se envía el `name` del grupo con el `value` del radio seleccionado.

::: code-group

```html [index.html]
<form id="signup">
  <hp-radio-group name="plan" value="pro" aria-label="Plan">
    <hp-radio value="free" id="plan-free"></hp-radio>
    <hp-label for="plan-free">Gratis</hp-label>
    <hp-radio value="pro" id="plan-pro"></hp-radio>
    <hp-label for="plan-pro">Pro</hp-label>
  </hp-radio-group>
  <button type="submit">Continuar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#signup");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  new FormData(form).get("plan"); // "pro"
});
```

:::

La entrada sigue los cambios de `value`, `name` y `disabled`. No se envía nada cuando:

- el grupo no tiene `name`;
- no hay ningún radio seleccionado;
- el radio seleccionado está deshabilitado;
- el grupo está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

El grupo también aparece en `form.elements`, y el atributo `form="id"` lo asocia con un formulario que no lo contiene. La propiedad `form` devuelve ese formulario.

### `required` y validación

`required` solo escribe `aria-required="true"`, para que las tecnologías de asistencia anuncien el grupo como obligatorio. **No valida nada**: un formulario con un grupo `required` sin selección se envía igualmente, y `form.checkValidity()` devuelve `true`. Comprueba la selección en tu código:

```js
form.addEventListener("submit", (event) => {
  if (!new FormData(form).has("plan")) {
    event.preventDefault();
    // Muestra el error y mueve el foco al grupo.
  }
});
```

### Restablecer el formulario

`form.reset()` devuelve el grupo al `value` que tenía cuando se añadió al documento por primera vez, aunque no tenga `name`. Al volver atrás en el historial, el navegador restaura la última selección. Como en los radios nativos, ninguno de los dos casos emite un evento de cambio: si guardas el valor en el estado de tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `group.value` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio.

Hay dos diferencias con los radios nativos: cambiar después el atributo `value` no cambia el valor inicial, y una copia hecha con `cloneNode()` toma como valor inicial la selección que tenía el grupo al copiarlo.

React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

### Grupo deshabilitado

Para el navegador, un grupo con `disabled` es un control de formulario deshabilitado:

- Coincide con `:disabled`, y uno habilitado con `:enabled`.
- En Chromium, los eventos `click`, `dblclick`, `mousedown` y `mouseup` del ratón que ocurren dentro del grupo no llegan al grupo ni al resto de la página, igual que con un `<button disabled>`. No pongas dentro contenido que dependa de ellos, como un botón de ayuda con un `onClick` de React.

### Navegadores

El envío usa [`ElementInternals`](https://developer.mozilla.org/es/docs/Web/API/ElementInternals): disponible desde Chrome 77, Firefox 98 y Safari 16.4. En un navegador sin esa API, como Safari 16.3, el grupo funciona, pero no envía nada. La [guía de formularios](/guide/forms) explica cómo añadir un polyfill.

## API Reference

### `hp-radio-group`

Contenedor raíz con roving tabindex. Un grupo anidado en otro conserva su propio valor, su parada de `Tab` y su navegación con flechas: el grupo externo solo gestiona sus propios radios.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto  | Descripción                                                                                         |
| -------------------- | ------------------------------ | ------------ | --------------------------------------------------------------------------------------------------- |
| `value`              | `string`                       | `""`         | Valor de la opción seleccionada.                                                                    |
| `name`               | `string`                       | `""`         | Nombre con el que se envía el valor. Sin `name`, no se envía nada. Ver [Formularios](#formularios). |
| `form`               | `HTMLFormElement \| null`      | `null`       | Formulario del grupo. El atributo `form="id"` elige uno que no lo contiene.                         |
| `disabled`           | `boolean`                      | `false`      | Deshabilita todo el grupo, también los radios de grupos anidados. No se envía nada.                 |
| `required`           | `boolean`                      | `false`      | Escribe `aria-required="true"`. No valida el formulario.                                            |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"vertical"` | Orientación del grupo.                                                                              |

#### Eventos

| Evento      | Detalle             | Descripción                            |
| ----------- | ------------------- | -------------------------------------- |
| `hp-change` | `{ value: string }` | Cuando el usuario cambia la selección. |

#### Atributos ARIA gestionados automáticamente

- `role="radiogroup"` — Asignado si no se especifica.
- `aria-orientation` — Sincronizado con `orientation`.
- `aria-required` — Presente cuando `required` es `true`.

### `hp-radio`

Opción individual dentro del grupo.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                 |
| -------------------- | --------- | ----------- | --------------------------- |
| `value`              | `string`  | `""`        | Valor único de esta opción. |
| `disabled`           | `boolean` | `false`     | Deshabilita esta opción.    |

#### Atributos ARIA gestionados automáticamente

- `role="radio"` — Asignado si no se especifica.
- `aria-checked` — `"true"` | `"false"`.
- `aria-disabled` — Sincronizado con `disabled`.
- `tabindex` — `0` en un solo radio del grupo, `-1` en los demás (roving). Un radio deshabilitado no lo tiene. Lo gestiona el grupo o, [dentro de un toolbar](#dentro-de-un-toolbar), el toolbar.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Radio Group](https://www.w3.org/WAI/ARIA/apg/patterns/radio/).

### Navegación por teclado

| Tecla                      | Acción                          |
| -------------------------- | ------------------------------- |
| `ArrowDown` / `ArrowRight` | Selecciona la siguiente opción. |
| `ArrowUp` / `ArrowLeft`    | Selecciona la opción anterior.  |
| `Home`                     | Selecciona la primera opción.   |
| `End`                      | Selecciona la última opción.    |
| `Space`                    | Selecciona la opción enfocada.  |
| `Tab` / `Shift+Tab`        | Entra en el grupo o sale de él. |

- `Tab` entra por el radio seleccionado. Si no hay ninguno, o si el usuario no puede usarlo, entra por el primero que sí puede.
- Las teclas omiten los radios deshabilitados, ocultos o `inert`. Del último se pasa al primero, y al revés.
- Con `dir="rtl"`, `ArrowLeft` va a la opción siguiente y `ArrowRight` a la anterior.
- Las flechas con `Alt`, `Ctrl` o `Meta` quedan para el navegador. Una flecha que tu página cancela con `preventDefault()` antes de que llegue al grupo no mueve nada.
- Si el radio que tiene el foco se elimina, se oculta o se deshabilita, el foco pasa al siguiente o, si no hay, al anterior. Ese radio **no se selecciona**, porque el usuario no lo ha elegido: `value` no cambia y no se emite `hp-change`.

### Dentro de un toolbar

En un [`hp-toolbar`](/components/toolbar), las flechas solo mueven el foco. Así el usuario puede pasar por los radios para llegar a los demás controles sin cambiar el valor, como indica el [patrón de WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/radio/).

| Tecla                      | Toolbar horizontal                      | Toolbar vertical                        |
| -------------------------- | --------------------------------------- | --------------------------------------- |
| `ArrowRight` / `ArrowLeft` | Recorre los items del toolbar.          | Recorre solo los radios del grupo.      |
| `ArrowDown` / `ArrowUp`    | Recorre solo los radios del grupo.      | Recorre los items del toolbar.          |
| `Home` / `End`             | Va al primer o último item del toolbar. | Va al primer o último item del toolbar. |
| `Space` / `Enter`          | Selecciona la opción enfocada.          | Selecciona la opción enfocada.          |

El toolbar tiene una sola parada de `Tab` para todos sus items. Un grupo que entra en un toolbar o sale de él cambia de comportamiento en ese momento. Un grupo dentro de un popup del toolbar, como un diálogo o un elemento con `popover`, funciona como fuera de él.
