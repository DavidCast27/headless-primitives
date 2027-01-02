# Slider <span class="hp-badge">Nuevo</span>

Control deslizante accesible para seleccionar un valor dentro de un rango. Implementa el patrón [WAI-ARIA Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) con teclado completo, arrastre, orientación vertical y label/output integrados.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <div class="demo-sld-stack">
    <hp-slider value="40" min="0" max="100" label="Volumen" show-value value-suffix="%"></hp-slider>
    <hp-slider value="60" min="0" max="100" label="Deshabilitado" show-value value-suffix="%" disabled></hp-slider>
  </div>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-sld-stack">
    <hp-slider class="demo-sld" value="60" min="0" max="100" label="Volumen" show-value value-suffix="%"></hp-slider>
    <hp-slider class="demo-sld" value="22" min="16" max="30" step="0.5" label="Temperatura" show-value value-suffix="°C"></hp-slider>
    <hp-slider class="demo-sld" value="40" min="0" max="100" label="Deshabilitado" show-value value-suffix="%" disabled></hp-slider>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-slider
  class="my-slider"
  value="60"
  min="0"
  max="100"
  label="Volumen"
  show-value
  value-suffix="%"
></hp-slider>
```

```css [style.css]
.my-slider {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  touch-action: none;
  user-select: none;
}

.my-slider [data-hp-slider-header] {
  display: flex;
  justify-content: space-between;
  font-size: 0.875rem;
  font-weight: 500;
}

.my-slider [data-hp-slider-rail] {
  position: relative;
  height: 20px;
}

.my-slider [data-hp-slider-track] {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 6px;
  background: #e2e8f0;
  border-radius: 9999px;
  cursor: pointer;
}

.my-slider [data-hp-slider-range] {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: var(--hp-slider-percentage, 0%);
  background: #0369a1;
  border-radius: inherit;
}

.my-slider [data-hp-slider-thumb] {
  position: absolute;
  top: 50%;
  left: var(--hp-slider-percentage, 0%);
  transform: translate(-50%, -50%);
  width: 18px;
  height: 18px;
  background: #0369a1;
  border: 2px solid #fff;
  border-radius: 50%;
  cursor: grab;
  z-index: 1;
}

.my-slider[data-disabled] {
  opacity: 0.45;
  pointer-events: none;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-slider
  value="60"
  min="0"
  max="100"
  label="Volumen"
  show-value
  value-suffix="%"
  class="flex flex-col gap-1.5 touch-none select-none"
></hp-slider>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/slider
```

```bash [npm]
npm install @headless-primitives/slider
```

```bash [yarn]
yarn add @headless-primitives/slider
```

```bash [bun]
bun add @headless-primitives/slider
```

:::

## Features

- ⌨️ Flechas, `Home`, `End`, `PageUp`/`PageDown` para control preciso.
- ♿️ `role="slider"`, `aria-valuenow`, `aria-valuetext`, `aria-labelledby` automáticos.
- 🎨 Sin estilos visuales (Headless) — genera la estructura interna (track, range, thumb).
- 📐 Orientación configurable (`horizontal` / `vertical`).
- 🏷️ Label y output integrados opcionales (`label`, `show-value`, `value-suffix`).
- 📝 Envía su valor con el formulario, con `name`.

## Anatomía

```html
<hp-slider value="50" min="0" max="100">
  <!-- Generado automáticamente: -->
  <!-- [data-hp-slider-header] → [data-hp-slider-label] + [data-hp-slider-output] -->
  <!-- [data-hp-slider-rail] → [data-hp-slider-track] → [data-hp-slider-range] -->
  <!--                        → [data-hp-slider-thumb] -->
</hp-slider>
```

## Formularios

Con `name`, el slider participa en su formulario como un `<input type="range">`: siempre envía una entrada, su `name` con su `value`.

::: code-group

```html [index.html]
<form id="player">
  <hp-slider name="volume" value="40" label="Volumen" show-value></hp-slider>
  <button type="submit">Guardar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#player");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  new FormData(form).get("volume"); // "40"
});
```

:::

Sin `value` se envía el valor que muestra el thumb: `0`, o el extremo más cercano si `0` está fuera del rango. Un `<input type="range">` empieza en cambio en la mitad del rango.

La entrada sigue los cambios de `name`, `value`, `min`, `max` y `disabled`, también los que hace el código y los de un arrastre en curso. No se envía nada cuando el slider:

- no tiene `name`;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

El envío usa `ElementInternals`, disponible desde Chrome 77, Firefox 98 y Safari 16.4. En un navegador sin esa API, el slider funciona, pero no envía nada. La [guía de formularios](/guide/forms) explica cómo añadir un polyfill.

### Etiquetas

Un clic en un `<label>` nativo, con `for` o alrededor del slider, lleva el foco al thumb y no cambia el valor, como en un `<input type="range">`. `hp-label` con `for` hace lo mismo. Un `<label>` que rodea también otro control pertenece solo al primero.

Ninguno de los dos le da nombre accesible al thumb, que es el elemento que se anuncia. Usa `label` en el slider.

### Restablecer el formulario

`form.reset()` devuelve el slider al valor que tenía cuando se añadió al documento por primera vez, aunque no tenga `name`. Durante un arrastre, el valor cambia otra vez con el siguiente movimiento, como en un `<input type="range">`. Al volver atrás en el historial, el navegador restaura el último valor. Ninguno de los dos casos emite eventos: si guardas el valor en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `slider.value` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

Cambiar después el atributo `value` cambia el valor actual, pero no el inicial.

### Slider deshabilitado

Dentro de un fieldset deshabilitado, el slider queda deshabilitado igual que con `disabled`: no responde al mouse, al tacto ni al teclado, sale del orden de `Tab` y se anuncia como deshabilitado. Su propiedad `disabled` no cambia.

Para el navegador, es un control de formulario deshabilitado y coincide con `:disabled`. Sin `base.css`, en Chromium, los clics del mouse en un slider deshabilitado no llegan a la página, así que no cierran un popup abierto que espera el clic, como el de `hp-popover`.

### Hidratación

El slider crea su track y su thumb al cargarse, y no están en el HTML del servidor. Si el componente se carga antes de la hidratación, React 19 vuelve a crear el árbol en el cliente, con o sin `name`. Para evitarlo, cárgalo después, por ejemplo con `import()` en un `useEffect`.

## API Reference

### `hp-slider`

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto    | Descripción                                                                                         |
| -------------------- | ------------------------------ | -------------- | --------------------------------------------------------------------------------------------------- |
| `value`              | `number`                       | `0`            | Valor actual, y lo que se envía con el formulario.                                                  |
| `min`                | `number`                       | `0`            | Valor mínimo.                                                                                       |
| `max`                | `number`                       | `100`          | Valor máximo.                                                                                       |
| `step`               | `number`                       | `1`            | Incremento por paso.                                                                                |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"horizontal"` | Orientación del slider.                                                                             |
| `disabled`           | `boolean`                      | `false`        | Deshabilita el slider y lo quita del orden de `Tab`. No se envía nada.                              |
| `name`               | `string`                       | `""`           | Nombre con el que se envía el valor. Sin `name`, no se envía nada. Ver [Formularios](#formularios). |
| `form`               | `HTMLFormElement \| null`      | `null`         | Formulario del slider. El atributo `form="id"` elige uno que no lo contiene.                        |
| `label`              | `string`                       | `""`           | Texto del label integrado.                                                                          |
| `show-value`         | `boolean`                      | `false`        | Muestra el valor actual.                                                                            |
| `value-suffix`       | `string`                       | `""`           | Sufijo del valor (ej: `%`, `°C`).                                                                   |

Un valor que no es un número (`null`, `undefined`, `""`, `NaN`) restaura el valor por defecto, y un `step` que no es mayor que 0 equivale a `1`. En `value`, `Infinity` y `-Infinity` equivalen al extremo del rango (`max` o `min`); en `min`, `max` y `step`, un número infinito restaura el valor por defecto. `value` se mantiene dentro del rango sin perder el valor asignado: si el rango cambia y vuelve a contenerlo, `value` lo recupera. El valor que elige el usuario con el puntero o el teclado pasa a ser el valor asignado. El atributo `max` sigue a su propiedad: al asignarla se escribe el atributo y al vaciarla se quita.

Al mover el slider a otro lugar del documento, o al quitarlo y volver a insertarlo, conserva su valor. Un arrastre en curso termina sin emitir `hp-change`. Una copia (`cloneNode(true)` o `innerHTML`) empieza con el valor de sus atributos, no con el que eligió el usuario.

#### Propiedades de solo lectura

| Propiedad    | Tipo     | Descripción                    |
| ------------ | -------- | ------------------------------ |
| `percentage` | `number` | Valor como porcentaje (0–100). |

#### Eventos

| Evento      | Detalle             | Descripción                                                                                                                           |
| ----------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `hp-input`  | `{ value: number }` | Emitido continuamente mientras se arrastra.                                                                                           |
| `hp-change` | `{ value: number }` | Emitido al soltar el thumb, al usar el teclado o cuando el slider, o un fieldset que lo contiene, se deshabilita durante un arrastre. |

#### Variables CSS

| Variable                 | Descripción                 |
| ------------------------ | --------------------------- |
| `--hp-slider-percentage` | Porcentaje actual del fill. |

#### Elementos internos generados

| Selector                  | Descripción                    |
| ------------------------- | ------------------------------ |
| `[data-hp-slider-header]` | Fila con label + output.       |
| `[data-hp-slider-label]`  | `<span>` con texto del label.  |
| `[data-hp-slider-output]` | `<output>` con valor + sufijo. |
| `[data-hp-slider-rail]`   | Container de track y thumb.    |
| `[data-hp-slider-track]`  | Track de fondo.                |
| `[data-hp-slider-range]`  | Porción activa (fill).         |
| `[data-hp-slider-thumb]`  | Thumb con `role="slider"`.     |

#### Atributos ARIA gestionados automáticamente (en el thumb)

- `role="slider"` — Siempre presente.
- `aria-valuemin`, `aria-valuemax`, `aria-valuenow` — Sincronizados.
- `aria-valuetext` — Incluye `value-suffix`.
- `aria-orientation` — Sincronizado con `orientation`.
- `aria-labelledby` — Apunta al label cuando existe.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/).

### Navegación por teclado

| Tecla                     | Acción                    |
| ------------------------- | ------------------------- |
| `ArrowRight` / `ArrowUp`  | Aumenta en `step`.        |
| `ArrowLeft` / `ArrowDown` | Disminuye en `step`.      |
| `Home`                    | Salta al valor mínimo.    |
| `End`                     | Salta al valor máximo.    |
| `PageUp`                  | Aumenta en `step × 10`.   |
| `PageDown`                | Disminuye en `step × 10`. |
