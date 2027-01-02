# Checkbox <span class="hp-badge">Nuevo</span>

El componente `hp-checkbox` implementa el patrón [WAI-ARIA Checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/), permitiendo al usuario seleccionar una o más opciones de un conjunto. Soporta un estado indeterminado (`mixed`).

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-checkbox` usando únicamente `@headless-primitives/utils/base.css`. Los estados `checked`, `mixed` y `disabled` funcionan completamente.

<div class="hp-demo-card">
  <hp-checkbox></hp-checkbox>
  <hp-checkbox aria-checked="true"></hp-checkbox>
  <hp-checkbox aria-checked="mixed"></hp-checkbox>
  <hp-checkbox disabled></hp-checkbox>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-chk-list">
    <div class="demo-chk-row">
      <hp-checkbox id="check-demo"></hp-checkbox>
      <hp-label for="check-demo">Acepto los términos</hp-label>
    </div>
    <div class="demo-chk-row">
      <hp-checkbox id="check-mixed" checked="mixed"></hp-checkbox>
      <hp-label for="check-mixed">Estado mixto (indeterminado)</hp-label>
    </div>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<div class="field-group">
  <hp-checkbox id="terms" class="my-checkbox"></hp-checkbox>
  <hp-label for="terms">Acepto los términos</hp-label>
</div>
```

```css [style.css]
.field-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.my-checkbox {
  width: 18px;
  height: 18px;
  border: 2px solid #ccc;
  border-radius: 3px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.my-checkbox[aria-checked="true"] {
  background: #0070f3;
  border-color: #0070f3;
}

.my-checkbox[aria-checked="true"]::after {
  content: "✓";
  color: white;
  font-size: 12px;
}

.my-checkbox[aria-checked="mixed"]::after {
  content: "";
  width: 8px;
  height: 2px;
  background: #0070f3;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<div class="flex items-center gap-2">
  <hp-checkbox
    id="terms"
    class="h-5 w-5 rounded border-2 border-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 aria-checked:bg-blue-600 aria-checked:border-blue-600 flex items-center justify-center"
  >
  </hp-checkbox>
  <hp-label for="terms" class="text-sm font-medium">Acepto los términos</hp-label>
</div>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/checkbox
```

```bash [npm]
npm install @headless-primitives/checkbox
```

```bash [yarn]
yarn add @headless-primitives/checkbox
```

```bash [bun]
bun add @headless-primitives/checkbox
```

:::

## Features

- ⌨️ Activación por teclado con `Space`.
- ♿️ `role="checkbox"` y `aria-checked` gestionados automáticamente (incluye estado `mixed`).
- 🎨 Sin estilos visuales (Headless).
- ✅ Soporte para estados `checked`, `unchecked` y `mixed` (indeterminado).
- 📋 Atributo `required` con `aria-required` automático.
- 📝 Participa en formularios HTML mediante `name` y `value`, sin añadir elementos a la página.

## Anatomía

```html
<hp-checkbox></hp-checkbox>
```

## Formularios

Con `name`, el checkbox participa en su formulario como un `<input type="checkbox">` nativo: mientras está marcado, se envía su `name` con su `value`, o con `on` si no tiene `value`.

::: code-group

```html [index.html]
<form id="settings">
  <hp-checkbox id="terms" name="terms" value="accepted" checked></hp-checkbox>
  <hp-label for="terms">Acepto los términos</hp-label>
  <hp-checkbox id="news" name="news"></hp-checkbox>
  <hp-label for="news">Quiero recibir novedades</hp-label>
  <button type="submit">Guardar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#settings");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  data.get("terms"); // "accepted"
  data.has("news"); // false: no está marcado
});
```

:::

La entrada sigue los cambios de `checked`, `name`, `value` y `disabled`. No se envía nada cuando el checkbox:

- no tiene `name`;
- no está marcado, o está en `"mixed"`;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

En un checkbox nativo, `indeterminate` no cambia lo que se envía: lo decide `checked`. Aquí `"mixed"` es un valor de `checked`, así que un checkbox indeterminado no está marcado.

Varios checkboxes con el mismo `name` envían una entrada cada uno. Léelas con `formData.getAll(name)`.

El envío usa `ElementInternals`. La [guía de formularios](/guide/forms) indica desde qué versión lo tiene cada navegador y cómo añadir un polyfill.

### Etiquetas

`hp-label` con `for` le da nombre accesible al checkbox, y un clic en su texto lo alterna. En los navegadores con `ElementInternals`, un `<label>` nativo hace lo mismo, con `for` o alrededor del checkbox.

Usa solo una de las dos opciones, y no alternes el checkbox desde un listener de `click` de su `<label>`: en ambos casos cada clic lo alternaría dos veces.

Dentro de un `<label>` nativo, pon solo el checkbox y su texto:

- Si el `<label>` rodea también otro control, pertenece solo al primero. El otro se queda sin nombre accesible.
- Un clic en un `hp-button` también alterna el checkbox: el navegador solo excluye los controles y enlaces nativos.

### `required` y validación

`required` solo escribe `aria-required="true"`, para que las tecnologías de asistencia anuncien el checkbox como obligatorio. **No valida nada**: un formulario con un checkbox `required` sin marcar se envía igualmente, y `form.checkValidity()` devuelve `true`. Compruébalo en tu código:

```js
form.addEventListener("submit", (event) => {
  if (!new FormData(form).has("terms")) {
    event.preventDefault();
    // Muestra el error y mueve el foco al checkbox.
  }
});
```

### Restablecer el formulario

`form.reset()` devuelve el checkbox al estado que tenía cuando se añadió al documento por primera vez, también si era `"mixed"`, aunque no tenga `name`. Al volver atrás en el historial, el navegador restaura el último estado. Ninguno de los dos casos emite `hp-change`: si guardas el estado en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `checked` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

Hay dos diferencias con un checkbox nativo: cambiar después el atributo `checked` no cambia el estado inicial, y una copia hecha con `cloneNode()` toma como estado inicial el que tenía el checkbox al copiarlo.

### Checkbox deshabilitado

Para el navegador, es un control de formulario deshabilitado: coincide con `:disabled` y, en Chromium, los eventos `click`, `dblclick`, `mousedown` y `mouseup` del ratón no llegan al checkbox ni al resto de la página. Con `base.css`, eso solo ocurre dentro de un `<fieldset disabled>`: si el checkbox tiene su propio `disabled`, los eventos llegan al elemento que está detrás. Cuando no llegan, un popup abierto, como el de `hp-select`, no se cierra con ese clic.

## API Reference

### `hp-checkbox`

Control con `role="checkbox"`, soporte para estados `true`, `false` y `mixed`, activable con `Space`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                      | Por Defecto | Descripción                                                                                                                                          |
| -------------------- | ------------------------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checked`            | `boolean \| "mixed"`      | `false`     | Estado del checkbox. Puede ser `"mixed"` para indeterminado. A diferencia de un checkbox nativo, el atributo `checked="false"` significa sin marcar. |
| `name`               | `string`                  | `""`        | Nombre con el que se envía el checkbox. Sin `name`, no se envía nada. Ver [Formularios](#formularios).                                               |
| `value`              | `string`                  | `""`        | Lo que se envía mientras el checkbox está marcado. Si está vacío, se envía `on`.                                                                     |
| `form`               | `HTMLFormElement \| null` | `null`      | Formulario del checkbox. El atributo `form="id"` elige uno que no lo contiene.                                                                       |
| `disabled`           | `boolean`                 | `false`     | Quita `tabindex`, añade `aria-disabled`. No se envía nada.                                                                                           |
| `required`           | `boolean`                 | `false`     | Escribe `aria-required="true"`. No valida el formulario.                                                                                             |

#### Métodos

| Método     | Descripción                                                     |
| ---------- | --------------------------------------------------------------- |
| `toggle()` | Alterna `checked` si no está deshabilitado y emite `hp-change`. |

#### Eventos

| Evento      | Detalle                           | Descripción                                                  |
| ----------- | --------------------------------- | ------------------------------------------------------------ |
| `hp-change` | `{ checked: boolean \| "mixed" }` | Se emite cuando el estado cambia por interacción de usuario. |

#### Atributos ARIA gestionados automáticamente

- `role="checkbox"` — Asignado si no se especifica.
- `aria-checked` — Sincronizado con `checked` (`"true"`, `"false"`, `"mixed"`).
- `aria-disabled` — Presente con `disabled` o dentro de un fieldset deshabilitado.
- `aria-required` — Sincronizado con `required`.
- `tabindex="0"` — Valor por defecto cuando no está deshabilitado y no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe. Al deshabilitar se retira; al habilitar vuelve el valor propio o, dentro de `hp-toolbar`, `-1`: la toolbar elige su tab stop.
- `data-state` — `"checked"` | `"unchecked"` | `"mixed"`.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Checkbox](https://www.w3.org/WAI/ARIA/apg/patterns/checkbox/).

### Navegación por teclado

| Tecla   | Acción                          |
| ------- | ------------------------------- |
| `Space` | Alterna el estado del checkbox. |

## Ejemplos

### Estado Mixto (Indeterminado)

```html
<hp-checkbox checked="mixed">Seleccionar todos</hp-checkbox>
```

### Control Programático

```javascript
const checkbox = document.querySelector("hp-checkbox");

// Cambiar estado
checkbox.checked = true;

// Escuchar cambios
checkbox.addEventListener("hp-change", (e) => {
  console.log("Checked:", e.detail.checked);
});
```
