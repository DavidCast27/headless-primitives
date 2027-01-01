# Tooltip <span class="hp-badge">Nuevo</span>

El componente `hp-tooltip` implementa el patrón [WAI-ARIA Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/), mostrando información flotante accesible al pasar el puntero sobre el trigger o al llevar el foco del teclado al trigger o al control que este envuelve.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-tooltip` usando únicamente `@headless-primitives/utils/base.css`. El hover, el foco, `aria-describedby` y la visibilidad funcionan sin más estilos. El trigger envuelve un botón, así que el botón es la parada de `Tab` y el elemento que recibe `aria-describedby`.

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
}

/* Cubre el espacio hasta el trigger: un puntero lento llega al texto sin salir del tooltip */
.tooltip-content::before {
  content: "";
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  height: 8px;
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
    class="absolute bottom-[calc(100%+8px)] left-1/2 -translate-x-1/2 bg-gray-800 text-white px-3 py-1.5 rounded text-sm whitespace-nowrap z-50 before:absolute before:inset-x-0 before:top-full before:h-2 before:content-['']"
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
- 🔍 Activación por hover (con delay) y por el foco del teclado (inmediata).
- 🖱️ El puntero puede pasar del trigger al texto del tooltip sin que se oculte.
- ⌨️ Una sola parada de `Tab`: el trigger no es una parada si envuelve un control al que llega el teclado, como un botón o un enlace.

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

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                                            |
| -------------------- | -------- | ----------- | ---------------------------------------------------------------------- |
| `show-delay`         | `number` | `300`       | Delay en ms antes de mostrar el tooltip al hacer hover.                |
| `hide-delay`         | `number` | `150`       | Delay en ms antes de ocultar el tooltip al salir el puntero o el foco. |

#### Eventos

| Evento     | Detalle | Descripción                            |
| ---------- | ------- | -------------------------------------- |
| `hp-open`  | —       | Se emite cuando el tooltip se muestra. |
| `hp-close` | —       | Se emite cuando el tooltip se oculta.  |

Si el `hp-tooltip` se elimina del documento, o se mueve a otro lugar, mientras está visible, se oculta sin emitir `hp-close`. Al volver al documento está cerrado, y el siguiente hover, foco o `show()` lo muestra.

#### Métodos

| Método   | Descripción                           |
| -------- | ------------------------------------- |
| `show()` | Muestra el tooltip programáticamente. |
| `hide()` | Oculta el tooltip programáticamente.  |

### `hp-tooltip-trigger`

Elemento que activa el tooltip al hacer hover o recibir el foco del teclado. Puede contener solo texto o envolver un control, como un botón o un enlace.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. |

#### Atributos ARIA gestionados automáticamente

- `tabindex="0"` — Solo mientras el trigger no envuelve ningún control al que llegue el teclado y no está deshabilitado. Si envuelve un botón, un enlace u otro control, el trigger no recibe `tabindex` y `Tab` se detiene una sola vez, en el control. Un `tabindex` que escribas o quites tú se respeta. Consulta [Un control dentro del trigger](#un-control-dentro-del-trigger).
- `aria-describedby` — Referencia al ID del content mientras el tooltip es visible. Se escribe en cada control que el trigger envuelve. Se escribe en el propio trigger si no envuelve ninguno o si el trigger también es una parada de `Tab`. No sigue al foco: los elementos de un menú o de un popover abiertos desde el control no la reciben. El ID se añade al valor que ya tuviera el atributo y solo se retira ese ID al ocultar.
- `aria-disabled="true"` — Presente mientras el trigger está deshabilitado. Un trigger deshabilitado no muestra el tooltip al hacer hover ni al recibir focus.

### `hp-tooltip-content`

Contenido flotante del tooltip.

#### Atributos ARIA gestionados automáticamente

- `role="tooltip"` — Siempre presente.
- `aria-hidden` — `"true"` cuando oculto, `"false"` cuando visible.
- `data-state` — `"open"` | `"closed"`.
- `data-hp-tooltip-content` — Presente siempre (usado por `base.css`).
- `data-hp-unopened` — Presente hasta que el tooltip se muestra por primera vez (usado por `base.css`).
- `data-hp-covers-trigger` — Presente mientras el puntero está en un punto donde el content tapa el trigger. `base.css` deja entonces que el puntero lo atraviese, para que el clic llegue al trigger.
- `id` — Generado automáticamente si no proporcionado.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Tooltip](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/).

### Navegación por teclado

| Tecla         | Acción                                                                             |
| ------------- | ---------------------------------------------------------------------------------- |
| `Tab` (focus) | Muestra el tooltip inmediatamente al enfocar el trigger o el control que envuelve. |
| `Tab` (blur)  | Oculta el tooltip cuando el foco sale del trigger (con `hide-delay`).              |
| `Escape`      | Oculta el tooltip de inmediato. El foco no se mueve.                               |

`Escape` oculta el tooltip tanto si se mostró por hover como por focus, esté donde esté el foco. Si el tooltip es lo último que se abrió, la tecla se consume: dentro de un `hp-dialog`, un `hp-drawer` o un `hp-popover`, la primera pulsación oculta solo el tooltip y la siguiente cierra el contenedor.

Si después del tooltip se abrió otra cosa, una sola pulsación cierra las dos. Ocurre cuando el tooltip envuelve el trigger de un `hp-dropdown-menu`, un `hp-popover` o un `hp-select` y sigue visible con el menú abierto, porque el puntero no se ha movido después del clic.

La tecla que cancela un texto en composición, como en japonés o chino, no oculta el tooltip. Si tu página abre un modal propio y pone `inert` en el resto, `Escape` oculta el tooltip y la tecla llega también a ese modal, sin cancelar.

### Foco del teclado

Solo el foco visible (`:focus-visible`) muestra el tooltip. En un botón, el foco que deja un clic no lo muestra: aparece por hover, después de `show-delay`. Tampoco lo muestra el foco que un diálogo devuelve al trigger cuando se cierra con el ratón.

- En Safari, con un `<dialog>` nativo el tooltip sí aparece en ese caso: el navegador da foco visible al trigger aunque el diálogo se cierre con el ratón.
- En un campo de texto y en un `<select>` nativo, los navegadores dan foco visible también a un clic, así que el tooltip aparece al momento.
- En un control dentro del shadow root de otro elemento, cuenta el foco de ese control. Si el shadow root es cerrado (`mode: "closed"`), el navegador no dice cómo llegó el foco y el tooltip lo trata como foco del teclado.
- Cambiar de ventana y volver no muestra ni oculta un tooltip que depende del foco.

### Puntero sobre el texto

El puntero puede pasar del trigger al texto, por ejemplo para leerlo con una lupa de pantalla o seleccionarlo, y el tooltip sigue visible hasta que sale de los dos (criterio 1.4.13 de WCAG). Tiene `hide-delay` para cruzar el espacio que haya entre ellos. Si lo separas del trigger, cubre ese espacio con un `::before` del content, como en el ejemplo de arriba.

No pongas `pointer-events: none` en el content.

Mientras el puntero está en el texto, los clics son para el texto y no para lo que hay debajo:

- En una lista vertical de botones, el tooltip de un botón puede quedar bajo el puntero cuando sube al botón anterior y recibir su clic. Colócalo a un lado.
- Donde el content cubre su propio trigger, el clic llega al trigger. Necesita `base.css`.
- Dentro de un `<label>`, un clic en el texto no activa el control.

### Un control dentro del trigger

Cuando el trigger envuelve un control, el control es la única parada de `Tab` y es el elemento que recibe `aria-describedby`, de modo que el texto del tooltip es la descripción accesible del control. Con dos controles en el mismo trigger, los dos reciben `aria-describedby`. Si un control se añade, se quita o deja de serlo mientras el tooltip está visible, la referencia se actualiza al momento. Al eliminar el `hp-tooltip` del documento, la referencia se retira de todos los elementos que la recibieron.

Cuenta como control un elemento dentro del trigger al que llega el teclado:

- Un botón, un enlace con `href`, un campo de formulario u otro elemento enfocable de HTML, o cualquier elemento con `tabindex` igual o mayor que `0`.
- Un elemento con `tabindex="-1"` solo si es un elemento de un widget compuesto, como `hp-toolbar`, `hp-tabs` o un `role="radiogroup"`: un control nativo, o un elemento con el rol de un control (`button`, `tab`, `radio`, `menuitem` y similares). Las flechas del widget llegan a él.

No cuenta, y el trigger es entonces la parada de `Tab` para que el tooltip siga siendo accesible desde el teclado:

- Un control deshabilitado, también por un `<fieldset disabled>`.
- Un control con `hidden` o `inert`, o dentro de un elemento que los tiene.
- Un control que los estilos no muestran (`display: none`, `visibility: hidden`).
- Un elemento con `tabindex="-1"` fuera de un widget compuesto, o dentro de uno sin ser un elemento suyo, como un `<span tabindex="-1">`.
- Lo que hay dentro de un menú, un listbox, un diálogo o un popover anidados en el trigger. Esos elementos tampoco reciben `aria-describedby`.

El trigger vuelve a comprobar qué envuelve en estos momentos:

| Cambio                                                                   | Cuándo se detecta                                                                         |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Se añade o se elimina un elemento dentro del trigger                     | Al momento.                                                                               |
| Cambia `disabled`, `hidden`, `inert`, `tabindex`, `href` o `role` dentro | Al momento.                                                                               |
| Cambian los estilos, o un `<fieldset disabled>` que envuelve al tooltip  | Antes de cada pulsación de `Tab`, al entrar el puntero o el foco y al mostrar el tooltip. |

Los cambios de estilos no avisan. Si un cambio así oculta el control y el foco llega a la página desde fuera del documento, por ejemplo desde la barra del navegador, ese primer recorrido con `Tab` puede saltarse el tooltip. Para evitarlo, oculta el control con el atributo `hidden`.

Si el control pasa a estar disponible mientras el trigger tiene el foco, el trigger conserva su `tabindex` hasta que el foco sale de él. Así el foco no se pierde.

Un `tabindex` que escribas en el trigger se respeta, y también que lo quites: a partir de ese momento el trigger no vuelve a escribirlo. Si lo dejas como parada de `Tab` alrededor de un control, el trigger y el control reciben `aria-describedby`.

Un control dentro de un shadow root no se detecta: el trigger conserva su `tabindex="0"` y recibe `aria-describedby`. Para tener una sola parada, escribe `tabindex="-1"` en el trigger.

Como el foco ya no se detiene en el trigger, `hp-tooltip-trigger:focus-visible` no coincide cuando envuelve un control. Dibuja el anillo de foco en el control, o usa `hp-tooltip-trigger:focus-within`.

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
