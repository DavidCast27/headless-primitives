# Resizable <span class="hp-badge">Nuevo</span>

`hp-resizable` es un grupo de paneles que se reparten un mismo espacio, como en un editor de código. El usuario lo redistribuye arrastrando un separador o con el teclado. Cada separador sigue el patrón [WAI-ARIA Window Splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/).

<script setup>
import { onMounted } from "vue";

const STORAGE_KEY = "hp-docs:resizable:layout:v1";

// Client only: the server-side build never runs onMounted.
// Elements are looked up by id on purpose: a template ref would make Vue hydrate the demo node by
// node, and it would report the comment that Lit adds inside each element as a mismatch.
onMounted(() => {
  const byId = (id) => document.getElementById(id);
  const group = byId("rsz-docs-toggle");
  const button = byId("rsz-docs-toggle-button");
  const sidebar = group.querySelector(":scope > hp-resizable-panel");
  const isCollapsed = () => sidebar.getAttribute("data-state") === "collapsed";
  const reflect = () => button.setAttribute("aria-expanded", String(!isCollapsed()));
  let lastSize = 25;
  const remember = () => {
    if (!isCollapsed()) lastSize = group.sizes[0];
  };

  button.addEventListener("click", () => {
    const collapsed = isCollapsed();
    if (!collapsed) lastSize = group.sizes[0];
    const size = collapsed ? lastSize : 0;
    group.sizes = [size, 100 - size];
    reflect();
  });
  group.addEventListener("hp-resize", (event) => {
    if (event.target === event.currentTarget) reflect();
  });
  group.addEventListener("hp-resize-end", (event) => {
    if (event.target === event.currentTarget) remember();
  });
  remember();
  reflect();

  const stepped = byId("rsz-docs-step");
  const STEP = 10;
  const resizeBy = (delta) => {
    const size = Math.min(100, Math.max(0, stepped.sizes[0] + delta));
    stepped.sizes = [size, 100 - size];
  };
  byId("rsz-docs-step-shrink").addEventListener("click", () => resizeBy(-STEP));
  byId("rsz-docs-step-grow").addEventListener("click", () => resizeBy(STEP));

  const persisted = byId("rsz-docs-persist");
  const output = byId("rsz-docs-persist-sizes");
  const show = () => {
    output.textContent = persisted.sizes.map((size) => `${size.toFixed(1)}%`).join(" · ");
  };
  try {
    persisted.sizes = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    // Unreadable storage or invalid JSON: keep the default layout.
  }
  persisted.addEventListener("hp-resize", show);
  persisted.addEventListener("hp-resize-end", (event) => {
    if (event.target !== event.currentTarget) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(event.detail.sizes));
    } catch {
      // Storage is full or blocked: the layout just is not remembered.
    }
  });
  byId("rsz-docs-persist-reset").addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing was stored.
    }
    persisted.sizes = [30, 70];
    show();
  });
  show();
});
</script>

## Demostración

### Sin estilos (solo base.css)

`base.css` reparte el espacio y pone el cursor de redimensionado, pero no da grosor al separador.

<div class="hp-demo-card">
  <hp-resizable>
    <hp-resizable-panel default-size="40" min-size="20"><div>Panel uno</div></hp-resizable-panel>
    <hp-resizable-handle aria-label="Redimensionar el panel uno"></hp-resizable-handle>
    <hp-resizable-panel min-size="20"><div>Panel dos</div></hp-resizable-panel>
  </hp-resizable>
</div>

> **Sin estilos, el separador es invisible y no se puede agarrar con el puntero:** mide cero píxeles de grosor. Solo responde al teclado (llega con `Tab` y usa las flechas). Dale un grosor con tus estilos o con la [hoja opcional](#hoja-de-estilos-opcional):
>
> ```css
> hp-resizable-handle {
>   width: 4px;
>   background: #cbd5e1;
> }
> hp-resizable-handle[data-orientation="vertical"] {
>   width: auto;
>   height: 4px;
> }
> /* Forced colors remove backgrounds, so use a system color */
> @media (forced-colors: active) {
>   hp-resizable-handle {
>     background: CanvasText;
>   }
> }
> ```

### Con estilos personalizados

#### Horizontal

<div class="hp-demo-card">
  <div class="rsz-docs-frame">
    <hp-resizable class="rsz-docs">
      <hp-resizable-panel default-size="30" min-size="20" max-size="50" collapsible><div class="rsz-docs-content">Barra lateral</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar la barra lateral"><span class="rsz-docs-grip" aria-hidden="true"></span></hp-resizable-handle>
      <hp-resizable-panel min-size="30"><div class="rsz-docs-content">Contenido</div></hp-resizable-panel>
    </hp-resizable>
  </div>
</div>

#### Vertical

Un grupo vertical **necesita una altura**: la suya o la de su contenedor. Sin ella los paneles quedan con alto cero. Aquí el contenedor mide `16rem`.

<div class="hp-demo-card">
  <div class="rsz-docs-frame">
    <hp-resizable class="rsz-docs" orientation="vertical">
      <hp-resizable-panel default-size="60" min-size="20"><div class="rsz-docs-content">Editor</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar la consola"></hp-resizable-handle>
      <hp-resizable-panel min-size="20" collapsible><div class="rsz-docs-content">Consola</div></hp-resizable-panel>
    </hp-resizable>
  </div>
</div>

#### Grupos anidados

<div class="hp-demo-card">
  <div class="rsz-docs-frame">
    <hp-resizable class="rsz-docs">
      <hp-resizable-panel default-size="30" min-size="20"><div class="rsz-docs-content">Explorador</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar el explorador"></hp-resizable-handle>
      <hp-resizable-panel min-size="30">
        <hp-resizable class="rsz-docs" orientation="vertical">
          <hp-resizable-panel min-size="20"><div class="rsz-docs-content">Código</div></hp-resizable-panel>
          <hp-resizable-handle aria-label="Redimensionar la terminal"></hp-resizable-handle>
          <hp-resizable-panel min-size="20"><div class="rsz-docs-content">Terminal</div></hp-resizable-panel>
        </hp-resizable>
      </hp-resizable-panel>
    </hp-resizable>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<div class="workspace">
  <hp-resizable>
    <hp-resizable-panel default-size="30" min-size="20" max-size="50" collapsible>
      <div class="panel-content">Sidebar</div>
    </hp-resizable-panel>
    <hp-resizable-handle aria-label="Resize sidebar"></hp-resizable-handle>
    <hp-resizable-panel min-size="30">
      <div class="panel-content">Content</div>
    </hp-resizable-panel>
  </hp-resizable>
</div>
```

```css [style.css]
/* The group fills its container */
.workspace {
  height: 16rem;
}

/* Padding goes on an inner element, never on the panel */
.panel-content {
  padding: 1rem;
}

hp-resizable-handle {
  width: 4px;
  background: #cbd5e1;
}

/* data-orientation is the orientation of the handle's own group */
hp-resizable-handle[data-orientation="vertical"] {
  width: auto;
  height: 4px;
}

hp-resizable-handle:hover:not([data-disabled]),
hp-resizable-handle[data-dragging] {
  background: #0369a1;
}

hp-resizable-handle:focus-visible {
  background: #2563eb;
}

/* Forced colors remove backgrounds, so use system colors */
@media (forced-colors: active) {
  hp-resizable-handle {
    background: CanvasText;
  }

  hp-resizable-handle:hover:not([data-disabled]),
  hp-resizable-handle[data-dragging],
  hp-resizable-handle:focus-visible {
    background: Highlight;
  }
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<div class="h-64">
  <hp-resizable>
    <hp-resizable-panel default-size="30" min-size="20" max-size="50" collapsible>
      <div class="p-4">Sidebar</div>
    </hp-resizable-panel>
    <hp-resizable-handle
      aria-label="Resize sidebar"
      class="w-1 bg-slate-300 hover:bg-sky-700 data-[dragging]:bg-sky-700 focus-visible:bg-blue-600 data-[disabled]:pointer-events-none forced-colors:bg-[CanvasText] forced-colors:hover:bg-[Highlight] forced-colors:data-[dragging]:bg-[Highlight] forced-colors:focus-visible:bg-[Highlight]"
    ></hp-resizable-handle>
    <hp-resizable-panel min-size="30">
      <div class="p-4">Content</div>
    </hp-resizable-panel>
  </hp-resizable>
</div>
```

:::

En un grupo vertical, cambia `w-1` por `h-1` en el separador.

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/resizable @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/resizable @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/resizable @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/resizable @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
Las reglas que colocan los paneles en fila o columna, les dan su proporción y ocultan los que miden cero viven en `base.css`. Sin esa hoja de estilos, **los tamaños no se ven**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/resizable";
```

### Hoja de estilos opcional

El paquete `@headless-primitives/styles` incluye un aspecto para el separador: una línea, una zona de agarre más ancha que ella, estados de hover, arrastre y foco, y soporte para forced colors.

```bash
pnpm add @headless-primitives/styles
```

```js
import "@headless-primitives/styles/resizable.css";
```

| Variable                         | Por Defecto | Descripción                                        |
| -------------------------------- | ----------- | -------------------------------------------------- |
| `--hp-resizable-handle-size`     | `1px`       | Grosor visible de la línea.                        |
| `--hp-resizable-handle-hit-area` | `12px`      | Ancho (o alto) de la zona que responde al puntero. |

También usa los tokens `--hp-border`, `--hp-accent`, `--hp-focus-outline-color`, `--hp-focus-outline-width`, `--hp-opacity-disabled`, `--hp-duration` y `--hp-ease`, cada uno con un valor de respaldo.

## Features

- ↔️ Grupos horizontales y verticales, con cualquier número de paneles y anidables.
- 📏 Límites por panel (`min-size`, `max-size`) y paneles colapsables.
- ⌨️ Operable con ratón, pantalla táctil y teclado; respeta la dirección de derecha a izquierda.
- ♿️ `role="separator"` con `aria-valuenow`, `aria-valuemin`, `aria-valuemax` y `aria-controls`.
- 💾 La propiedad `sizes` y el evento `hp-resize-end` permiten guardar la distribución.
- 🎨 Sin estilos visuales (Headless).

## Anatomía

```html
<hp-resizable>
  <hp-resizable-panel></hp-resizable-panel>
  <hp-resizable-handle></hp-resizable-handle>
  <hp-resizable-panel></hp-resizable-panel>
</hp-resizable>
```

- Los paneles y los separadores deben ser **hijos directos** del grupo. Un elemento envoltorio entre ellos los deja fuera.
- Un separador redimensiona el panel más cercano antes de él y el más cercano después. La suma de ambos no cambia. Sin un panel a cada lado queda deshabilitado.
- Un grupo anidado va **dentro de un panel**.
- **No pongas contenido interactivo dentro de un separador.** Las tecnologías de asistencia tratan sus hijos como presentación, así que un botón ahí se pierde. Un icono de agarre con `aria-hidden="true"` está bien.
- Pon el `padding` y los bordes en un elemento **dentro** del panel. Aplicados al panel, deforman la proporción.

## API Reference

Los ejemplos de esta sección necesitan, además de `base.css`, un separador con grosor: importa la [hoja opcional](#hoja-de-estilos-opcional) o usa tus estilos. Sin él solo se pueden redimensionar con el teclado.

### `hp-resizable`

Grupo raíz. Es dueño de todos los tamaños.

| Atributo / Propiedad | Tipo                         | Por Defecto    | Descripción                                                                     |
| -------------------- | ---------------------------- | -------------- | ------------------------------------------------------------------------------- |
| `orientation`        | `"horizontal" \| "vertical"` | `"horizontal"` | Dirección en la que se colocan los paneles. Otro valor equivale a `horizontal`. |
| `sizes` (propiedad)  | `number[]`                   | —              | Un porcentaje por panel, en orden del DOM. No existe como atributo.             |

- Los porcentajes son del espacio que queda **después de descontar los separadores**, y suman 100.
- Leer `sizes` devuelve una copia redondeada a 4 decimales: modificar el array no cambia nada, hay que asignarlo.
- Al asignarlo, los valores se ajustan a los límites de cada panel. Un array con valores negativos o no numéricos se ignora.
- Si lo asignas antes de insertar el grupo en el documento, se conserva y se aplica al insertarlo, con los límites que tengan entonces los paneles. No importa si escribes antes `sizes` o los límites.
- Un cambio por código (asignar `sizes`, cambiar un límite, añadir o quitar un panel) **no emite eventos**.

### `hp-resizable-panel`

| Atributo         | Propiedad       | Tipo      | Por Defecto | Descripción                                             |
| ---------------- | --------------- | --------- | ----------- | ------------------------------------------------------- |
| `default-size`   | `defaultSize`   | `number`  | ver abajo   | Tamaño en la distribución inicial y al añadir el panel. |
| `min-size`       | `minSize`       | `number`  | `0`         | Tamaño mínimo mientras está expandido.                  |
| `max-size`       | `maxSize`       | `number`  | `100`       | Tamaño máximo.                                          |
| `collapsible`    | `collapsible`   | `boolean` | `false`     | Permite colapsarlo.                                     |
| `collapsed-size` | `collapsedSize` | `number`  | `0`         | Tamaño cuando está colapsado.                           |

Todos los tamaños son porcentajes de 0 a 100. El panel recibe un `id` generado si no tiene uno. Un `id` tuyo con la forma de los que genera la librería, que es `hp-` seguido de un UUID, como el que devuelve `uid()`, se reemplaza.

Al crear la distribución, los paneles sin `default-size` se reparten a partes iguales lo que dejan libre los demás. Si el total no es 100, todos los tamaños se escalan en proporción.

**La distribución sigue siendo la inicial hasta que el usuario redimensiona o se aplica un `sizes`.** Mientras tanto, cambiar cualquiera de estos atributos la recalcula desde los `default-size`, y eso puede mover, colapsar o expandir paneles. Después, cambiar `default-size` no mueve nada, y cambiar un límite solo ajusta los tamaños actuales. Si reemplazas todos los paneles, el grupo empieza de nuevo con la distribución inicial.

::: warning `collapsible` necesita un `min-size`
Un panel solo puede colapsarse si `collapsed-size` es **menor** que `min-size`. Con los valores por defecto (ambos `0`), `collapsible` no hace nada.
:::

#### Colapsar

- Al arrastrar, el panel se colapsa cuando pasa el punto medio entre `collapsed-size` y `min-size`, y vuelve a `min-size` al regresar.
- Con `sizes` o `default-size`, un valor por debajo de ese punto medio lo colapsa; uno por encima pero menor que `min-size` se eleva a `min-size`.
- Al arrastrar o con `Enter`, no se colapsa si el panel del otro lado del separador no puede absorber el espacio por su `max-size`. Esta comprobación no se aplica a `sizes` ni a `default-size`.
- Un panel que mide `0` recibe `data-empty` y `base.css` le aplica `visibility: hidden`: su contenido sale del orden de tabulación. Colapsado a un tamaño mayor que cero, sigue siendo interactivo.
- Al restaurar con `Enter`, el panel vuelve a su último tamaño expandido, ajustado a los límites actuales; si no lo hay, a `default-size` o a `min-size`.
- No hay métodos `collapse()` ni `expand()`: asigna [`sizes`](#boton-para-mostrar-u-ocultar-la-barra-lateral).

::: tip Overlays abiertos dentro de un panel
Colapsar un panel no cierra un diálogo, popover o menú abierto desde dentro. Su estado abierto fuerza `visibility: visible`, así que **no lo oculta** el `visibility: hidden` del panel: un diálogo o un popover siguen en pantalla aunque el panel llegue a `0`. Un menú desplegable, posicionado de forma absoluta dentro del panel, sigue abierto pero queda recortado por su `overflow: hidden`. Si no tiene sentido que siga abierto, ciérralo tú al recibir `hp-resize-end`.
:::

#### `hidden` no es colapsar

Un panel con `hidden` deja de dibujarse pero **sigue contando** y conserva su entrada en `sizes`. Para retirarlo, colápsalo o quítalo del DOM. Al quitar un panel los demás crecen en proporción; al añadirlo, ceden en proporción. Durante la [distribución inicial](#hp-resizable-panel), en cambio, todo se recalcula desde los `default-size`.

### `hp-resizable-handle`

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                              |
| -------------------- | --------- | ----------- | ------------------------------------------------------------------------ |
| `disabled`           | `boolean` | `false`     | Sin arrastre, sin teclado y sin foco. Asignar `sizes` sigue funcionando. |

### Eventos

Ambos los emite `hp-resizable`, con `detail: { sizes: number[] }`, y burbujean.

| Evento          | Cuándo se emite                                                                                |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `hp-resize`     | En cada cambio de tamaño hecho por el usuario, incluido cada movimiento del arrastre.          |
| `hp-resize-end` | Cuando el cambio termina: una pulsación de tecla, soltar el puntero u otro final del arrastre. |

No se emite nada si la tecla o el arrastre no cambian nada, ni `hp-resize-end` si el arrastre termina donde empezó.

Como burbujean, el grupo exterior **también recibe** los eventos de un grupo anidado. Compara `event.target` con `event.currentTarget`:

```js
const outer = document.querySelector("#outer-group");

outer.addEventListener("hp-resize-end", (event) => {
  if (event.target !== event.currentTarget) return; // it came from a nested group
  console.log(event.detail.sizes);
});
```

```html
<!-- The inner group is vertical, so the container needs a height -->
<div style="height: 16rem">
  <hp-resizable id="outer-group">
    <hp-resizable-panel default-size="30" min-size="20">Explorer</hp-resizable-panel>
    <hp-resizable-handle aria-label="Resize explorer"></hp-resizable-handle>
    <hp-resizable-panel min-size="30">
      <hp-resizable orientation="vertical">
        <hp-resizable-panel min-size="20">Code</hp-resizable-panel>
        <hp-resizable-handle aria-label="Resize terminal"></hp-resizable-handle>
        <hp-resizable-panel min-size="20">Terminal</hp-resizable-panel>
      </hp-resizable>
    </hp-resizable-panel>
  </hp-resizable>
</div>
```

Donde un separador anidado se encuentra con el exterior, y la zona de agarre es más ancha que la línea (como en la hoja opcional), **el interior se queda con el puntero** cerca de la unión. Agarra el exterior un poco más lejos.

### Guardar la distribución

El componente no usa `localStorage`: decides tú dónde guardar. Restaura con `sizes` y guarda en `hp-resize-end`. Redimensiona la demo y recarga la página.

<div class="hp-demo-card">
  <div class="rsz-docs-frame rsz-docs-frame-short">
    <hp-resizable class="rsz-docs" id="rsz-docs-persist">
      <hp-resizable-panel default-size="30" min-size="15"><div class="rsz-docs-content">Lista</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar la lista"></hp-resizable-handle>
      <hp-resizable-panel min-size="30"><div class="rsz-docs-content">Detalle</div></hp-resizable-panel>
    </hp-resizable>
  </div>
  <div class="rsz-docs-toolbar">
    <span>Tamaños: <code id="rsz-docs-persist-sizes"></code></span>
    <button type="button" class="rsz-docs-button" id="rsz-docs-persist-reset">Restablecer</button>
  </div>
</div>

```js
const STORAGE_KEY = "my-app:workspace-layout:v1";
const group = document.querySelector("hp-resizable");

try {
  // Anything that is not an array of valid numbers is ignored by the setter
  group.sizes = JSON.parse(localStorage.getItem(STORAGE_KEY));
} catch {
  // Unreadable storage or invalid JSON: keep the default layout
}

group.addEventListener("hp-resize-end", (event) => {
  if (event.target !== event.currentTarget) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(event.detail.sizes));
  } catch {
    // Storage is full or blocked: the layout just is not remembered
  }
});
```

::: warning Si cambia el número de paneles
Un array cuya longitud no coincide con los paneles actuales **no se aplica, pero queda en espera** (así puedes restaurar antes de que los paneles se rendericen). Se aplicará si más adelante el número coincide, hasta que el usuario redimensione o asignes otro valor. Para que una distribución guardada por una versión anterior de tu página no reaparezca:

- cambia la clave (`…:v2`) cuando cambien los paneles, también si la cantidad es la misma pero son otros, o
- descarta el array en espera una vez renderizados los paneles con `group.sizes = group.sizes;`.

:::

### Redimensionar sin arrastrar

Quien usa el puntero pero no puede arrastrar necesita [otra forma de redimensionar](#alternativa-al-arrastre). Dos botones que asignan `sizes` bastan. El tamaño nunca pasa de `max-size`. Desde `min-size`, reducir otra vez colapsa el panel si es colapsable, y ampliar lo restaura.

<div class="hp-demo-card">
  <div class="rsz-docs-toolbar">
    <button type="button" class="rsz-docs-button" id="rsz-docs-step-shrink" aria-controls="rsz-docs-step-list">Reducir la lista</button>
    <button type="button" class="rsz-docs-button" id="rsz-docs-step-grow" aria-controls="rsz-docs-step-list">Ampliar la lista</button>
  </div>
  <div class="rsz-docs-frame rsz-docs-frame-short">
    <hp-resizable class="rsz-docs" id="rsz-docs-step">
      <hp-resizable-panel id="rsz-docs-step-list" default-size="25" min-size="15" max-size="50" collapsible><div class="rsz-docs-content">Lista</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar la lista"></hp-resizable-handle>
      <hp-resizable-panel><div class="rsz-docs-content">Detalle</div></hp-resizable-panel>
    </hp-resizable>
  </div>
</div>

```html
<button id="shrink-list" aria-controls="list">Shrink list</button>
<button id="grow-list" aria-controls="list">Grow list</button>

<div style="height: 16rem">
  <hp-resizable id="list-detail">
    <hp-resizable-panel id="list" default-size="25" min-size="15" max-size="50" collapsible
      >…</hp-resizable-panel
    >
    <hp-resizable-handle aria-label="Resize list"></hp-resizable-handle>
    <hp-resizable-panel>…</hp-resizable-panel>
  </hp-resizable>
</div>
```

```js
const group = document.querySelector("#list-detail");

// More than half of min-size, so that one click is enough to collapse or restore the panel
const STEP = 10;

function resizeBy(delta) {
  // Negative values would be ignored; the panel limits are applied by the group
  const size = Math.min(100, Math.max(0, group.sizes[0] + delta));
  group.sizes = [size, 100 - size]; // one value per panel
  // No event is emitted here: if you store the layout, save group.sizes now
}

document.querySelector("#shrink-list").addEventListener("click", () => resizeBy(-STEP));
document.querySelector("#grow-list").addEventListener("click", () => resizeBy(STEP));
```

::: warning Estos cambios no emiten eventos
Asignar `sizes` no emite `hp-resize` ni `hp-resize-end`. Si [guardas la distribución](#guardar-la-distribucion), guarda `group.sizes` también en estos botones.
:::

### Botón para mostrar u ocultar la barra lateral

Asigna `sizes` y lee el estado en `data-state`. Como un cambio por código no emite eventos, actualiza el botón (y guarda la distribución, si lo haces) en el mismo manejador.

El botón recuerda el último tamaño expandido, también si el panel se colapsó arrastrando o con `Enter`. Ese recuerdo no sobrevive a una recarga: si la distribución guardada llega colapsada, el botón usa el tamaño por defecto (`lastSize`, 25).

<div class="hp-demo-card">
  <div class="rsz-docs-toolbar">
    <button type="button" class="rsz-docs-button" id="rsz-docs-toggle-button" aria-expanded="true" aria-controls="rsz-docs-sidebar">Barra lateral</button>
  </div>
  <div class="rsz-docs-frame rsz-docs-frame-short">
    <hp-resizable class="rsz-docs" id="rsz-docs-toggle">
      <hp-resizable-panel id="rsz-docs-sidebar" default-size="25" min-size="15" collapsible><div class="rsz-docs-content">Menú</div></hp-resizable-panel>
      <hp-resizable-handle aria-label="Redimensionar el menú"></hp-resizable-handle>
      <hp-resizable-panel><div class="rsz-docs-content">Página</div></hp-resizable-panel>
    </hp-resizable>
  </div>
</div>

```html
<button id="toggle-sidebar" aria-expanded="true" aria-controls="sidebar">Sidebar</button>

<div style="height: 16rem">
  <hp-resizable id="workspace">
    <hp-resizable-panel id="sidebar" default-size="25" min-size="15" collapsible
      >…</hp-resizable-panel
    >
    <hp-resizable-handle aria-label="Resize sidebar"></hp-resizable-handle>
    <hp-resizable-panel>…</hp-resizable-panel>
  </hp-resizable>
</div>
```

```js
const group = document.querySelector("#workspace");
const sidebar = document.querySelector("#sidebar");
const button = document.querySelector("#toggle-sidebar");

const isCollapsed = () => sidebar.getAttribute("data-state") === "collapsed";
const reflect = () => button.setAttribute("aria-expanded", String(!isCollapsed()));
let lastSize = 25; // used while there is no expanded size to go back to
const remember = () => {
  if (!isCollapsed()) lastSize = group.sizes[0];
};

button.addEventListener("click", () => {
  const collapsed = isCollapsed();
  if (!collapsed) lastSize = group.sizes[0];
  const size = collapsed ? lastSize : 0;
  group.sizes = [size, 100 - size]; // one value per panel
  reflect();
});

// The user can also collapse it by dragging or with Enter
group.addEventListener("hp-resize", (event) => {
  if (event.target === event.currentTarget) reflect();
});

// Once a change is over, keep the expanded size. hp-resize would also record
// the sizes near min-size that a drag passes through on its way to collapsing.
group.addEventListener("hp-resize-end", (event) => {
  if (event.target === event.currentTarget) remember();
});

// If you restore a saved layout, do it before these two calls
remember();
reflect();
```

### React y Vue

La [guía de frameworks](/guide/frameworks) explica cómo enlazar propiedades y eventos. Con `hp-resizable`, ten en cuenta además lo siguiente.

**Si muestras u ocultas un panel** (junto con su separador) de forma condicional, el grupo reparte el espacio sin emitir eventos, así que tu estado no cambia. Al volver a mostrarlo, el framework compara el estado con el anterior, lo ve igual y **no escribe `sizes`**: el panel aparece con su `default-size` o, si no lo tiene, con una parte igual. Para controlar el resultado, define `default-size` en ese panel o asigna un array nuevo a `sizes` después del cambio, con un valor por cada panel presente.

**Si devuelves `sizes` desde `hp-resize`** (uso controlado), actualiza el estado directamente en el manejador. No lo hagas dentro de `startTransition` ni con un _debounce_: el valor llegaría tarde y devolvería la barra a una posición anterior en pleno arrastre. Si no necesitas cada paso intermedio, usa `hp-resize-end`.

### HTML renderizado en el servidor

Antes de que cargue el script, los paneles se reparten el espacio a partes iguales. Para evitar el salto, define `--hp-resizable-size` en línea con el mismo valor que la distribución inicial:

```html
<hp-resizable>
  <hp-resizable-panel default-size="30" style="--hp-resizable-size: 30">…</hp-resizable-panel>
  <hp-resizable-handle aria-label="Resize sidebar"></hp-resizable-handle>
  <hp-resizable-panel default-size="70" style="--hp-resizable-size: 70">…</hp-resizable-panel>
</hp-resizable>
```

### Atributos gestionados automáticamente

| Atributo           | Elemento          | Valor                                                         |
| ------------------ | ----------------- | ------------------------------------------------------------- |
| `data-orientation` | los tres          | Orientación del grupo al que pertenecen.                      |
| `data-state`       | panel             | `"expanded"` \| `"collapsed"`.                                |
| `data-empty`       | panel             | Presente cuando mide `0`.                                     |
| `data-disabled`    | separador         | Presente si está deshabilitado o le falta un panel a un lado. |
| `data-dragging`    | grupo y separador | Presente durante el arrastre.                                 |

| Variable CSS          | Elemento | Descripción                                               |
| --------------------- | -------- | --------------------------------------------------------- |
| `--hp-resizable-size` | panel    | Proporción del panel (factor de `flex-grow`), sin unidad. |

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Window Splitter](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/).

- Cada separador tiene `role="separator"`, `tabindex="0"` y `aria-controls` con los `id` de sus dos paneles.
- `aria-valuenow` es el tamaño del panel **anterior**; `aria-valuemin` y `aria-valuemax`, los tamaños que realmente puede alcanzar. Los tres van redondeados a enteros.
- `aria-orientation` describe la barra, no el grupo: en un grupo horizontal es `vertical`.
- Deshabilitado, tiene `aria-disabled="true"` y sale del orden de tabulación.
- **Dale un nombre descriptivo a cada separador** con `aria-label` o `aria-labelledby` (por ejemplo, "Redimensionar la barra lateral"). Si no, recibe el genérico `Resize`, en inglés.
- El anillo de foco no aparece al arrastrar con el puntero, y sí en cuanto se usa una tecla del separador.

### Alternativa al arrastre

El criterio [2.5.7 Movimientos de arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) de WCAG 2.2 (nivel AA) exige que lo que se hace arrastrando se pueda hacer también **con un solo puntero y sin arrastrar**. El teclado no cuenta como alternativa. El componente no dibuja controles adicionales, así que **debes proporcionarla tú**, por ejemplo con [botones para ampliar y reducir](#redimensionar-sin-arrastrar).

### Tamaño de la zona de agarre

El criterio [2.5.8 Tamaño del objetivo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) (nivel AA) pide 24 × 24 px. La zona de agarre de la hoja opcional mide 12 px por defecto y solo cumple por la excepción de espaciado, es decir, si no hay otros controles demasiado cerca. Para no depender de ella, amplíala:

```css
hp-resizable {
  --hp-resizable-handle-hit-area: 24px;
}
```

La zona se superpone al borde de los paneles contiguos, 12 px a cada lado: deja ese margen libre de controles. Si no usas la hoja opcional, la zona de agarre es el grosor que le des al separador.

### Navegación por teclado

| Tecla                                        | Acción                                                                                                                  |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `←` / `→` (horizontal), `↑` / `↓` (vertical) | Mueve la barra un 1%.                                                                                                   |
| `Shift` + flechas                            | Mueve la barra un 10%.                                                                                                  |
| `Home` / `End`                               | Tamaño mínimo / máximo del panel anterior, sin colapsar ningún panel.                                                   |
| `Enter`                                      | Colapsa o restaura el panel anterior si puede colapsarse; si no, el siguiente. Mantenerla pulsada lo hace una sola vez. |

Las flechas se detienen en `min-size` y nunca colapsan; una que agrande un panel colapsado lo lleva a `min-size`. En grupos horizontales de derecha a izquierda, puntero y flechas siguen la dirección visual.
