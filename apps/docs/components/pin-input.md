# Pin Input <span class="hp-badge">Nuevo</span>

El componente `hp-pin-input` captura un código PIN u OTP de longitud fija, con un campo individual por carácter. Auto-avanza el foco, retrocede con Backspace y distribuye texto pegado automáticamente.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-pin-input length="4" type="numeric"></hp-pin-input>
</div>

### Con estilos personalizados

<div class="hp-demo-card demo-pin-card">
  <div>
    <p class="demo-pin-label">Numérico — 4 dígitos</p>
    <hp-pin-input class="demo-pin" length="4" type="numeric" placeholder="·"></hp-pin-input>
  </div>
  <div>
    <p class="demo-pin-label">OTP — 6 dígitos</p>
    <hp-pin-input class="demo-pin" length="6" type="numeric" placeholder="·"></hp-pin-input>
  </div>
  <div>
    <p class="demo-pin-label">Alfanumérico</p>
    <hp-pin-input class="demo-pin" length="6" type="alphanumeric" placeholder="–"></hp-pin-input>
  </div>
  <div>
    <p class="demo-pin-label">Deshabilitado</p>
    <hp-pin-input class="demo-pin" length="4" type="numeric" disabled placeholder="·"></hp-pin-input>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-pin-input id="my-pin" length="6" type="numeric"></hp-pin-input>

<script type="module">
  import "@headless-primitives/pin-input";

  const pin = document.getElementById("my-pin");

  pin.addEventListener("hp-change", (e) => {
    console.log("Valor actual:", e.detail.value);
  });

  pin.addEventListener("hp-complete", (e) => {
    console.log("PIN completo:", e.detail.value);
  });
</script>
```

```css [style.css]
hp-pin-input {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
}

hp-pin-input input {
  width: 2.75rem;
  height: 2.75rem;
  text-align: center;
  font-family: monospace;
  font-size: 1.25rem;
  font-weight: 700;
  border: 2px solid #e2e8f0;
  border-radius: 0.5rem;
  outline: none;
}

hp-pin-input input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.2);
}

hp-pin-input[data-state="complete"] input {
  border-color: #16a34a;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-pin-input
  id="my-pin"
  length="6"
  type="numeric"
  class="inline-flex items-center gap-2"
></hp-pin-input>

<style>
  #my-pin input {
    @apply w-11 h-11 text-center font-mono text-xl font-bold
           border-2 border-slate-200 rounded-lg bg-slate-50 text-slate-900 p-0
           outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200/50;
  }
  #my-pin[data-state="complete"] input {
    @apply border-green-500 ring-2 ring-green-200/50;
  }
</style>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/pin-input
```

```bash [npm]
npm install @headless-primitives/pin-input
```

```bash [yarn]
yarn add @headless-primitives/pin-input
```

```bash [bun]
bun add @headless-primitives/pin-input
```

:::

## Features

- ⌨️ Auto-avance, Backspace inteligente, `ArrowLeft`/`Right`, `Home`/`End`.
- ♿️ `role="group"`, `aria-label` por slot y `autocomplete="one-time-code"` automáticos.
- 🎨 Sin estilos visuales (Headless).
- 📋 Soporte de pegado con distribución automática.
- 🔢 Tipos: `numeric` (solo dígitos) o `alphanumeric`.
- 📝 Envía el código con el formulario, con `name`.

## Anatomía

```html
<hp-pin-input length="4" type="numeric">
  <!-- Generado automáticamente: -->
  <!-- <input data-hp-pin-slot="0" aria-label="Digit 1" ... /> -->
  <!-- <input data-hp-pin-slot="1" aria-label="Digit 2" ... /> -->
  <!-- <input data-hp-pin-slot="2" aria-label="Digit 3" ... /> -->
  <!-- <input data-hp-pin-slot="3" aria-label="Digit 4" ... /> -->
</hp-pin-input>
```

## Formularios

Con `name`, el componente participa en su formulario como un solo `<input type="text">`: envía una entrada, su `name` con su `value`. Los campos de cada carácter no tienen `name` y no envían nada por su cuenta.

::: code-group

```html [index.html]
<form id="verify">
  <hp-label for="code">Código de verificación</hp-label>
  <hp-pin-input id="code" name="code" length="6"></hp-pin-input>
  <button type="submit">Verificar</button>
</form>
```

```js [main.js]
const form = document.querySelector("#verify");
const pin = document.querySelector("#code");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  // Se envía lo que está escrito, también si faltan caracteres.
  if (pin.value.length < pin.length) return;
  new FormData(form).get("code"); // "123456"
});
```

:::

Se envía lo que está escrito, **también si el código está incompleto o vacío**: un código vacío envía `code=`, como un `<input type="text">`. Para saber si está completo, compara `pin.value.length` con `pin.length`, como en el ejemplo, o lee `data-state="complete"`. Compruébalo también en el servidor.

La entrada sigue los cambios de `name`, `length` y `disabled`, los del usuario y los de `clear()`. Ya está actualizada en `hp-change` y en `hp-complete`. No se envía nada cuando el componente:

- no tiene `name`;
- está deshabilitado, por su propio `disabled` o por un `<fieldset disabled>` o un `hp-fieldset` deshabilitado que lo contiene.

`Enter` en un campo envía el formulario. Necesita un botón de envío: sin él, HTML no envía con `Enter` un formulario que tiene varios campos de texto. Con el atributo `form="id"`, los campos también pertenecen a ese formulario.

Para corregir lo que escribe el usuario, por ejemplo para pasarlo a mayúsculas, cambia los campos en un listener de `hp-change` o de `hp-complete`: el formulario envía el resultado, sin hacer nada más. Si tu código escribe en los campos en otro momento, lanza después un evento `input` en cada uno. Sin él, el formulario sigue enviando el valor anterior.

El envío usa `ElementInternals`, disponible desde Chrome 77, Firefox 98 y Safari 16.4. En un navegador sin esa API, el componente funciona, pero no envía nada. La [guía de formularios](/guide/forms) explica cómo añadir un polyfill.

### Etiquetas

Un clic en un `<label>` nativo, con `for` o alrededor del componente, lleva el foco al primer campo y no cambia el valor. `hp-label` con `for` hace lo mismo. Un `<label>` que rodea también otro control pertenece solo al primero.

Un `<label>` nativo no le da nombre accesible al grupo, que se sigue anunciando como "PIN input". Usa `hp-label` con `for`, o `aria-label` en el componente.

### Restablecer el formulario

`form.reset()` vacía el componente, aunque no tenga `name`, y no mueve el foco. Al volver atrás en el historial, el navegador restaura el último código. Ninguno de los dos casos emite eventos: si guardas el código en tu aplicación, actualízalo en un `setTimeout` dentro del evento `reset` del formulario, porque durante el evento, `pin.value` todavía es el anterior. Una microtarea no basta: con un clic en el botón de restablecer, se ejecuta antes del cambio. React ejecuta `form.reset()` al terminar una función pasada a `<form action>`.

El navegador no guarda el código para restaurarlo si alguno de los campos tiene `type="password"` o `autocomplete="off"`, igual que con un input nativo. Escribe esos atributos antes de que el usuario empiece a escribir.

### Componente deshabilitado

Dentro de un fieldset deshabilitado, el componente queda deshabilitado igual que con `disabled`, y se anuncia así. Su propiedad `disabled` no cambia.

Para el navegador, es un control de formulario deshabilitado y coincide con `:disabled`. En Chromium, los clics del mouse en un componente deshabilitado no llegan a la página, tampoco los que caen entre dos campos.

### Hidratación

El componente crea sus campos al cargarse, y no están en el HTML del servidor. Si se carga antes de la hidratación, React 19 vuelve a crear el árbol en el cliente, con o sin `name`. Para evitarlo, cárgalo después, por ejemplo con `import()` en un `useEffect`.

## API Reference

### `hp-pin-input`

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                            | Por Defecto | Descripción                                                                                          |
| -------------------- | ------------------------------- | ----------- | ---------------------------------------------------------------------------------------------------- |
| `length`             | `number`                        | `4`         | Número de slots.                                                                                     |
| `type`               | `"numeric"` \| `"alphanumeric"` | `"numeric"` | Caracteres permitidos.                                                                               |
| `placeholder`        | `string`                        | `"○"`       | Carácter de placeholder por slot.                                                                    |
| `disabled`           | `boolean`                       | `false`     | Deshabilita todos los inputs. No se envía nada.                                                      |
| `name`               | `string`                        | `""`        | Nombre con el que se envía el código. Sin `name`, no se envía nada. Ver [Formularios](#formularios). |
| `form`               | `HTMLFormElement \| null`       | `null`      | Formulario del componente. El atributo `form="id"` elige uno que no lo contiene.                     |

Un `length` borrado (`null`, `undefined` o el atributo quitado), menor que 1 o que no es un número da 4 slots. Vue borra un número asignando `0`, así que `0` también da 4. Al cambiar `length`, los slots que quedan conservan su carácter, y el cambio no emite eventos.

Con `placeholder=""` los slots no muestran nada. Al borrarlo con `null`, `undefined` o quitando el atributo, vuelve a `"○"`. La propiedad `placeholder` se refleja en el atributo.

#### Propiedades de solo lectura

| Propiedad | Tipo     | Descripción                                                              |
| --------- | -------- | ------------------------------------------------------------------------ |
| `value`   | `string` | Valor combinado de todos los slots, y lo que se envía con el formulario. |

Al mover el componente a otro lugar del documento, o al quitarlo y volver a insertarlo, conserva su valor. Una copia (`cloneNode(true)` o `innerHTML`) empieza vacía.

#### Métodos

| Método    | Descripción                                    |
| --------- | ---------------------------------------------- |
| `clear()` | Vacía todos los slots y mueve foco al primero. |

#### Eventos

| Evento        | Detalle             | Descripción                          |
| ------------- | ------------------- | ------------------------------------ |
| `hp-change`   | `{ value: string }` | Cada vez que cambia algún slot.      |
| `hp-complete` | `{ value: string }` | Cuando todos los slots están llenos. |

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Siempre presente.
- `aria-label` — `"PIN input"` por defecto.
- `aria-disabled` — `"true"` con `disabled` o dentro de un fieldset deshabilitado.
- `data-state` — `"complete"` | `"incomplete"`.
- `data-type` — Espejo del `type`.

#### Atributos de cada slot (`<input>`)

- `aria-label` — `"Digit N"` (1-based).
- `maxlength="1"` — Solo un carácter.
- `inputmode` — `"numeric"` o `"text"`.
- `autocomplete="one-time-code"` — OTP en dispositivos móviles.

## Accesibilidad

Implementa el patrón OTP Input Group con `role="group"`.

### Navegación por teclado

| Tecla            | Acción                                           |
| ---------------- | ------------------------------------------------ |
| Carácter válido  | Ingresa y avanza al siguiente slot.              |
| `Backspace`      | Borra y retrocede al slot anterior si vacío.     |
| `ArrowLeft`      | Mueve foco al slot anterior.                     |
| `ArrowRight`     | Mueve foco al slot siguiente.                    |
| `Enter`          | Envía el formulario, si tiene un botón de envío. |
| `Home`           | Mueve foco al primer slot.                       |
| `End`            | Mueve foco al último slot.                       |
| `Ctrl+V` / Pegar | Distribuye texto desde el slot activo.           |
