# Dialog <span class="hp-badge">Nuevo</span>

Modal overlay con focus trap, scroll lock y backdrop. Implementa el patrón [WAI-ARIA Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/). Para confirmaciones destructivas que no deben cerrarse con ESC ni click en backdrop, usa [`<hp-alert-dialog>`](./alert-dialog.md).

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-dialog` usando únicamente `@headless-primitives/utils/base.css`. El focus trap, scroll lock, ESC para cerrar y todos los atributos ARIA funcionan completamente sin ningún estilo visual.

<div class="hp-demo-card">
  <hp-dialog id="bare-dialog">
    <hp-dialog-trigger><button>Abrir Dialog (sin estilos)</button></hp-dialog-trigger>
    <hp-dialog-backdrop></hp-dialog-backdrop>
    <hp-dialog-content>
      <p>Contenido del dialog sin estilos. El foco queda atrapado aquí.</p>
      <button onclick="this.closest('hp-dialog').close()">Cerrar</button>
    </hp-dialog-content>
  </hp-dialog>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-dialog>
    <hp-dialog-trigger>
      <button class="btn btn-primary">Abrir Diálogo</button>
    </hp-dialog-trigger>
    <hp-dialog-backdrop class="dialog-backdrop"></hp-dialog-backdrop>
    <hp-dialog-content class="dialog-content">
      <h2>Título del Diálogo</h2>
      <p>Este es el contenido del diálogo modal. Puedes poner cualquier cosa aquí.</p>
      <div class="demo-dlg-footer">
        <button class="btn" onclick="this.closest('hp-dialog').close()">Cancelar</button>
        <button class="btn btn-secondary" onclick="this.closest('hp-dialog').close()">Confirmar</button>
      </div>
    </hp-dialog-content>
  </hp-dialog>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-dialog>
  <hp-dialog-trigger>
    <button class="open-dialog">Abrir Diálogo</button>
  </hp-dialog-trigger>
  <hp-dialog-backdrop class="backdrop"></hp-dialog-backdrop>
  <hp-dialog-content class="dialog-content">
    <h2>Título</h2>
    <p>Contenido del diálogo.</p>
    <button onclick="this.closest('hp-dialog').close()">Cerrar</button>
  </hp-dialog-content>
</hp-dialog>
```

```css [style.css]
.backdrop {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.5);
}

.dialog-content {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
  max-width: 400px;
  width: 90%;
}

.open-dialog {
  padding: 10px 20px;
  background: var(--vp-c-brand-1);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-dialog>
  <hp-dialog-trigger>
    <button class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
      Abrir Diálogo
    </button>
  </hp-dialog-trigger>
  <hp-dialog-backdrop class="fixed inset-0 bg-black bg-opacity-50"></hp-dialog-backdrop>
  <hp-dialog-content
    class="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white p-5 rounded-lg shadow-xl max-w-md w-full"
  >
    <h2 class="text-xl font-bold mb-4">Título</h2>
    <p class="mb-4">Contenido del diálogo.</p>
    <button
      class="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
      onclick="this.closest('hp-dialog').close()"
    >
      Cerrar
    </button>
  </hp-dialog-content>
</hp-dialog>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/dialog
```

```bash [npm]
npm install @headless-primitives/dialog
```

```bash [yarn]
yarn add @headless-primitives/dialog
```

```bash [bun]
bun add @headless-primitives/dialog
```

:::

## Features

- ⌨️ `Escape` cierra el dialog.
- ♿️ Focus trap automático, `role="dialog"` y `aria-modal`.
- 🎨 Sin estilos visuales (Headless) — posicionamiento y backdrop via `base.css`.
- 🔒 Scroll lock del body mientras el dialog está abierto.
- 🖱️ Click en backdrop cierra el dialog. Sin backdrop, un click en la página no lo cierra.

## Anatomía

```html
<hp-dialog>
  <hp-dialog-trigger></hp-dialog-trigger>
  <hp-dialog-backdrop></hp-dialog-backdrop>
  <hp-dialog-content>
    <hp-dialog-title></hp-dialog-title>
    <hp-dialog-close></hp-dialog-close>
  </hp-dialog-content>
</hp-dialog>
```

## API Reference

### `hp-dialog`

Contenedor principal que coordina trigger, backdrop y content.

#### Eventos

| Evento     | Detalle | Descripción                          |
| ---------- | ------- | ------------------------------------ |
| `hp-open`  | —       | Se emite cuando el dialog se abre.   |
| `hp-close` | —       | Se emite cuando el dialog se cierra. |

#### Métodos

| Método    | Descripción                         |
| --------- | ----------------------------------- |
| `open()`  | Abre el dialog programáticamente.   |
| `close()` | Cierra el dialog programáticamente. |

### `hp-dialog-trigger`

El elemento que abre el dialog al hacer click.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `tabindex="0"` — Valor por defecto cuando no está deshabilitado y no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe. Al deshabilitar se retira; al habilitar vuelve el valor propio o, dentro de `hp-toolbar`, `-1`: la toolbar elige su tab stop.
- `aria-expanded` — `"true"` cuando el dialog está abierto, `"false"` cuando cerrado.
- `aria-controls` — ID del content cuando abierto.
- `aria-disabled` — Sincronizado con el estado `disabled`.

### `hp-dialog-content`

El contenido modal con focus trap.

#### Atributos ARIA gestionados automáticamente

- `role="dialog"` — Aplicado siempre.
- `aria-modal="true"` — Siempre presente.
- `aria-hidden` — `"true"` cuando cerrado, ausente cuando abierto.
- `data-state` — `"open"` | `"closed"`.
- `data-hp-overlay-content` — Presente siempre (usado por `base.css` para posicionamiento fijo).
- `data-hp-focus-trap` — Presente mientras está abierto. De uso interno del focus trap: no dependas de él en estilos ni en scripts.
- `tabindex="-1"` — Presente mientras está abierto, si el contenido no tiene un `tabindex` propio. Un click en texto o en una zona vacía deja el foco en el contenido, y el teclado sigue funcionando dentro de él. `Tab` no se detiene en el contenido.
- `id` — Generado automáticamente si no proporcionado. Un `id` tuyo con la forma de los que genera la librería, que es `hp-` seguido de un UUID, como el que devuelve `uid()`, se reemplaza.

### `hp-dialog-backdrop`

Overlay visual que bloquea interacción fuera del dialog.

#### Atributos ARIA gestionados automáticamente

- `data-hp-backdrop` — Presente siempre.
- `data-state` — `"open"` | `"closed"`.

### `hp-dialog-title`

Título semántico del dialog: el content lo enlaza con `aria-labelledby`. Recibe un `id` si no tiene uno. Sin título se conserva el `aria-labelledby` que escribas en el content.

### `hp-dialog-description`

Texto que describe el dialog: el content lo enlaza con `aria-describedby`, igual que el título.

### `hp-dialog-close`

Botón que cierra el dialog al activarse, con click, `Enter` o `Space`.

No emite eventos propios: `hp-close` lo emite `hp-dialog`, una sola vez por cierre. Para reaccionar al cierre escucha `hp-close` en `hp-dialog`; para reaccionar solo a la activación del botón, escucha su `click` y su `keydown` (`Enter` y `Space` no generan un `click`). En versiones anteriores el botón también emitía un `hp-close` que subía hasta el dialog, por lo que un listener en `hp-dialog` se ejecutaba dos veces.

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `tabindex="0"` — Siempre focusable.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Dialog (Modal)](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

### Navegación por teclado

| Tecla             | Acción                                                            |
| ----------------- | ----------------------------------------------------------------- |
| `Escape`          | Cierra el dialog.                                                 |
| `Tab`             | Navega entre elementos focusables dentro del dialog (focus trap). |
| `Shift + Tab`     | Navega en reversa dentro del focus trap.                          |
| `Enter` / `Space` | Activa el trigger para abrir, o el botón de cierre para cerrar.   |

`Escape` cierra un solo nivel, esté donde esté el foco: también si un clic en la página lo dejó en ningún elemento. Si lo usa un componente abierto dentro del dialog, como un `hp-select` u otro modal, se cierra ese componente y el dialog sigue abierto. El `Escape` que cancela un texto en composición, por ejemplo en japonés, tampoco lo cierra.

Si abres un modal propio encima que no es un `<dialog>`, pon `inert` en el resto de la página: el dialog no usa el `Escape` y lo recibe tu modal. Sin `inert`, lo recibe solo mientras tiene el foco y lleva `aria-modal="true"`.

Un elemento del contenido puede quedarse con la tecla si llama a `preventDefault()` o a `stopPropagation()`. El dialog se cierra cuando el evento llega a `window`, así que un manejador que detiene la tecla antes, en el contenido o en `document`, lo deja abierto.

### Foco inicial

Al abrir, el foco va al primer elemento del content que puede recibirlo. Si dentro no hay ningún elemento que pueda recibirlo, el foco queda en el propio content.

### Clic en el backdrop

Un clic en el backdrop cierra el dialog si empieza y termina en él. Seleccionar texto del contenido y soltar el botón en el backdrop no lo cierra. Sin backdrop, un clic en la página no lo cierra. Con otro modal abierto dentro, el clic es solo para el de encima.

Se cierra una tarea después del clic, cuando ya han terminado sus manejadores, y `stopPropagation()` no lo evita. El foco vuelve entonces al elemento que lo tenía antes de abrir: para llevarlo a otro sitio, hazlo en `hp-close`. Un test que comprueba el estado tiene que esperar:

```js
backdrop.click();
await new Promise((resolve) => setTimeout(resolve));
```

Al cerrarse, el dialog cierra antes lo que esté abierto dentro, y cada componente emite su evento.

### Partes que llegan después

El trigger, el backdrop, el content, el título y la descripción pueden añadirse, quitarse o reemplazarse en cualquier momento, también con el dialog abierto, como hacen React y Vue con una parte condicional. Un content que llega con el dialog abierto se muestra abierto y recibe el foco, salvo en dos casos: si otro modal está abierto encima, el foco se queda en ese, y si la página ya enfocó un elemento dentro del content, como hace `autoFocus` en React, se queda en él. Al cerrar, el foco vuelve al elemento que lo tenía al abrir. Si ya no está en la página, lo recibe el trigger.

## Ejemplos

### Control Programático

```javascript
const dialog = document.querySelector("hp-dialog");

// Abrir
dialog.open();

// Cerrar
dialog.close();

// Escuchar eventos
dialog.addEventListener("hp-open", () => console.log("Abierto"));
dialog.addEventListener("hp-close", () => console.log("Cerrado"));
```
