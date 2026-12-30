# Tooltip <span class="hp-badge">Nuevo</span>

El componente `hp-tooltip` implementa el patrón [WAI-ARIA Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/), mostrando información flotante accesible al hacer hover o focus en un elemento trigger.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-tooltip` usando únicamente `@headless-primitives/utils/base.css`. El hover/focus, `aria-describedby` y visibilidad funcionan completamente.

<div class="hp-demo-card demo-tip-card">
  <hp-tooltip>
    <hp-tooltip-trigger><button>Hover aquí</button></hp-tooltip-trigger>
    <hp-tooltip-content>Texto del tooltip sin estilos</hp-tooltip-content>
  </hp-tooltip>
</div>

### Con estilos personalizados

<div class="hp-demo-card demo-tip-card">
  <hp-tooltip>
    <hp-tooltip-trigger>
      <button class="btn btn-primary">Hover me</button>
    </hp-tooltip-trigger>
    <hp-tooltip-content class="tooltip-content">
      Este es un tooltip de ejemplo
    </hp-tooltip-content>
  </hp-tooltip>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-tooltip>
  <hp-tooltip-trigger>
    <button class="tooltip-trigger">Hover me</button>
  </hp-tooltip-trigger>
  <hp-tooltip-content class="tooltip-content"> Información adicional </hp-tooltip-content>
</hp-tooltip>
```

```css [style.css]
hp-tooltip {
  display: inline-block;
  position: relative;
}
hp-tooltip-trigger {
  display: inline-block;
}

.tooltip-trigger {
  padding: 8px 16px;
  background: #3b82f6;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.tooltip-content {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: #1f2937;
  color: white;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 0.875rem;
  white-space: nowrap;
  z-index: 1000;
  pointer-events: none;
}

.tooltip-content::after {
  content: "";
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-top-color: #1f2937;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-tooltip class="inline-block relative">
  <hp-tooltip-trigger class="inline-block">
    <button class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">Hover me</button>
  </hp-tooltip-trigger>
  <hp-tooltip-content
    class="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 bg-gray-800 text-white px-3 py-1.5 rounded text-sm whitespace-nowrap z-50 pointer-events-none"
  >
    Información adicional
  </hp-tooltip-content>
</hp-tooltip>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/tooltip
```

```bash [npm]
npm install @headless-primitives/tooltip
```

```bash [yarn]
yarn add @headless-primitives/tooltip
```

```bash [bun]
bun add @headless-primitives/tooltip
```

:::

## Features

- ♿️ `role="tooltip"` y `aria-describedby` gestionados automáticamente.
- 🎨 Sin estilos visuales (Headless) — posicionamiento libre.
- ⏱️ Delays configurables para show/hide (`show-delay`, `hide-delay`).
- 🔍 Activación por hover (con delay) y focus (inmediato).
- ⌨️ Una sola parada de `Tab`: el trigger no se hace enfocable si envuelve un botón o un enlace.

## Anatomía

```html
<hp-tooltip>
  <hp-tooltip-trigger></hp-tooltip-trigger>
  <hp-tooltip-content></hp-tooltip-content>
</hp-tooltip>
```

## API Reference

### `hp-tooltip`

Contenedor principal que coordina trigger y content con delays de hover.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                                 |
| -------------------- | -------- | ----------- | ----------------------------------------------------------- |
| `show-delay`         | `number` | `300`       | Delay en ms antes de mostrar el tooltip al hacer hover.     |
| `hide-delay`         | `number` | `150`       | Delay en ms antes de ocultar el tooltip al salir del hover. |

#### Eventos

| Evento     | Detalle | Descripción                            |
| ---------- | ------- | -------------------------------------- |
| `hp-open`  | —       | Se emite cuando el tooltip se muestra. |
| `hp-close` | —       | Se emite cuando el tooltip se oculta.  |

#### Métodos

| Método   | Descripción                           |
| -------- | ------------------------------------- |
| `show()` | Muestra el tooltip programáticamente. |
| `hide()` | Oculta el tooltip programáticamente.  |

### `hp-tooltip-trigger`

Elemento que activa el tooltip al hacer hover o recibir focus. Puede contener solo texto o envolver un control, como un botón o un enlace.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. |

#### Atributos ARIA gestionados automáticamente

- `tabindex="0"` — Solo si no contiene ningún elemento enfocable y no está deshabilitado. Si envuelve un botón, un enlace u otro control, el trigger no recibe `tabindex` y `Tab` se detiene una sola vez, en el control. Se actualiza cuando el control se añade, se elimina o cambia su `disabled`. Un `tabindex` escrito por ti se respeta.
- `aria-describedby` — Referencia al ID del content mientras el tooltip es visible. Se escribe en el elemento que tiene el foco dentro del trigger; si ninguno lo tiene, en el primer control que envuelve, y si no envuelve ninguno, en el propio trigger. El ID se añade al valor que ya tuviera el atributo y solo se retira ese ID al ocultar.
- `aria-disabled="true"` — Presente mientras el trigger está deshabilitado. Un trigger deshabilitado no muestra el tooltip al hacer hover ni al recibir focus.

### `hp-tooltip-content`

Contenido flotante del tooltip.

#### Atributos ARIA gestionados automáticamente

- `role="tooltip"` — Siempre presente.
- `aria-hidden` — `"true"` cuando oculto, `"false"` cuando visible.
- `data-state` — `"open"` | `"closed"`.
- `data-hp-tooltip-content` — Presente siempre (usado por `base.css`).
- `data-hp-unopened` — Presente hasta que el tooltip se muestra por primera vez (usado por `base.css`).
- `id` — Generado automáticamente si no proporcionado.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/).

### Navegación por teclado

| Tecla         | Acción                                                                             |
| ------------- | ---------------------------------------------------------------------------------- |
| `Tab` (focus) | Muestra el tooltip inmediatamente al enfocar el trigger o el control que envuelve. |
| `Tab` (blur)  | Oculta el tooltip cuando el foco sale del trigger (con `hide-delay`).              |
| `Escape`      | Oculta el tooltip de inmediato. El foco no se mueve.                               |

`Escape` oculta el tooltip tanto si se mostró por hover como por focus, esté donde esté el foco. Mientras el tooltip está visible, la tecla se consume: dentro de un `hp-dialog`, un `hp-drawer` o un `hp-popover`, la primera pulsación oculta solo el tooltip y la siguiente cierra el contenedor.

Ocurre lo mismo cuando el tooltip envuelve el trigger de un `hp-dropdown-menu`, un `hp-popover` o un `hp-select`. Si el tooltip sigue visible con el menú abierto, porque el puntero no se ha movido después del clic, la primera pulsación oculta el tooltip y el menú sigue abierto; la segunda cierra el menú.

### Un control dentro del trigger

Cuando el trigger envuelve un control, el control es la única parada de `Tab` y es el elemento que recibe `aria-describedby`, de modo que el texto del tooltip es la descripción accesible del control que tiene el foco. Si el control está deshabilitado y no puede recibir el foco, el trigger vuelve a ser la parada de `Tab` para que el tooltip siga siendo accesible desde el teclado.

Un control dentro de un shadow root no se detecta: el trigger conserva su `tabindex="0"`. Para tener una sola parada, escribe `tabindex="-1"` en el trigger.

## Ejemplos

### Delays Personalizados

```html
<hp-tooltip show-delay="500" hide-delay="200">
  <hp-tooltip-trigger><button>Hover lento</button></hp-tooltip-trigger>
  <hp-tooltip-content>Aparece después de 500ms</hp-tooltip-content>
</hp-tooltip>
```

### Control Programático

```javascript
const tooltip = document.querySelector("hp-tooltip");

tooltip.show(); // Muestra inmediatamente
tooltip.hide(); // Oculta inmediatamente
```
