# base.css — Capa estructural

`@headless-primitives/utils/base.css` es la **base estructural** de todos los componentes de esta librería. Se ocupa del layout, la visibilidad, el posicionamiento y el mínimo funcional que hace que los componentes funcionen, sin ningún color, decisión de marca o theming.

---

## Qué pertenece a `base.css`

La capa estructural solo contiene reglas que controlan la forma y el comportamiento, nunca la apariencia visual. La siguiente tabla resume las categorías que sí tienen cabida aquí:

| Categoría                   | Ejemplos                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------- |
| Estado de visibilidad       | `display: none` para paneles cerrados, `visibility: hidden` para overlays cerrados |
| Posicionamiento             | `position: fixed` para backdrops y contenido de overlay, `z-index` en capas        |
| Primitivas de layout        | `display: inline-flex`, `align-items: center`, `flex-direction: column`            |
| Geometría estructural       | `width: 100%`, `min-width: 0`, `overflow: hidden`, `box-sizing`                    |
| Cursor y puntero            | `cursor: pointer`, `pointer-events: none` para estados deshabilitados/cerrados     |
| Transiciones funcionales    | Transiciones de opacidad/visibilidad para mostrar/ocultar overlays                 |
| Animaciones                 | `@keyframes` para movimiento de entrada/salida (solo `transform` + `opacity`)      |
| Utilidades de accesibilidad | `.hp-visually-hidden`, base del anillo de foco                                     |
| Tokens de z-index           | `--hp-z-index-backdrop`, `--hp-z-index-overlay-content`, etc.                      |

### Qué NO pertenece a `base.css`

Los siguientes elementos son responsabilidad exclusiva de la capa `@styles`:

- Colores (fondos, bordes, texto)
- Escala tipográfica (font-size, font-weight como valores de tema)
- Sombras más allá del mínimo estructural
- Border-radius (decorativo)
- Tokens de marca o acento

---

## Propiedades CSS personalizadas definidas en `base.css`

Estas propiedades están disponibles sin necesidad de cargar `@styles`. Pueden ser sobreescritas en tu propio `:root` o en cualquier selector:

| Propiedad                      | Valor por defecto               | Propósito                                                         |
| ------------------------------ | ------------------------------- | ----------------------------------------------------------------- |
| `--hp-focus-outline-color`     | `#2563eb`                       | Color del anillo de foco por teclado                              |
| `--hp-focus-outline-width`     | `2px`                           | Grosor del anillo de foco por teclado                             |
| `--hp-z-index-backdrop`        | `1000`                          | Z-index para backdrops de diálogos/overlays                       |
| `--hp-z-index-overlay-content` | `1100`                          | Z-index para contenido de diálogos/alertas y contenedor de toasts |
| `--hp-z-index-popover`         | `1200`                          | Z-index para contenido de popovers                                |
| `--hp-z-index-tooltip`         | `1300`                          | Z-index para contenido de tooltips                                |
| `--hp-duration-fast`           | `100ms`                         | Duración de animación rápida (tooltip)                            |
| `--hp-duration`                | `150ms`                         | Duración de animación predeterminada                              |
| `--hp-duration-slow`           | `200ms`                         | Duración de animación lenta (diálogo)                             |
| `--hp-ease`                    | `ease`                          | Función de easing predeterminada                                  |
| `--hp-ease-out`                | `cubic-bezier(0.16, 1, 0.3, 1)` | Easing con efecto muelle para overlays que entran                 |

---

## Reglas de comportamiento por capa

`base.css` usa dos tipos de selectores:

1. **Selectores de atributos de datos** — apuntan al estado funcional gestionado por el JavaScript del componente, por ejemplo `[data-hp-panel][data-state="closed"]`, `[data-hp-overlay-content]`, `[data-hp-backdrop]`.
2. **Selectores de elementos personalizados** — apuntan directamente al nombre del elemento para el layout estructural, por ejemplo `hp-toast-container`, `hp-tooltip`.

La capa de estilos (`@styles`) usa los mismos selectores con reglas decorativas de mayor especificidad que sobreescriben `base.css` cuando es necesario.

---

## Contratos estructurales por componente

### Paneles — `hp-tabs`, `hp-accordion`, `hp-collapsible`

**Mecanismo:** atributo de datos `[data-hp-panel]` + atributo `data-state`.

```css
/* base.css oculta los paneles cuando están cerrados/no seleccionados */
[data-hp-panel][data-state="closed"],
[data-hp-panel][data-state="unselected"] {
  display: none;
}
```

Esto significa que no necesitas gestionar la visibilidad de los paneles de pestañas ni del contenido del acordeón. El componente establece `data-state` de forma automática. Puedes usar `@starting-style` para animar la entrada sin JavaScript.

```html
<!-- Estos paneles son mostrados/ocultados por base.css mediante data-state -->
<hp-tab-panel data-hp-panel data-state="selected">...</hp-tab-panel>
<hp-tab-panel data-hp-panel data-state="unselected">...</hp-tab-panel>
<hp-accordion-content data-hp-panel data-state="open">...</hp-accordion-content>
<hp-accordion-content data-hp-panel data-state="closed">...</hp-accordion-content>
```

---

### Overlays — `hp-dialog`, `hp-popover`

**Mecanismo:** atributos de datos `[data-hp-overlay-content]` + `[data-hp-backdrop]` + `data-state`.

```css
/* base.css controla la visibilidad del overlay mediante transición de opacidad+visibilidad */
[data-hp-overlay-content][data-state="closed"],
[data-hp-backdrop][data-state="closed"] {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}

[data-hp-overlay-content][data-state="open"],
[data-hp-backdrop][data-state="open"] {
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
}
```

**Posicionamiento (siempre en `base.css`):**

```css
/* Los backdrops cubren el viewport */
[data-hp-backdrop] {
  position: fixed;
  inset: 0;
  z-index: var(--hp-z-index-backdrop);
}

/* Los diálogos modales (aria-modal="true") se centran */
[data-hp-overlay-content][role="dialog"][aria-modal="true"],
[data-hp-overlay-content][role="alertdialog"] {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

/* El JS del componente calcula top y left; el ancho no depende de la posición */
hp-popover-content,
hp-hover-card-content {
  box-sizing: border-box;
  width: max-content;
  max-width: calc(100vw - 16px);
}

/* El tooltip se posiciona respecto a su contenedor */
[data-hp-tooltip-content] {
  position: absolute;
  z-index: var(--hp-z-index-popover);
}
```

> No añadas `position`, `top`, `left` ni `transform` a `hp-dialog-content` en tu propio CSS: ya están gestionados por `base.css` a través del selector `[data-hp-overlay-content]`.

**Antes de que el componente se configure:**

Hasta que el componente lo configura, el contenido no tiene `data-state` y las reglas anteriores no lo ocultan: su definición todavía no se ha cargado, o el componente raíz todavía no lo ha encontrado. `base.css` no lo muestra mientras tanto:

```css
/* base.css no renderiza el contenido ni el backdrop mientras no tienen estado */
hp-dialog-content:not([data-state]),
hp-dialog-backdrop:not([data-state]) {
  display: none;
}
```

La regla cubre el contenido y el backdrop de `hp-dialog`, `hp-alert-dialog` y `hp-drawer`, y el contenido de `hp-popover` y `hp-tooltip`. Sin ella, el contenido se vería como parte de la página y, al recibir su primer estado, pasaría de visible a cerrado con la transición de cierre: seguiría visible y podría recibir el foco durante `--hp-duration`. `hp-hover-card-content` tiene una regla equivalente con `:not(:defined)`.

> Si das un `display` propio a uno de estos elementos, limítalo al estado abierto (`[data-state="open"]`) o usa un selector con menos especificidad que `hp-dialog-content:not([data-state])`, como una clase sola. Un `display` que gane a esa regla vuelve a mostrar el contenido antes de que se configure y a ejecutar la transición de cierre cuando recibe su estado.

---

### Tooltip — `hp-tooltip`, `hp-tooltip-content`

**Mecanismo:** `[data-hp-tooltip-content]` + atributo `data-state`.

```css
/* base.css usa una temporización más rápida para tooltips */
[data-hp-tooltip-content] {
  transition:
    opacity var(--hp-duration-fast, 100ms) ease,
    visibility 0s linear var(--hp-duration-fast, 100ms);
}

[data-hp-tooltip-content][data-state="closed"] {
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
}
```

Un tooltip abierto recibe el puntero, para que se pueda leer y seleccionar su texto. Donde tapa el trigger, el componente añade `data-hp-covers-trigger` y el puntero lo atraviesa:

```css
[data-hp-tooltip-content][data-state="open"][data-hp-covers-trigger] {
  pointer-events: none;
}
```

Cuando termina la animación de salida, el tooltip cerrado deja de ocupar área de scroll. Consulta [Paneles flotantes cerrados](#paneles-flotantes-cerrados).

---

### Paneles flotantes cerrados

**Componentes:** `hp-select-content`, `hp-combobox-content`, `hp-dropdown-menu-content`, `hp-context-menu-content` y `hp-popover-content`.

Un panel flotante cerrado tiene `display: none`: no ocupa espacio, así que no añade scroll a la página ni a un contenedor con scroll. `display` cambia cuando termina la transición de cierre, por lo que el fundido y la animación de salida se ven completos.

```css
/* base.css retira el panel cerrado del layout cuando termina de desvanecerse */
hp-select-content:not([data-state="open"]) {
  display: none;
  transition:
    opacity var(--hp-duration, 150ms) var(--hp-ease, ease),
    visibility var(--hp-duration, 150ms) var(--hp-ease, ease),
    display var(--hp-duration, 150ms) allow-discrete;
}
```

Si personalizas uno de estos paneles:

- Limita `display` al estado abierto (`[data-state="open"]`). Un `display` con más especificidad que la regla de `base.css` hace que el panel cerrado vuelva a ocupar espacio.
- Si defines una `transition` que gane a la de `base.css` en el estado cerrado, incluye `display` con `allow-discrete`. Sin él, el panel desaparece al instante y la animación de salida no se ve.
- La animación de salida dura como máximo `--hp-duration`. Cambia el token si la tuya es más larga.

> En navegadores que no admiten `transition-behavior: allow-discrete`, o que lo admiten pero no aplican la transición a `display`, el panel se cierra sin animación.

**Tooltip y hover card:** `hp-tooltip-content` y `hp-hover-card-content` tampoco añaden scroll cuando están cerrados, pero no usan `display: none`. Conservan su sitio en el layout y, cuando termina la salida, la animación `hp-collapse` los lleva a `scale: 0`: una caja sin área no amplía la zona de scroll.

```css
hp-hover-card-content[data-state="closed"][data-side] {
  animation:
    hp-hover-card-out var(--hp-duration-fast, 100ms) var(--hp-ease, ease) both,
    hp-collapse 1ms var(--hp-duration, 150ms) forwards;
}
```

- Si defines una `animation` que gane a esta en el estado cerrado, también `none`, añade `hp-collapse 1ms <duración> forwards` al final de la lista, con la duración de tu salida. Sin ella, el panel cerrado vuelve a añadir scroll.
- Con `prefers-reduced-motion: reduce` no hay animaciones y `base.css` pone `scale: 0` directamente. Un `scale` tuyo que gane en el estado cerrado, por ejemplo en línea, vuelve a añadir scroll en ese caso.
- Si das un `scale` propio al panel abierto, se aplica al instante: una `transition` no lo anima desde el estado cerrado. Para animarlo, usa `@keyframes` o `transform`.

---

### Área de scroll — `hp-scroll-area`

```css
/* base.css ajusta el viewport al alto de la raíz, si la raíz solo contiene sus propias partes */
hp-scroll-area:where(
  :not(
    :has(
      > :not(
        hp-scroll-area-viewport,
        hp-scroll-area-scrollbar,
        hp-scroll-area-corner,
        style,
        script,
        template
      )
    )
  )
) {
  display: grid;
  grid-template: 1fr / minmax(0, 1fr);
}

hp-scroll-area-viewport {
  overflow: auto;
}
```

Basta con dar `height` o `max-height` a `hp-scroll-area`. Si añades otros elementos a la raíz, como un encabezado, conserva `display: block` y el alto del viewport lo defines tú. El scrollbar nativo sigue visible: el thumb personalizado no tiene color en `base.css`. `@styles` lo oculta, coloca los scrollbars personalizados y les da su aspecto. Consulta [`hp-scroll-area-viewport`](../components/scroll-area.md#hp-scroll-area-viewport).

---

### Contenedor de toast — `hp-toast-container`

**Mecanismo:** el atributo `data-position` controla el posicionamiento en la esquina.

```css
/* base.css provee todas las posiciones de esquina */
hp-toast-container {
  position: fixed;
  display: flex;
  flex-direction: column;
  pointer-events: none;
  z-index: var(--hp-z-index-overlay-content, 1100);
}

hp-toast-container[data-position="top-right"] {
  top: 0;
  right: 0;
}
hp-toast-container[data-position="top-left"] {
  top: 0;
  left: 0;
}
hp-toast-container[data-position="top-center"] {
  top: 0;
  left: 50%;
  transform: translateX(-50%);
}
/* … variantes de bottom de igual forma */
```

---

### Controles interactivos — `hp-button`, `hp-switch`, `hp-checkbox`, `hp-radio`, `hp-toggle`

La sección de "apariencia mínima" en `base.css` provee una base visual funcional que funciona **sin `@styles`** cargado. Usa únicamente `currentColor`, `Canvas` y `CanvasText` — palabras clave de color del sistema del navegador que se adaptan automáticamente al modo oscuro/claro — junto con `color-mix()` para estados translúcidos.

```css
/* Todos los triggers interactivos comparten una base estructural */
hp-button,
hp-toggle,
hp-accordion-trigger,
hp-collapsible-trigger,
hp-tab,
hp-dialog-trigger,
hp-dialog-close,
hp-popover-trigger,
hp-tooltip-trigger,
hp-toast-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.375rem 0.75rem;
  border: 1px solid currentColor;
  border-radius: 4px;
  cursor: pointer;
  font-family: inherit;
  font-size: 0.875rem;
  user-select: none;
  box-sizing: border-box;
}
```

Cuando `@styles` está cargado, sus selectores de mayor especificidad sobreescriben estos valores de reserva con valores correctos basados en tokens.

---

### Anillos de foco

```css
/* base.css provee el anillo de foco universal */
[data-hp-component]:focus-visible {
  outline: var(--hp-focus-outline-width) solid var(--hp-focus-outline-color);
  outline-offset: 2px;
}
```

Para cambiar el color sin modificar nada más:

```css
:root {
  --hp-focus-outline-color: #7c3aed; /* violeta */
}
```

---

### Estados deshabilitados

```css
/* base.css desactiva la interacción por puntero en controles deshabilitados */
[data-hp-component="switch"][disabled],
[data-hp-component="checkbox"][disabled],
[data-hp-component="radio"][disabled] {
  pointer-events: none;
}
```

La reducción visual de opacidad para los estados deshabilitados proviene de `@styles` (mediante `--hp-opacity-disabled`).

---

### El atributo `hidden`

`base.css` da un `display` explícito a la mayoría de los componentes, y esa declaración tendría prioridad sobre el `[hidden] { display: none }` del navegador. Una regla compartida lo corrige para todos los elementos `hp-*`:

```css
:where(hp-accordion, hp-button, hp-slider /* … todos los elementos */)[hidden]:not(
    [hidden="until-found" i]
  ) {
  display: none !important;
}
```

- Funciona antes de que el componente se registre y sin JavaScript.
- Usa `!important` para ganar también a cualquier `display` sin `!important` de tu propio CSS: con cualquier selector, dentro de un `@layer` o en línea. Si tu declaración también usa `!important`, gana la tuya cuando su selector iguala o supera la especificidad `(0,2,0)` de esta regla (con la misma especificidad gana la que aparece después), cuando está dentro de un `@layer` o cuando es un estilo en línea.
- Solo se aplica mientras el atributo está presente: al quitarlo, el elemento recupera su `display`.
- `hidden="until-found"` queda en manos del navegador: la regla no lo toca. Donde está soportado, el navegador aplica `content-visibility: hidden`, que oculta el contenido y conserva la caja del elemento. No tiene efecto en los elementos con `display: inline`, como `hp-label` o `hp-select-value`. En un navegador sin soporte, el elemento sigue visible si `base.css` o tu CSS le dan un `display`.
- No afecta a los elementos que no son `hp-*`.

---

## Animaciones en `base.css`

Todas las definiciones de `@keyframes` viven en `base.css` porque son reglas de movimiento estructural, independientes del color o el tema. Los archivos de componentes de `@styles` activan estas animaciones mediante declaraciones `animation:`.

| `@keyframes`                             | Usado por                                                |
| ---------------------------------------- | -------------------------------------------------------- |
| `hp-backdrop-in` / `hp-backdrop-out`     | `hp-dialog-backdrop`                                     |
| `hp-dialog-in` / `hp-dialog-out`         | `hp-dialog-content`                                      |
| `hp-overlay-in` / `hp-overlay-out`       | `hp-popover-content` (lado: abajo)                       |
| `hp-overlay-in-up` / `hp-overlay-out-up` | `hp-popover-content` (lado: arriba)                      |
| `hp-hover-card-in` / `hp-hover-card-out` | `hp-hover-card-content` (ambos lados)                    |
| `hp-floating-in` / `hp-floating-out`     | Paneles de select, combobox y menús (con `@styles`)      |
| `hp-tooltip-in` / `hp-tooltip-out`       | `hp-tooltip-content`                                     |
| `hp-collapse`                            | `hp-tooltip-content` y `hp-hover-card-content` cerrados  |
| `hp-toast-in` / `hp-toast-out`           | `hp-toast`                                               |
| `hp-toast-in-center`                     | `hp-toast` (contenedor arriba/abajo centrado)            |
| `hp-panel-in`                            | Paneles de accordion, collapsible y tabs (con `@styles`) |
| `hp-progress-indeterminate`              | `hp-progress-indicator[data-indeterminate]`              |

Todas las animaciones apuntan **únicamente a `transform`, `translate`, `scale` y `opacity`** — sin propiedades que disparen reflow — garantizando un rendimiento de 60fps compuesto por GPU.

### `prefers-reduced-motion`

`base.css` incluye un bloque global de sobreescritura de `prefers-reduced-motion` que desactiva todas las animaciones y transiciones para los usuarios que han indicado que prefieren movimiento reducido:

```css
@media (prefers-reduced-motion: reduce) {
  [data-hp-overlay-content],
  [data-hp-backdrop],
  hp-dialog-backdrop,
  hp-toast,
  [data-hp-tooltip-content] {
    animation: none !important;
    transition: none !important;
  }
  /* … y todas las transiciones de controles interactivos */
}
```

Cada archivo de componente individual de `@styles` también tiene su propio bloque `prefers-reduced-motion`.

---

## Uso de `!important`

Las reglas de `base.css` y de `@styles` están pensadas para que tu CSS tenga prioridad. `!important` se reserva para las que tienen que ganar a una declaración normal de tu CSS:

| Caso                                                                                                                        | Archivo                    | Declaración                           | Motivo                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Elementos `hp-*` con `hidden`                                                                                               | `base.css`                 | `display: none`                       | El atributo tiene que ocultar el elemento aunque tu CSS le dé un `display`.                             |
| Partes de `hp-command` con `data-hidden` o `hidden`                                                                         | `base.css`                 | `display: none`                       | Los ítems filtrados se verían si tu CSS les da un `display`.                                            |
| Inicio del fundido de entrada de los paneles de select, combobox, popover, dropdown menu y context menu (`@starting-style`) | `base.css`                 | `opacity: 0`                          | Cualquier `opacity` posterior para el estado abierto lo reemplazaría. No se aplica al panel ya abierto. |
| `prefers-reduced-motion`                                                                                                    | `base.css`                 | `animation: none`, `transition: none` | La preferencia del usuario tiene prioridad sobre las animaciones de tu CSS.                             |
| `hp-progress-indicator` indeterminado con `prefers-reduced-motion`                                                          | `atoms.css` de `@styles`   | `width: 100%`                         | Sin animación, el indicador ocupa toda la barra.                                                        |
| Contenido del `hp-command-item` activo con `forced-colors`                                                                  | `command.css` de `@styles` | `color: inherit`                      | El texto tiene que usar el color del ítem resaltado.                                                    |

`.hp-visually-hidden` y `hp-visually-hidden` no usan `!important`: una regla tuya con prioridad sobre la de `base.css` que cambie `position`, `width` o `height` puede volver visible el contenido.

---

## Uso sin `@styles`

Si decides no cargar `@styles`, `base.css` por sí solo es suficiente para que los componentes sean completamente funcionales y razonablemente visibles. Los componentes usan colores del sistema del navegador, por lo que se adaptan automáticamente al modo oscuro/claro mediante el esquema de colores del sistema operativo.

```css
/* Importación mínima viable — todo funciona, sin tema visual */
@import "@headless-primitives/utils/base.css";
```

> **Paneles flotantes:** `hp-select-content`, `hp-combobox-content`, `hp-dropdown-menu-content`, `hp-context-menu-content`, `hp-navigation-menu-content`, `hp-menubar-content` y `hp-menubar-sub-content` no tienen fondo, borde, radio ni sombra en `base.css`, por lo que se ven transparentes. Define esas propiedades en tu CSS o carga el archivo correspondiente de `@styles`.

Las siguientes reglas ya están en `base.css` y no necesitas añadirlas manualmente:

```css
/* Ya incluidas en base.css — no es necesario agregarlas */
[data-hp-panel][data-state="closed"] {
  display: none;
}
[data-hp-overlay-content][data-state="closed"] {
  visibility: hidden;
  opacity: 0;
}
```

---

## Diagrama de decisión por capa

Ante cada regla CSS que vayas a escribir, recorre este árbol para saber dónde colocarla:

```
¿El estilo trata únicamente de MOSTRAR u OCULTAR un elemento según su estado?
  → SÍ  →  base.css
  → NO  ↓

¿Trata del POSICIONAMIENTO (fixed, absolute, z-index, inset)?
  → SÍ  →  base.css
  → NO  ↓

¿Es una decisión de COLOR, SOMBRA, RADIO o TIPOGRAFÍA?
  → SÍ  →  @styles (tokens de tema)
  → NO  ↓

¿Es una PRIMITIVA de LAYOUT (flex, grid, display, align)?
  → SÍ  →  base.css
  → NO  ↓

¿Es un KEYFRAME de animación?
  → SÍ  →  base.css (@keyframes) + @styles (declaración animation:)
```
