# Color Picker <span class="hp-badge">Nuevo</span>

Equivalente estilizable de `<input type="color">`: un panel que se arma con piezas independientes. Para obtener también el botón y el popup, [compónlo con `hp-popover`](#dentro-de-un-popover).

## Demostración

### Sin estilos (solo base.css)

Todo funciona, pero casi nada se ve: solo aparece el campo de texto.

<div class="hp-demo-card">
  <hp-color-picker value="#3b82f6" role="group" aria-label="Color sin estilos" style="width: 260px;">
    <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
    <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
    <hp-color-input label="Valor del color"></hp-color-input>
  </hp-color-picker>
</div>

::: warning Las superficies y el foco dependen de tus estilos
Con `base.css` como única hoja, el área, las pistas y las muestras no tienen color, y **los thumbs no muestran el foco del teclado**. Los gradientes y el anillo de foco vienen de `@headless-primitives/styles/color-picker.css`. Si escribes tu propio CSS, estiliza `:focus-within` en los thumbs.
:::

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-color-picker class="color-panel" value="#3b82f6" role="group" aria-label="Color de marca">
    <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
    <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
    <hp-color-slider channel="alpha" label="Opacidad"></hp-color-slider>
    <hp-color-input label="Valor del color"></hp-color-input>
  </hp-color-picker>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-color-picker class="color-panel" value="#3b82f6" role="group" aria-label="Color de marca">
  <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
  <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
  <hp-color-slider channel="alpha" label="Opacidad"></hp-color-slider>
  <hp-color-input label="Valor del color"></hp-color-input>
</hp-color-picker>
```

```css [style.css]
.color-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 260px;
}

/* Surfaces: black adds the brightness, white the saturation */
.color-panel hp-color-area {
  height: 160px;
  border-radius: 8px;
  background-image:
    linear-gradient(to top, #000, transparent),
    linear-gradient(to right, #fff, hsl(var(--hp-color-hue) 100% 50%));
}

.color-panel [data-hp-color-slider-track] {
  border-radius: 999px;
}

.color-panel [data-channel="hue"] [data-hp-color-slider-track] {
  background: linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red);
}

/* The checkerboard makes transparency visible */
.color-panel [data-channel="alpha"] [data-hp-color-slider-track] {
  background:
    linear-gradient(to right, transparent, var(--hp-color-opaque)),
    conic-gradient(#cbd5e1 25%, #fff 0 50%, #cbd5e1 0 75%, #fff 0) 0 0 / 8px 8px;
}

/* White with a dark outline is visible on any color */
.color-panel [data-hp-color-area-thumb],
.color-panel [data-hp-color-slider-thumb] {
  width: 24px;
  height: 24px;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow:
    0 0 0 1px #0f172a,
    inset 0 0 0 1px #0f172a;
}

/* Focus lives in a hidden input inside the thumb */
.color-panel [data-hp-color-area-thumb]:focus-within,
.color-panel [data-hp-color-slider-thumb]:focus-within {
  outline: 3px solid #2563eb;
  outline-offset: 3px;
}

.color-panel hp-color-input input {
  width: 100%;
}

.color-panel hp-color-input input:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

.color-panel hp-color-input input[aria-invalid="true"] {
  border: 2px solid #dc2626;
}

.color-palette {
  display: flex;
  gap: 12px;
}

.color-swatch {
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  border: 1px solid #64748b;
  border-radius: 6px;
  background:
    linear-gradient(var(--hp-color-value), var(--hp-color-value)),
    conic-gradient(#cbd5e1 25%, #fff 0 50%, #cbd5e1 0 75%, #fff 0) 0 0 / 8px 8px;
}

.color-swatch[role="button"] {
  cursor: pointer;
}

.color-swatch[role="button"]:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

/* Current color: a thick border, not only a color change */
.color-swatch[data-state="on"],
.color-swatch[aria-current="true"] {
  border: 3px solid #0f172a;
  box-shadow: inset 0 0 0 2px #fff;
}

/* The colors are the information, so forced colors must not replace them */
@media (forced-colors: active) {
  .color-panel hp-color-area,
  .color-panel [data-hp-color-slider-track],
  .color-swatch {
    forced-color-adjust: none;
  }
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<!-- With @headless-primitives/styles/color-picker.css; the utilities only adjust the layout -->
<hp-color-picker
  class="w-64 [--hp-color-area-height:12rem]"
  value="#3b82f6"
  role="group"
  aria-label="Color de marca"
>
  <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
  <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
  <hp-color-slider channel="alpha" label="Opacidad"></hp-color-slider>
  <hp-color-input label="Valor del color"></hp-color-input>
</hp-color-picker>
```

:::

</Flavor>

</CodeSnippet>

### Dentro de un popover

Envuelve el `hp-popover` con el picker. Así la muestra del botón, que no tiene `value`, sigue al color actual sin código adicional.

El popover es [otro componente](/components/popover) y se instala aparte:

```bash
pnpm add @headless-primitives/popover
```

```js
import "@headless-primitives/popover";
```

<div class="hp-demo-card">
  <hp-color-picker class="accent-picker" value="#db2777">
    <hp-popover>
      <hp-popover-trigger class="color-trigger" role="button">
        Color de acento
        <hp-color-swatch class="color-swatch"></hp-color-swatch>
      </hp-popover-trigger>
      <hp-popover-content class="color-panel color-popover">
        <hp-popover-title>Color de acento</hp-popover-title>
        <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
        <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
        <hp-color-input label="Valor del color"></hp-color-input>
      </hp-popover-content>
    </hp-popover>
  </hp-color-picker>
</div>

::: code-group

```html [index.html]
<hp-color-picker class="accent-picker" value="#db2777">
  <hp-popover>
    <hp-popover-trigger class="color-trigger" role="button">
      Color de acento
      <hp-color-swatch class="color-swatch"></hp-color-swatch>
    </hp-popover-trigger>
    <hp-popover-content class="color-panel color-popover">
      <hp-popover-title>Color de acento</hp-popover-title>
      <hp-color-area saturation-label="Saturación" brightness-label="Brillo"></hp-color-area>
      <hp-color-slider channel="hue" label="Tono"></hp-color-slider>
      <hp-color-input label="Valor del color"></hp-color-input>
    </hp-popover-content>
  </hp-popover>
</hp-color-picker>
```

```css [popover.css]
.color-trigger {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid #64748b;
  border-radius: 8px;
  cursor: pointer;
}

.color-trigger:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}

/* hp-popover computes coordinates relative to itself, so the content cannot stay fixed */
hp-popover-content.color-popover {
  position: absolute;
  padding: 16px;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #fff;
}
```

```js [main.js]
const popover = document.querySelector(".accent-picker hp-popover");
const trigger = popover.querySelector("hp-popover-trigger");
const content = popover.querySelector("hp-popover-content");

popover.addEventListener("hp-close", () => {
  if (content.contains(document.activeElement)) trigger.focus();
});
```

:::

- `popover.css` reutiliza las clases `color-panel` y `color-swatch` del [primer ejemplo](#con-estilos-personalizados): incluye también ese CSS.
- `hp-popover` no devuelve el foco al cerrarse; el script anterior lo hace.
- Los thumbs sobresalen de las superficies. Si el contenido del popover tiene scroll, deja al menos `18px` de padding para no recortarlos: la mitad del thumb más los `6px` del anillo de foco.
- Soltar un arrastre fuera del panel no cierra el popover.

### Primitivas independientes

Sin un `hp-color-picker` alrededor, cada pieza guarda su propio color y emite sus eventos.

<div class="hp-demo-card">
  <div class="color-panel">
    <hp-color-slider id="demo-color-hue" channel="hue" label="Tono" value="#3b82f6"></hp-color-slider>
  </div>
  <hp-color-swatch id="demo-color-preview" class="color-swatch" value="#3b82f6"></hp-color-swatch>
</div>

::: code-group

```html [index.html]
<div class="color-panel">
  <hp-color-slider id="hue" channel="hue" label="Tono" value="#3b82f6"></hp-color-slider>
</div>
<hp-color-swatch id="preview" class="color-swatch" value="#3b82f6"></hp-color-swatch>
```

```js [main.js]
const hue = document.querySelector("#hue");
const preview = document.querySelector("#preview");

hue.addEventListener("hp-input", (event) => {
  preview.value = event.detail.value;
});
```

:::

### Paleta de muestras

Dentro de un picker, una muestra con `selectable` asigna su color y se marca sola como actual.

<div class="hp-demo-card">
  <hp-color-picker class="color-palette" value="#16a34a" role="group" aria-label="Color de etiqueta">
    <hp-color-swatch class="color-swatch" selectable value="#dc2626" aria-label="Rojo"></hp-color-swatch>
    <hp-color-swatch class="color-swatch" selectable value="#16a34a" aria-label="Verde"></hp-color-swatch>
    <hp-color-swatch class="color-swatch" selectable value="#2563eb" aria-label="Azul"></hp-color-swatch>
  </hp-color-picker>
</div>

```html
<hp-color-picker class="color-palette" value="#16a34a" role="group" aria-label="Color de etiqueta">
  <hp-color-swatch
    class="color-swatch"
    selectable
    value="#dc2626"
    aria-label="Rojo"
  ></hp-color-swatch>
  <hp-color-swatch
    class="color-swatch"
    selectable
    value="#16a34a"
    aria-label="Verde"
  ></hp-color-swatch>
  <hp-color-swatch
    class="color-swatch"
    selectable
    value="#2563eb"
    aria-label="Azul"
  ></hp-color-swatch>
</hp-color-picker>
```

Fuera de un picker solo emite `hp-select`: **la selección es tuya**. Márcala con `aria-current`, porque el componente gestiona `aria-pressed` y lo elimina en este caso.

<div class="hp-demo-card">
  <div id="demo-color-palette" class="color-palette" role="group" aria-label="Color de fondo">
    <hp-color-swatch class="color-swatch" selectable value="#fde68a" aria-label="Amarillo"></hp-color-swatch>
    <hp-color-swatch class="color-swatch" selectable value="#bfdbfe" aria-label="Celeste"></hp-color-swatch>
  </div>
</div>

::: code-group

```html [index.html]
<div id="palette" class="color-palette" role="group" aria-label="Color de fondo">
  <hp-color-swatch
    class="color-swatch"
    selectable
    value="#fde68a"
    aria-label="Amarillo"
  ></hp-color-swatch>
  <hp-color-swatch
    class="color-swatch"
    selectable
    value="#bfdbfe"
    aria-label="Celeste"
  ></hp-color-swatch>
</div>
```

```js [main.js]
const palette = document.querySelector("#palette");

palette.addEventListener("hp-select", (event) => {
  palette.querySelector("[aria-current]")?.removeAttribute("aria-current");
  event.target.setAttribute("aria-current", "true");
  console.log(event.detail.value); // "#fde68a"
});
```

:::

### En un formulario

Con `name`, el picker mantiene un input oculto que se envía con el formulario.

<div class="hp-demo-card">
  <form id="demo-color-form">
    <hp-color-picker class="color-panel" name="color" value="#7c3aed">
      <label for="demo-color-field">Color del tema</label>
      <hp-color-input>
        <input id="demo-color-field" type="text" />
      </hp-color-input>
    </hp-color-picker>
    <button class="demo-color-submit">Guardar</button>
    <output id="demo-color-sent">Sin enviar</output>
  </form>
</div>

::: code-group

```html [index.html]
<form id="theme-form">
  <hp-color-picker name="color" value="#7c3aed">
    <label for="theme-color">Color del tema</label>
    <hp-color-input>
      <input id="theme-color" type="text" />
    </hp-color-input>
  </hp-color-picker>
  <button>Guardar</button>
</form>
```

```js [main.js]
document.querySelector("#theme-form").addEventListener("submit", (event) => {
  event.preventDefault();
  console.log(new FormData(event.target).get("color")); // "#7c3aed"
});
```

:::

::: info `form.reset()` no cambia el color
El picker conserva el color actual y el campo de texto lo sigue mostrando. Solo se descarta el texto pendiente de aplicar. Para volver al color inicial, asigna `value` en el evento `reset`.
:::

::: warning `<fieldset disabled>` no basta
Un `<fieldset disabled>` nativo no impide la interacción con el puntero. Usa `disabled` en el picker.
:::

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/color-picker @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/color-picker @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/color-picker @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/color-picker @headless-primitives/utils
```

:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/color-picker";
```

Los estilos opcionales, con los gradientes, los thumbs y el foco, están en otro paquete, `@headless-primitives/styles`:

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/styles
```

```bash [npm]
npm install @headless-primitives/styles
```

```bash [yarn]
yarn add @headless-primitives/styles
```

```bash [bun]
bun add @headless-primitives/styles
```

:::

```js
import "@headless-primitives/styles/color-picker.css";
```

## Features

- 🧩 Cinco piezas que funcionan solas o sincronizadas por `hp-color-picker`.
- 🎯 El tono sobrevive al pasar por negro o por grises, y arrastrar no pierde precisión.
- ⌨️ Control completo con teclado, mouse y pantalla táctil.
- ♿️ Inputs `range` nativos para el área y los sliders.
- 🎨 Sin estilos visuales (Headless), con el color expuesto en variables CSS.

## Anatomía

```html
<hp-color-picker>
  <hp-color-area></hp-color-area>
  <hp-color-slider></hp-color-slider>
  <hp-color-swatch></hp-color-swatch>
  <hp-color-input></hp-color-input>
</hp-color-picker>
```

Todas las piezas son opcionales y pueden ir a cualquier profundidad dentro del picker.

## API Reference

### Valores de color

| Tema              | Comportamiento                                                                                                 |
| ----------------- | -------------------------------------------------------------------------------------------------------------- |
| Entrada           | Hex de 3, 4, 6 u 8 dígitos, `rgb()` / `rgba()` y `hsl()` / `hsla()`, con comas o espacios.                     |
| Salida            | `#rrggbb`, `rgb(r g b)` o `hsl(h s% l%)`. El alpha se añade solo cuando es menor que 1.                        |
| Texto inválido    | Se ignora y se conserva el color anterior. Los nombres CSS como `red` no se admiten.                           |
| Color inicial     | `#000000`, igual que `<input type="color">`.                                                                   |
| Dentro del picker | El color es del picker: el `value` de un área, slider o input se ignora al asignarlo y devuelve el del picker. |

### Eventos

| Evento      | Detalle                       | Descripción                                                                                                   |
| ----------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `hp-input`  | `{ value, format, channels }` | Cada cambio de color hecho por el usuario, incluido cada movimiento de un arrastre.                           |
| `hp-change` | `{ value, format, channels }` | Color confirmado: al soltar, con cada tecla, al aplicar el texto o al elegir una muestra dentro de un picker. |
| `hp-select` | `{ value }`                   | Se activa una muestra `selectable` que está fuera de un picker.                                               |

`channels` es `{ h, s, b, a }`: tono `0–360`, saturación y brillo `0–100`, alpha `0–1`, sin redondear.

- **Quién emite:** dentro de un picker, solo el picker. Fuera, cada pieza.
- **Componentes anidados:** los que pongas dentro del picker, como un `hp-toggle-group`, pueden propagar su propio `hp-change`. Comprueba que `event.target` sea el picker.
- **Cambios por código:** asignar propiedades o llamar a `setChannels()` nunca emite.
- **Gestos sin efecto:** si un arrastre termina en el color inicial, no hay `hp-change`.

::: tip Compara `channels`, no `value`
Sobre negro, mover el tono emite eventos aunque `value` siga siendo `#000000`. Si comparas solo el texto, perderás esos cambios.
:::

### `hp-color-picker`

Raíz opcional. Guarda el color y sincroniza las piezas que contiene.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                      | Por Defecto | Descripción                                                     |
| -------------------- | ------------------------- | ----------- | --------------------------------------------------------------- |
| `value`              | `string`                  | `"#000000"` | Color actual, en el formato de `format`.                        |
| `format`             | `"hex" \| "rgb" \| "hsl"` | `"hex"`     | Formato de `value` y de los eventos.                            |
| `name`               | `string`                  | `""`        | Nombre del campo en el formulario. Sin nombre no se envía.      |
| `disabled`           | `boolean`                 | `false`     | Deshabilita todas las piezas y excluye el campo del formulario. |

#### Propiedades de solo lectura

| Propiedad  | Tipo            | Descripción                                   |
| ---------- | --------------- | --------------------------------------------- |
| `channels` | `ColorChannels` | Copia de los canales actuales, sin redondear. |

#### Métodos

| Método                 | Descripción                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------- |
| `setChannels(partial)` | Cambia algunos canales sin emitir eventos. Ejemplo: `picker.setChannels({ a: 0.5 })`. |

### `hp-color-area`

Superficie de dos dimensiones: la saturación crece hacia la derecha y el brillo hacia arriba.

#### Atributos / Propiedades

| Atributo / Propiedad                   | Tipo      | Por Defecto    | Descripción                                        |
| -------------------------------------- | --------- | -------------- | -------------------------------------------------- |
| `value`                                | `string`  | `"#000000"`    | Color completo en hex, si está fuera de un picker. |
| `disabled`                             | `boolean` | `false`        | Deshabilita la interacción.                        |
| `saturation-label` / `saturationLabel` | `string`  | `"Saturation"` | Nombre accesible de la saturación. Tradúcelo.      |
| `brightness-label` / `brightnessLabel` | `string`  | `"Brightness"` | Nombre accesible del brillo. Tradúcelo.            |

#### Atributos ARIA gestionados automáticamente

- `aria-label` — En cada input, con el nombre de su canal.
- `aria-valuetext` — Ambos canales, por ejemplo `"Saturación 76%, Brillo 96%"`.
- `aria-orientation="vertical"` — En el input de brillo.

### `hp-color-slider`

Control de un solo canal.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                                               | Por Defecto      | Descripción                                                                |
| -------------------- | -------------------------------------------------- | ---------------- | -------------------------------------------------------------------------- |
| `channel`            | `"hue" \| "saturation" \| "brightness" \| "alpha"` | `"hue"`          | Canal que controla.                                                        |
| `value`              | `string`                                           | `"#000000"`      | Color completo en hex, no el número del canal, si está fuera de un picker. |
| `label`              | `string`                                           | Canal, en inglés | Nombre accesible. Tradúcelo.                                               |
| `disabled`           | `boolean`                                          | `false`          | Deshabilita la interacción.                                                |

#### Atributos ARIA gestionados automáticamente

- `aria-label` — El valor de `label` o el nombre del canal.
- `aria-valuetext` — El valor con su unidad, por ejemplo `"217°"` o `"50%"`.

### `hp-color-swatch`

Muestra de color. Sin `value`, muestra el color actual del picker.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto      | Descripción                                                                                                                                                                          |
| -------------------- | --------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `value`              | `string`  | Color del picker | Color propio, también dentro de un picker. Vacío, vuelve a mostrar el del picker. Un color no admitido, como un nombre CSS, se ignora: sin otro color propio, muestra el del picker. |
| `selectable`         | `boolean` | `false`          | La convierte en un botón.                                                                                                                                                            |
| `disabled`           | `boolean` | `false`          | Deshabilita la selección.                                                                                                                                                            |

#### Atributos ARIA gestionados automáticamente

- `role` — `"img"`, o `"button"` con `selectable`.
- `aria-label` — El color en texto, salvo que definas `aria-label` o `aria-labelledby`.
- `tabindex` — `"0"` con `selectable`, `"-1"` si además está deshabilitada.
- `aria-disabled` — `"true"` con `selectable` y deshabilitada.
- `aria-pressed` y `data-state="on | off"` — Solo con `selectable` dentro de un picker: indican si es el color actual.

### `hp-color-input`

Campo de texto. Acepta cualquier formato de entrada y lo reescribe en el suyo al confirmar.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                      | Por Defecto            | Descripción                                                        |
| -------------------- | ------------------------- | ---------------------- | ------------------------------------------------------------------ |
| `format`             | `"hex" \| "rgb" \| "hsl"` | El del picker, o `hex` | Formato del texto. No cambia el formato de los eventos del picker. |
| `value`              | `string`                  | `"#000000"`            | Color, si está fuera de un picker.                                 |
| `label`              | `string`                  | `"Color"`              | Nombre accesible si el campo no tiene otro. Tradúcelo.             |
| `disabled`           | `boolean`                 | `false`                | Deshabilita el campo.                                              |

#### Usar tu propio `<input>`

Si contiene un `<input>` de tipo `text` o `search`, lo usa; si no, crea uno. Los inputs de otros tipos se ignoran. Un `<label>` asociado, `aria-label` o `aria-labelledby` tienen prioridad sobre `label`.

#### Cuándo se aplica el texto

| Acción                           | Texto válido          | Texto inválido                                   |
| -------------------------------- | --------------------- | ------------------------------------------------ |
| `Enter`                          | Se aplica             | Se conserva y se marca con `aria-invalid="true"` |
| Perder el foco                   | Se aplica             | Se restaura el color actual                      |
| `Escape` con un cambio pendiente | Se descarta el cambio | Se descarta el cambio                            |

### Estilos

#### Variables CSS

El componente las actualiza en cada elemento. Úsalas para pintar superficies, no las asignes.

| Variable                | Elementos                          | Descripción                                      |
| ----------------------- | ---------------------------------- | ------------------------------------------------ |
| `--hp-color-value`      | Todos                              | Color con alpha. En una muestra, el que muestra. |
| `--hp-color-opaque`     | Todos                              | El mismo color sin alpha.                        |
| `--hp-color-hue`        | Todos                              | Tono, `0–360`, sin unidad.                       |
| `--hp-color-saturation` | Todos                              | Saturación HSB, `0–100`, sin unidad.             |
| `--hp-color-x`          | `hp-color-area`, `hp-color-slider` | Posición horizontal del thumb, en porcentaje.    |
| `--hp-color-y`          | `hp-color-area`                    | Posición vertical del thumb, en porcentaje.      |

#### Atributos `data-*`

| Atributo                                                    | Elementos                                    | Descripción                                                       |
| ----------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------- |
| `data-hp-component`                                         | Todos                                        | Nombre de la pieza, por ejemplo `color-area`.                     |
| `data-disabled`                                             | Todos                                        | Deshabilitado, por sí mismo o por el picker.                      |
| `data-dragging`                                             | `hp-color-area`, `hp-color-slider`           | Hay un arrastre en curso.                                         |
| `data-channel`                                              | `hp-color-slider`                            | Canal actual.                                                     |
| `data-state="on \| off"`                                    | `hp-color-swatch`                            | Solo con `selectable` dentro de un picker: si es el color actual. |
| `data-hp-color-area-thumb`                                  | Thumb del área                               | Parte creada por el componente.                                   |
| `data-hp-color-slider-track` / `data-hp-color-slider-thumb` | Pista y thumb del slider                     | Partes creadas por el componente.                                 |
| `data-hp-color-input`                                       | `<input>` de `hp-color-input`                | Campo en uso, propio o creado.                                    |
| `data-hp-color-range`                                       | `<input type="range">` del área y del slider | Input nativo que recibe el foco.                                  |
| `data-hp-color-picker-input`                                | `<input type="hidden">` de `hp-color-picker` | Campo del formulario, solo con `name`.                            |

#### Tokens de los estilos opcionales

| Variable                  | Por Defecto | Descripción                          |
| ------------------------- | ----------- | ------------------------------------ |
| `--hp-color-area-height`  | `160px`     | Alto del área.                       |
| `--hp-color-track-height` | `24px`      | Grosor de las pistas.                |
| `--hp-color-thumb-size`   | `24px`      | Tamaño del thumb, nunca menor.       |
| `--hp-color-swatch-size`  | `32px`      | Tamaño de la muestra, mínimo `24px`. |

## Accesibilidad

No existe un patrón WAI-ARIA APG para selectores de color. El área y los sliders siguen el [patrón Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) mediante inputs `range` nativos.

- **Nombra el panel.** El picker no tiene rol propio: añade `role="group"` y `aria-labelledby` con el `id` de un título visible, o `aria-label` si no lo hay. Dentro de un popover basta con su título.
- **Traduce los nombres.** Los textos por defecto están en inglés.
- **Nombra las muestras.** Un lector de pantalla lee `#dc2626` si no defines `aria-label="Rojo"`.
- **Incluye `hp-color-input`.** Permite escribir un color exacto sin arrastrar.

### Navegación por teclado

**`hp-color-area`** — un solo punto de tabulación. El foco pasa al canal que se modifica.

| Tecla                      | Acción                        |
| -------------------------- | ----------------------------- |
| `ArrowRight` / `ArrowLeft` | Saturación +1 / −1.           |
| `ArrowUp` / `ArrowDown`    | Brillo +1 / −1.               |
| `Shift` + flecha           | El mismo cambio, de 10 en 10. |
| `End` / `Home`             | Saturación +10 / −10.         |
| `PageUp` / `PageDown`      | Brillo +10 / −10.             |

**`hp-color-slider`**

| Tecla                                   | Acción                     |
| --------------------------------------- | -------------------------- |
| `ArrowRight` / `ArrowUp`                | +1.                        |
| `ArrowLeft` / `ArrowDown`               | −1.                        |
| `Shift` + flecha, `PageUp` / `PageDown` | De 10 en 10.               |
| `Home` / `End`                          | Mínimo / máximo del canal. |

**`hp-color-swatch` con `selectable`**

| Tecla             | Acción                 |
| ----------------- | ---------------------- |
| `Enter` / `Space` | Selecciona la muestra. |

**`hp-color-input`**

| Tecla    | Acción                                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------------------- |
| `Enter`  | Aplica el cambio pendiente sin enviar el formulario. Sin cambios pendientes, lo envía.                         |
| `Escape` | Descarta el cambio pendiente sin cerrar el popover o diálogo. Sin cambios pendientes, actúa de forma habitual. |

<script setup>
import { onMounted } from "vue";

onMounted(() => {
  const popover = document.querySelector(".accent-picker hp-popover");
  const trigger = popover.querySelector("hp-popover-trigger");
  const content = popover.querySelector("hp-popover-content");
  popover.addEventListener("hp-close", () => {
    if (content.contains(document.activeElement)) trigger.focus();
  });

  const preview = document.querySelector("#demo-color-preview");
  document.querySelector("#demo-color-hue").addEventListener("hp-input", (event) => {
    preview.value = event.detail.value;
  });

  const palette = document.querySelector("#demo-color-palette");
  palette.addEventListener("hp-select", (event) => {
    palette.querySelector("[aria-current]")?.removeAttribute("aria-current");
    event.target.setAttribute("aria-current", "true");
  });

  document.querySelector("#demo-color-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const color = new FormData(event.target).get("color");
    document.querySelector("#demo-color-sent").textContent = `Enviado: ${color}`;
  });
});
</script>

<style>
.color-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 260px;
}

/* Surfaces: black adds the brightness, white the saturation */
.color-panel hp-color-area {
  height: 160px;
  border-radius: 8px;
  background-image:
    linear-gradient(to top, #000, transparent),
    linear-gradient(to right, #fff, hsl(var(--hp-color-hue) 100% 50%));
}

.color-panel [data-hp-color-slider-track] {
  border-radius: 999px;
}

.color-panel [data-channel="hue"] [data-hp-color-slider-track] {
  background: linear-gradient(to right, red, yellow, lime, cyan, blue, magenta, red);
}

/* The checkerboard makes transparency visible */
.color-panel [data-channel="alpha"] [data-hp-color-slider-track] {
  background:
    linear-gradient(to right, transparent, var(--hp-color-opaque)),
    conic-gradient(#cbd5e1 25%, #fff 0 50%, #cbd5e1 0 75%, #fff 0) 0 0 / 8px 8px;
}

/* White with a dark outline is visible on any color */
.color-panel [data-hp-color-area-thumb],
.color-panel [data-hp-color-slider-thumb] {
  width: 24px;
  height: 24px;
  border: 2px solid #fff;
  border-radius: 50%;
  box-shadow:
    0 0 0 1px #0f172a,
    inset 0 0 0 1px #0f172a;
}

/* Focus lives in a hidden input inside the thumb */
.color-panel [data-hp-color-area-thumb]:focus-within,
.color-panel [data-hp-color-slider-thumb]:focus-within {
  outline: 3px solid var(--vp-c-brand-1);
  outline-offset: 3px;
}

.color-panel hp-color-input input {
  width: 100%;
}

.color-panel hp-color-input input:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.color-panel hp-color-input input[aria-invalid="true"] {
  border: 2px solid #dc2626;
}

.color-palette {
  display: flex;
  gap: 12px;
}

.color-swatch {
  box-sizing: border-box;
  width: 32px;
  height: 32px;
  border: 1px solid #64748b;
  border-radius: 6px;
  background:
    linear-gradient(var(--hp-color-value), var(--hp-color-value)),
    conic-gradient(#cbd5e1 25%, #fff 0 50%, #cbd5e1 0 75%, #fff 0) 0 0 / 8px 8px;
}

.color-swatch[role="button"] {
  cursor: pointer;
}

.color-swatch[role="button"]:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

/* Current color: a thick border, not only a color change */
.color-swatch[data-state="on"],
.color-swatch[aria-current="true"] {
  border: 3px solid var(--vp-c-text-1);
  box-shadow: inset 0 0 0 2px var(--vp-c-bg);
}

/* The colors are the information, so forced colors must not replace them */
@media (forced-colors: active) {
  .color-panel hp-color-area,
  .color-panel [data-hp-color-slider-track],
  .color-swatch {
    forced-color-adjust: none;
  }
}

.color-trigger {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--vp-c-text-3);
  border-radius: 8px;
  cursor: pointer;
}

.color-trigger:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

/* hp-popover computes coordinates relative to itself, so the content cannot stay fixed */
hp-popover-content.color-popover {
  position: absolute;
  padding: 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg);
}

#demo-color-form {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

.demo-color-submit {
  padding: 8px 16px;
  border-radius: 8px;
  background: var(--vp-button-brand-bg);
  color: var(--vp-button-brand-text);
}
</style>
