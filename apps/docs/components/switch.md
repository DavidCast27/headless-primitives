# Switch <span class="hp-badge">Nuevo</span>

El componente `hp-switch` implementa el patrón [WAI-ARIA Switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/), proveyendo un control interactivo para alternar entre dos estados (encendido/apagado) siguiendo la semántica de un interruptor físico.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-switch` usando únicamente `@headless-primitives/utils/base.css`. El toggle, `aria-checked` y teclado funcionan completamente.

<div class="hp-demo-card">
  <hp-switch></hp-switch>
  <hp-switch aria-checked="true"></hp-switch>
  <hp-switch disabled></hp-switch>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-sw-wrap">
    <hp-label for="sw-demo">Activar modo oscuro</hp-label>
    <hp-switch id="sw-demo" class="switch"></hp-switch>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<div class="field-group">
  <hp-label for="airplane-mode">Modo Avión</hp-label>
  <hp-switch id="airplane-mode" class="my-switch"></hp-switch>
</div>
```

```css [style.css]
.field-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.my-switch {
  width: 40px;
  height: 20px;
  background: gray;
  border-radius: 999px;
  position: relative;
  cursor: pointer;
  display: inline-block;
}

.my-switch[data-state="checked"] {
  background: green;
}

.my-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  background: white;
  border-radius: 50%;
  transition: transform 0.2s;
}

.my-switch[data-state="checked"]::after {
  transform: translateX(20px);
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<div class="flex items-center gap-2">
  <hp-label for="airplane-mode">Modo Avión</hp-label>
  <hp-switch
    id="airplane-mode"
    class="group relative h-5 w-10 cursor-pointer rounded-full bg-gray-400 transition-colors [&[data-state=checked]]:bg-green-600"
  >
    <span
      class="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform group-[&[data-state=checked]]:translate-x-5"
    ></span>
  </hp-switch>
</div>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/switch
```

```bash [npm]
npm install @headless-primitives/switch
```

```bash [yarn]
yarn add @headless-primitives/switch
```

```bash [bun]
bun add @headless-primitives/switch
```

:::

## Features

- ⌨️ Activación por teclado con `Space` y `Enter`.
- ♿️ `role="switch"` y `aria-checked` gestionados automáticamente.
- 🎨 Sin estilos visuales (Headless).
- ⚡️ `data-state` sincronizado (`checked` / `unchecked`) para estilizado CSS.
- 📝 Participa en formularios HTML mediante `name` y `value`, sin añadir elementos a la página.

## Anatomía

```html
<hp-switch></hp-switch>
```

## Formularios

Con `name`, el switch participa en su formulario como un `<input type="checkbox">` nativo: mientras está activado, se envía su `name` con su `value`, o con `on` si no tiene `value`.

::: code-group

```html [index.html]
<form id="settings">
  <hp-switch id="alerts" name="alerts" value="enabled" checked></hp-switch>
  <hp-label for="alerts">Recibir alertas</hp-label>
  <hp-switch id="dark-mode" name="dark-mode"></hp-switch>
  <hp-label for="dark-mode">Modo oscuro</hp-label>
  <button type="submit">Guardar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#settings");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  data.get("alerts"); // "enabled"
  data.has("dark-mode"); // false: no está activado
});
```

:::

La entrada sigue los cambios de `checked`, `name`, `value` y `disabled`. No se envía nada cuando el switch:

- no tiene `name`;
- no está activado;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

El envío usa `ElementInternals`. La [guía de formularios](/guide/forms) indica desde qué versión lo tiene cada navegador y cómo añadir un polyfill.

### Etiquetas

`hp-label` con `for` le da nombre accesible al switch, y un clic en su texto lo alterna. En los navegadores con `ElementInternals`, un `<label>` nativo hace lo mismo, con `for` o alrededor del switch.

Usa solo una de las dos opciones, y no alternes el switch desde un listener de `click` de su `<label>`: en ambos casos cada clic lo alternaría dos veces.

Dentro de un `<label>` nativo, pon solo el switch y su texto:

- Si el `<label>` rodea también otro control, pertenece solo al primero. El otro se queda sin nombre accesible.
- Un clic en un `hp-button` también alterna el switch: el navegador solo excluye los controles y enlaces nativos.

### `required` y validación

`required` solo escribe `aria-required="true"`, para que las tecnologías de asistencia anuncien el switch como obligatorio. **No valida nada**: un formulario con un switch `required` sin activar se envía igualmente, y `form.checkValidity()` devuelve `true`. Compruébalo en tu código:

```js
form.addEventListener("submit", (event) => {
  if (!new FormData(form).has("alerts")) {
    event.preventDefault();
    // Muestra el error y mueve el foco al switch.
  }
});
```

### Restablecer el formulario

`form.reset()` devuelve el switch al estado que tenía cuando se añadió al documento por primera vez, aunque no tenga `name`. Al volver atrás en el historial, el navegador restaura el último estado. Ninguno de los dos casos emite `hp-change`: si guardas el estado en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `checked` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

Hay dos diferencias con un checkbox nativo: cambiar después el atributo `checked` no cambia el estado inicial, y una copia hecha con `cloneNode()` toma como estado inicial el que tenía el switch al copiarlo.

### Switch deshabilitado

Para el navegador, es un control de formulario deshabilitado: coincide con `:disabled` y, en Chromium, los eventos `click`, `dblclick`, `mousedown` y `mouseup` del ratón no llegan al switch ni al resto de la página. Con `base.css`, eso solo ocurre dentro de un `<fieldset disabled>`: si el switch tiene su propio `disabled`, los eventos llegan al elemento que está detrás. Cuando no llegan, un popup abierto, como el de `hp-select`, no se cierra con ese clic.

## API Reference

### `hp-switch`

Control con `role="switch"`, activable con click, `Enter` y `Space`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                      | Por Defecto | Descripción                                                                                                          |
| -------------------- | ------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `checked`            | `boolean`                 | `false`     | Estado activado del switch. A diferencia de un checkbox nativo, el atributo `checked="false"` significa desactivado. |
| `name`               | `string`                  | `""`        | Nombre con el que se envía el switch. Sin `name`, no se envía nada. Ver [Formularios](#formularios).                 |
| `value`              | `string`                  | `""`        | Lo que se envía mientras el switch está activado. Si está vacío, se envía `on`.                                      |
| `form`               | `HTMLFormElement \| null` | `null`      | Formulario del switch. El atributo `form="id"` elige uno que no lo contiene.                                         |
| `disabled`           | `boolean`                 | `false`     | Quita `tabindex`, añade `aria-disabled`. No se envía nada.                                                           |
| `required`           | `boolean`                 | `false`     | Escribe `aria-required="true"`. No valida el formulario.                                                             |

#### Métodos

| Método     | Descripción                                                     |
| ---------- | --------------------------------------------------------------- |
| `toggle()` | Alterna `checked` si no está deshabilitado y emite `hp-change`. |

#### Eventos

| Evento      | Detalle                | Descripción                                                  |
| ----------- | ---------------------- | ------------------------------------------------------------ |
| `hp-change` | `{ checked: boolean }` | Se emite cuando el estado cambia por interacción de usuario. |

#### Atributos ARIA gestionados automáticamente

- `role="switch"` — Asignado si no se especifica.
- `aria-checked` — Sincronizado con `checked`.
- `aria-disabled` — Presente con `disabled` o dentro de un fieldset deshabilitado.
- `aria-required` — Sincronizado con `required`.
- `tabindex="0"` — Valor por defecto cuando no está deshabilitado y no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe. Al deshabilitar se retira; al habilitar vuelve el valor propio o, dentro de `hp-toolbar`, `-1`: la toolbar elige su tab stop.
- `data-state` — `"checked"` | `"unchecked"`.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Switch](https://www.w3.org/WAI/ARIA/apg/patterns/switch/).

### Navegación por teclado

| Tecla   | Acción                        |
| ------- | ----------------------------- |
| `Space` | Alterna el estado del switch. |
| `Enter` | Alterna el estado del switch. |

## Ejemplos

### Control Programático

```javascript
const sw = document.querySelector("hp-switch");

// Cambiar estado
sw.checked = true;

// Escuchar cambios
sw.addEventListener("hp-change", (e) => {
  console.log("Checked:", e.detail.checked);
});
```
