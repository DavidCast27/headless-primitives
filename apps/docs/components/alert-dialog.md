# Alert Dialog <span class="hp-badge">Nuevo</span>

Modal especializado para confirmaciones destructivas. Implementa el patrón [WAI-ARIA Alert Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/): aplica `role="alertdialog"` automáticamente, bloquea `Escape` y click en backdrop, y enfoca el botón **Cancelar** al abrir para prevenir confirmaciones accidentales. Para diálogos descartables convencionales, usa [`<hp-dialog>`](./dialog.md).

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-alert-dialog` usando únicamente `@headless-primitives/utils/base.css`. El focus trap, el bloqueo de ESC y el bloqueo de backdrop funcionan completamente.

<div class="hp-demo-card">
  <hp-alert-dialog>
    <hp-alert-dialog-trigger><button>Abrir Alert Dialog (sin estilos)</button></hp-alert-dialog-trigger>
    <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
    <hp-alert-dialog-content>
      <hp-alert-dialog-title>¿Confirmar acción irreversible?</hp-alert-dialog-title>
      <hp-alert-dialog-description>Esta acción no se puede deshacer.</hp-alert-dialog-description>
      <hp-alert-dialog-cancel><button>Cancelar</button></hp-alert-dialog-cancel>
      <hp-alert-dialog-action><button>Confirmar</button></hp-alert-dialog-action>
    </hp-alert-dialog-content>
  </hp-alert-dialog>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-alert-dialog>
    <hp-alert-dialog-trigger>
      <button class="adlg-btn primary">Eliminar elemento</button>
    </hp-alert-dialog-trigger>
    <hp-alert-dialog-backdrop class="adlg-backdrop"></hp-alert-dialog-backdrop>
    <hp-alert-dialog-content class="adlg-content">
      <hp-alert-dialog-title class="adlg-title">Confirmar eliminación</hp-alert-dialog-title>
      <hp-alert-dialog-description class="adlg-body">¿Estás seguro? Esta acción no se puede deshacer.</hp-alert-dialog-description>
      <div class="adlg-footer">
        <hp-alert-dialog-cancel class="adlg-btn secondary">Cancelar</hp-alert-dialog-cancel>
        <hp-alert-dialog-action class="adlg-btn danger">Eliminar</hp-alert-dialog-action>
      </div>
    </hp-alert-dialog-content>
  </hp-alert-dialog>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-alert-dialog>
  <hp-alert-dialog-trigger>
    <button class="open-alert">Eliminar elemento</button>
  </hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop class="backdrop"></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content class="content">
    <hp-alert-dialog-title>Confirmar eliminación</hp-alert-dialog-title>
    <hp-alert-dialog-description>
      ¿Estás seguro? Esta acción no se puede deshacer.
    </hp-alert-dialog-description>
    <div class="actions">
      <hp-alert-dialog-cancel class="btn">Cancelar</hp-alert-dialog-cancel>
      <hp-alert-dialog-action class="btn danger">Eliminar</hp-alert-dialog-action>
    </div>
  </hp-alert-dialog-content>
</hp-alert-dialog>
```

```css [style.css]
.backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
}

.content {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: white;
  padding: 1.5rem;
  border-radius: 12px;
  max-width: 400px;
  width: 90%;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  margin-top: 1.5rem;
}

.btn.danger {
  background: #dc2626;
  color: white;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-alert-dialog>
  <hp-alert-dialog-trigger>
    <button class="px-4 py-2 bg-red-600 text-white rounded">Eliminar</button>
  </hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop
    class="fixed inset-0 bg-black/50 backdrop-blur-sm"
  ></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content
    class="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white p-6 rounded-lg shadow-xl max-w-sm w-[90%]"
  >
    <hp-alert-dialog-title class="block text-lg font-semibold mb-2">
      Confirmar eliminación
    </hp-alert-dialog-title>
    <hp-alert-dialog-description class="block text-gray-600 mb-6">
      ¿Estás seguro? Esta acción no se puede deshacer.
    </hp-alert-dialog-description>
    <div class="flex justify-end gap-2">
      <hp-alert-dialog-cancel class="px-4 py-2 bg-gray-200 text-gray-800 rounded cursor-pointer">
        Cancelar
      </hp-alert-dialog-cancel>
      <hp-alert-dialog-action class="px-4 py-2 bg-red-600 text-white rounded cursor-pointer">
        Eliminar
      </hp-alert-dialog-action>
    </div>
  </hp-alert-dialog-content>
</hp-alert-dialog>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/alert-dialog
```

```bash [npm]
npm install @headless-primitives/alert-dialog
```

```bash [yarn]
yarn add @headless-primitives/alert-dialog
```

```bash [bun]
bun add @headless-primitives/alert-dialog
```

:::

## Features

- ♿️ `role="alertdialog"` aplicado automáticamente — el consumidor no debe declararlo a mano.
- 🔒 `Escape` **NO** cierra — exige decisión explícita del usuario.
- 🖱️ Click en backdrop **NO** cierra.
- 🎯 Foco inicial cae en `<hp-alert-dialog-cancel>` (W3C APG).
- 🎨 Sin estilos visuales (Headless) — posicionamiento via `base.css`.

## Anatomía

```html
<hp-alert-dialog>
  <hp-alert-dialog-trigger></hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content>
    <hp-alert-dialog-title></hp-alert-dialog-title>
    <hp-alert-dialog-description></hp-alert-dialog-description>
    <hp-alert-dialog-cancel></hp-alert-dialog-cancel>
    <hp-alert-dialog-action></hp-alert-dialog-action>
  </hp-alert-dialog-content>
</hp-alert-dialog>
```

## API Reference

### `hp-alert-dialog`

Contenedor raíz. Coordina apertura/cierre, focus trap, scroll lock y enrutamiento de eventos `hp-cancel` / `hp-action` hacia el cierre.

#### Eventos

| Evento      | Detalle | Descripción                                                                      |
| ----------- | ------- | -------------------------------------------------------------------------------- |
| `hp-open`   | —       | Se emite cuando el alert dialog se abre.                                         |
| `hp-close`  | —       | Se emite cuando el alert dialog se cierra (también al activar cancel o action).  |
| `hp-cancel` | —       | Se emite cuando el usuario activa `<hp-alert-dialog-cancel>` (antes del cierre). |
| `hp-action` | —       | Se emite cuando el usuario activa `<hp-alert-dialog-action>` (antes del cierre). |

#### Métodos

| Método    | Descripción                               |
| --------- | ----------------------------------------- |
| `open()`  | Abre el alert dialog programáticamente.   |
| `close()` | Cierra el alert dialog programáticamente. |

### `hp-alert-dialog-trigger`

Elemento que abre el alert dialog al hacer click.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `tabindex="0"` — Valor por defecto cuando no está deshabilitado y no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe. Al deshabilitar se retira; al habilitar vuelve el valor propio o, dentro de `hp-toolbar`, `-1`: la toolbar elige su tab stop.
- `aria-expanded` — `"true"` cuando el alert está abierto, `"false"` cuando cerrado.
- `aria-controls` — ID del content cuando abierto.
- `aria-disabled` — Sincronizado con el estado `disabled`.

### `hp-alert-dialog-content`

Contenedor del contenido modal con focus trap. El componente aplica el role correcto sin que el consumidor lo declare.

#### Atributos ARIA gestionados automáticamente

- `role="alertdialog"` — Aplicado siempre.
- `aria-modal="true"` — Aplicado siempre.
- `aria-hidden` — `"true"` cuando cerrado, ausente cuando abierto.
- `aria-labelledby` — Vinculado al ID del `<hp-alert-dialog-title>` si existe.
- `aria-describedby` — Vinculado al ID del `<hp-alert-dialog-description>` si existe.
- `data-state` — `"open"` | `"closed"`.
- `data-hp-overlay-content` — Presente siempre (usado por `base.css` para posicionamiento fijo).
- `data-hp-focus-trap` — Presente mientras está abierto. De uso interno del focus trap: no dependas de él en estilos ni en scripts.
- `tabindex="-1"` — Presente mientras está abierto, si el contenido no tiene un `tabindex` propio. Un click en texto o en una zona vacía deja el foco en el contenido, y el teclado sigue funcionando dentro de él. `Tab` no se detiene en el contenido.
- `id` — Generado automáticamente si no se proporciona. Un `id` tuyo con la forma de los que genera la librería, que es `hp-` seguido de un UUID, como el que devuelve `uid()`, se reemplaza.

### `hp-alert-dialog-backdrop`

Overlay visual. **Un click no cierra el alert dialog**: a diferencia de `hp-dialog`, requiere una acción explícita. Con un `hp-dialog` o un `hp-drawer` abierto dentro, el click cierra solo ese.

#### Atributos ARIA gestionados automáticamente

- `data-hp-backdrop` — Presente siempre.
- `data-state` — `"open"` | `"closed"`.

### `hp-alert-dialog-title`

Título semántico. Auto-asigna un `id` si no se proporciona y el `content` lo enlaza vía `aria-labelledby`.

### `hp-alert-dialog-description`

Texto descriptivo. Auto-asigna un `id` si no se proporciona y el `content` lo enlaza vía `aria-describedby`.

### `hp-alert-dialog-cancel`

Botón cancelar. Recibe el foco inicial al abrir (W3C APG: la opción más segura debe ser la predeterminada). Al activarse emite `hp-cancel` y dispara el cierre.

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `tabindex="0"` — Siempre focusable.

### `hp-alert-dialog-action`

Botón confirmar (acción destructiva). Al activarse emite `hp-action` y dispara el cierre. Escucha el evento `hp-action` en el root para ejecutar tu lógica antes/después del cierre.

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `tabindex="0"` — Siempre focusable.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Alert Dialog](https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/).

### Navegación por teclado

| Tecla             | Acción                                                                 |
| ----------------- | ---------------------------------------------------------------------- |
| `Escape`          | **NO** cierra el alert dialog (requiere acción explícita).             |
| `Tab`             | Navega entre elementos focusables dentro del dialog (focus trap).      |
| `Shift + Tab`     | Navega en reversa dentro del focus trap.                               |
| `Enter` / `Space` | Activa el trigger, cancel, action o cualquier botón focusable interno. |

`Escape` no hace nada más en la página mientras el alert dialog es la capa de encima, esté donde esté el foco. Hay tres excepciones: el `Escape` que cancela un texto en composición, por ejemplo en japonés; el que recibe un modal de tu página abierto encima, si pones `inert` en el resto o si tiene el foco y `aria-modal="true"`; y el que llega mientras algo abierto dentro del alert dialog está inerte.

### Foco inicial

Al abrir, el foco aterriza en `<hp-alert-dialog-cancel>` siguiendo la recomendación W3C: prevenir confirmaciones accidentales colocando el cursor en la opción reversible/segura por defecto. Si dentro no hay ningún elemento que pueda recibirlo, el foco queda en el propio content.

### Partes que llegan después

El trigger, el backdrop, el content, el título y la descripción pueden añadirse, quitarse o reemplazarse en cualquier momento, también con el alert dialog abierto, como hacen React y Vue con una parte condicional. Un content que llega con el alert dialog abierto se muestra abierto y recibe el foco, salvo en dos casos: si otro modal está abierto encima, el foco se queda en ese, y si la página ya enfocó un elemento dentro del content, como hace `autoFocus` en React, se queda en él. Al cerrar, el foco vuelve al elemento que lo tenía al abrir. Si ya no está en la página, lo recibe el trigger.

## Ejemplos

### Reaccionar a la confirmación antes del cierre

```html
<hp-alert-dialog id="delete-dialog">
  <hp-alert-dialog-trigger><button>Delete account</button></hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content>
    <hp-alert-dialog-title>Delete account?</hp-alert-dialog-title>
    <hp-alert-dialog-description>
      This action permanently removes all your data.
    </hp-alert-dialog-description>
    <hp-alert-dialog-cancel>Cancel</hp-alert-dialog-cancel>
    <hp-alert-dialog-action>Delete</hp-alert-dialog-action>
  </hp-alert-dialog-content>
</hp-alert-dialog>

<script>
  const root = document.getElementById("delete-dialog");
  root.addEventListener("hp-action", async () => {
    await fetch("/api/account", { method: "DELETE" });
    // hp-close ya se disparó después de hp-action; aquí lanza navegación, toast, etc.
    location.href = "/goodbye";
  });
  root.addEventListener("hp-cancel", () => {
    console.log("User cancelled");
  });
</script>
```

### Control programático

```javascript
const dialog = document.querySelector("hp-alert-dialog");

dialog.open();
dialog.close();

dialog.addEventListener("hp-open", () => console.log("opened"));
dialog.addEventListener("hp-close", () => console.log("closed"));
```
