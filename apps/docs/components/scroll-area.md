# Scroll Area

<span class="hp-badge">Nuevo</span>

El componente `hp-scroll-area` es un primitivo que reemplaza los scrollbars nativos del navegador con scrollbars personalizados y accesibles. Implementa el patrón WAI-ARIA `role="scrollbar"` con soporte completo de teclado.

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/scroll-area
```

```bash [npm]
npm install @headless-primitives/scroll-area
```

```bash [yarn]
yarn add @headless-primitives/scroll-area
```

```bash [bun]
bun add @headless-primitives/scroll-area
```

:::

## Anatomía

```html
<hp-scroll-area>
  <hp-scroll-area-viewport>
    <hp-scroll-area-content>
      <!-- contenido scrollable -->
    </hp-scroll-area-content>
  </hp-scroll-area-viewport>
  <hp-scroll-area-scrollbar orientation="vertical">
    <hp-scroll-area-thumb></hp-scroll-area-thumb>
  </hp-scroll-area-scrollbar>
  <hp-scroll-area-scrollbar orientation="horizontal">
    <hp-scroll-area-thumb></hp-scroll-area-thumb>
  </hp-scroll-area-scrollbar>
  <hp-scroll-area-corner></hp-scroll-area-corner>
</hp-scroll-area>
```

## Demostración

### Sin estilos (solo base.css)

Con `base.css`, basta con dar un alto al área para que tenga scroll. Se ve el scrollbar nativo del navegador.

<div class="hp-demo-card">
  <hp-scroll-area class="demo-sa-bare">
    <hp-scroll-area-viewport>
      <hp-scroll-area-content>
        <p class="demo-sa-row">Línea 1</p>
        <p class="demo-sa-row">Línea 2</p>
        <p class="demo-sa-row">Línea 3</p>
        <p class="demo-sa-row">Línea 4</p>
        <p class="demo-sa-row">Línea 5</p>
        <p class="demo-sa-row demo-sa-row--last">Línea 6</p>
      </hp-scroll-area-content>
    </hp-scroll-area-viewport>
  </hp-scroll-area>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-scroll-area class="demo-sa">
    <hp-scroll-area-viewport class="demo-sa-viewport">
      <hp-scroll-area-content>
        <p>Elemento 1 — Scroll para ver más</p>
        <p>Elemento 2</p>
        <p>Elemento 3</p>
        <p>Elemento 4</p>
        <p>Elemento 5</p>
        <p>Elemento 6</p>
        <p>Elemento 7</p>
        <p>Elemento 8 — Fin del contenido</p>
      </hp-scroll-area-content>
    </hp-scroll-area-viewport>
    <hp-scroll-area-scrollbar orientation="vertical" class="demo-sa-scrollbar">
      <hp-scroll-area-thumb class="demo-sa-thumb"></hp-scroll-area-thumb>
    </hp-scroll-area-scrollbar>
  </hp-scroll-area>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-scroll-area class="scroll-area">
  <hp-scroll-area-viewport class="viewport">
    <hp-scroll-area-content>
      <!-- contenido -->
    </hp-scroll-area-content>
  </hp-scroll-area-viewport>
  <hp-scroll-area-scrollbar class="scrollbar" orientation="vertical">
    <hp-scroll-area-thumb class="thumb"></hp-scroll-area-thumb>
  </hp-scroll-area-scrollbar>
  <hp-scroll-area-scrollbar class="scrollbar" orientation="horizontal">
    <hp-scroll-area-thumb class="thumb"></hp-scroll-area-thumb>
  </hp-scroll-area-scrollbar>
  <hp-scroll-area-corner class="corner"></hp-scroll-area-corner>
</hp-scroll-area>
```

```css [style.css]
.scroll-area {
  position: relative;
  overflow: hidden;
  width: 300px;
  height: 200px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

/* base.css le da el overflow. Aquí se oculta el scrollbar nativo: lo reemplaza el personalizado */
.viewport {
  height: 100%;
  scrollbar-width: none;
}
.viewport::-webkit-scrollbar {
  display: none;
}

.scrollbar {
  position: absolute;
  display: flex;
  opacity: 0;
  transition: opacity 0.2s;
}
.scroll-area:hover .scrollbar {
  opacity: 1;
}

.scrollbar[orientation="vertical"] {
  top: 0;
  right: 0;
  bottom: 0;
  width: 8px;
  flex-direction: column;
  padding: 0 2px;
}

.scrollbar[orientation="horizontal"] {
  left: 0;
  right: 0;
  bottom: 0;
  height: 8px;
  flex-direction: row;
  padding: 2px 0;
}

.thumb {
  flex: none;
  background: #94a3b8;
  border-radius: 9999px;
  cursor: grab;
}
.thumb:hover {
  background: #64748b;
}

.corner {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 8px;
  height: 8px;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-scroll-area class="group relative overflow-hidden w-72 h-48 rounded-lg border border-gray-200">
  <hp-scroll-area-viewport class="h-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    <hp-scroll-area-content>
      <!-- contenido -->
    </hp-scroll-area-content>
  </hp-scroll-area-viewport>
  <hp-scroll-area-scrollbar
    class="absolute top-0 right-0 bottom-0 w-2 flex flex-col px-0.5 opacity-0 transition-opacity group-hover:opacity-100"
    orientation="vertical"
  >
    <hp-scroll-area-thumb
      class="flex-none bg-slate-400 hover:bg-slate-500 rounded-full cursor-grab"
    ></hp-scroll-area-thumb>
  </hp-scroll-area-scrollbar>
</hp-scroll-area>
```

:::

</Flavor>

</CodeSnippet>

## API Reference

### `hp-scroll-area`

Contenedor raíz que agrupa todas las partes del scroll area.

#### Atributos

| Atributo      | Tipo                                   | Por defecto  | Descripción                                            |
| :------------ | :------------------------------------- | :----------- | :----------------------------------------------------- |
| `orientation` | `"vertical" \| "horizontal" \| "both"` | `"vertical"` | Orientación del scroll. Refleja en `data-orientation`. |

#### Data attributes gestionados

| Atributo                | Descripción                                                |
| :---------------------- | :--------------------------------------------------------- |
| `data-orientation`      | Refleja el valor de `orientation`.                         |
| `data-has-overflow-y`   | Presente cuando el contenido es más alto que el viewport.  |
| `data-has-overflow-x`   | Presente cuando el contenido es más ancho que el viewport. |
| `data-overflow-y-start` | Presente cuando hay overflow por encima del scroll actual. |
| `data-overflow-y-end`   | Presente cuando hay overflow por debajo del scroll actual. |
| `data-overflow-x-start` | Presente cuando hay overflow hacia el inicio del texto.    |
| `data-overflow-x-end`   | Presente cuando hay overflow hacia el final del texto.     |

El inicio del texto es la izquierda, o la derecha con `dir="rtl"`. Consulta [Texto de derecha a izquierda](#texto-de-derecha-a-izquierda).

Estos atributos, y las variables CSS del viewport, están desde antes del primer scroll: se escriben cuando el área o una de sus partes llega a la página, y en cada scroll. El componente no observa el tamaño, así que hay casos en los que debes llamar a `syncScrollbars()` del viewport:

- **Un área que estaba oculta al cargar**, como la de un diálogo cerrado o la de un panel de pestañas sin seleccionar: llámalo cuando se muestre. Mientras está oculta con `display: none` no tiene tamaño, y no se escribe su estado. Lo mismo si cambias sus partes mientras está oculta.
- **Un contenido que crece o se reduce sin un scroll**, como una lista a la que añades o quitas elementos. También si cambia el tamaño del área.

### `hp-scroll-area-viewport`

El contenedor scrollable real. `base.css` le da `overflow: auto` y lo ajusta al `height` o al `max-height` de `hp-scroll-area`. También puedes dar el alto al propio viewport.

- **Scrollbar nativo:** `base.css` no lo oculta, porque en esa capa el thumb no tiene color y no quedaría ningún scrollbar visible. Lo oculta `@headless-primitives/styles`. Si escribes tus propios estilos para `hp-scroll-area-scrollbar`, ocúltalo como en el ejemplo de CSS.
- **Solo con el scrollbar nativo:** omite `hp-scroll-area-scrollbar`. Sin estilos es invisible, pero recibe el foco con Tab, y el vertical ocupa 20px debajo del viewport.
- **Elementos propios en `hp-scroll-area`:** si añades un encabezado, un pie u otro elemento junto al viewport, `base.css` deja de ajustarlo y tienes que darle el alto: por ejemplo, `height: calc(100% - 40px)` con un encabezado de 40px, o `height: 100%` si el elemento tiene `position: absolute`. Sin un alto, el área pierde el scroll y vuelve al inicio, también si añades el elemento más tarde o si está oculto con `hidden`. No pongas texto suelto en `hp-scroll-area`: ocupa una fila propia y puede desplazar el viewport. Envuélvelo en un elemento.
- **`display` propio en `hp-scroll-area`:** el ajuste depende del `display: grid` de `base.css`. Si lo cambias, da al viewport `height: 100%`.
- **Viewport centrado con `margin: 0 auto`:** añade `width: 100%` junto a su `max-width`. Sin él, se reduce al ancho del contenido.
- **Otro `overflow`:** una clase en el viewport tiene prioridad sobre `base.css`. Si está dentro de un `@layer`, como las utilidades de Tailwind v4, necesita `!important`: por ejemplo, `overflow-x-hidden!`.

#### CSS Custom Properties expuestas

| Variable                         | Descripción                                       |
| :------------------------------- | :------------------------------------------------ |
| `--scroll-area-overflow-y-start` | Píxeles de overflow por encima del scroll actual. |
| `--scroll-area-overflow-y-end`   | Píxeles de overflow por debajo del scroll actual. |
| `--scroll-area-overflow-x-start` | Píxeles de overflow hacia el inicio del texto.    |
| `--scroll-area-overflow-x-end`   | Píxeles de overflow hacia el final del texto.     |

#### Eventos

| Evento      | Detalle                                                                           | Descripción                          |
| :---------- | :-------------------------------------------------------------------------------- | :----------------------------------- |
| `hp-scroll` | `{ scrollTop, scrollLeft, scrollHeight, scrollWidth, clientHeight, clientWidth }` | Se dispara en cada evento de scroll. |

### `hp-scroll-area-scrollbar`

Scrollbar personalizado. Implementa `role="scrollbar"` con navegación por teclado completa.

#### Atributos

| Atributo      | Tipo                         | Por defecto  | Descripción                                                                    |
| :------------ | :--------------------------- | :----------- | :----------------------------------------------------------------------------- |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | Orientación del scrollbar. Refleja en `data-orientation` y `aria-orientation`. |

#### Atributos ARIA gestionados

- `role="scrollbar"` — asignado automáticamente
- `aria-orientation` — sincronizado con `orientation`
- `aria-controls` — referencia al ID del viewport
- `aria-valuemin="0"` — valor mínimo de scroll
- `aria-valuenow` — posición actual de scroll en píxeles, contada desde el inicio del texto en el horizontal
- `aria-valuemax` — máximo de scroll en píxeles

#### Data attributes gestionados

| Atributo        | Descripción                                        |
| :-------------- | :------------------------------------------------- |
| `data-state`    | `"visible"` cuando hay overflow, `"hidden"` si no. |
| `data-dragging` | Presente mientras el thumb está siendo arrastrado. |

#### Navegación por teclado

| Tecla             | Acción                                 |
| :---------------- | :------------------------------------- |
| `ArrowDown/Up`    | Scroll vertical en pasos de 40px       |
| `ArrowLeft/Right` | Scroll horizontal en pasos de 40px     |
| `PageDown/Up`     | Scroll por altura/anchura del viewport |
| `Home`            | Ir al inicio del contenido             |
| `End`             | Ir al final del contenido              |

`ArrowLeft` y `ArrowRight` van siempre hacia el lado que indican. En el scrollbar horizontal, `PageDown` y `End` avanzan hacia el final del texto, que con `dir="rtl"` está a la izquierda.

### `hp-scroll-area-thumb`

Indicador de posición dentro del scrollbar. Su tamaño y posición se calculan dinámicamente.

### `hp-scroll-area-corner`

Esquina donde se intersectan los dos scrollbars. Solo visible cuando ambos están activos (`data-state="visible"`).

## Áreas anidadas

Un `hp-scroll-area` puede contener otro. Cada viewport actualiza solo los scrollbars, los thumbs y la esquina de su propia área, en cualquier orden de las partes. Dos detalles que debes tener en cuenta:

- `hp-scroll` se propaga: un listener en el área exterior también recibe el evento de la interior. Comprueba `event.target` si solo te interesa una.
- Si el scrollbar exterior está escrito antes del viewport, un área interior que llegue hasta ese borde puede taparlo. Escríbelo después, como en la [anatomía](#anatomia), o dale un `z-index`.

## Texto de derecha a izquierda

El área usa la dirección del viewport, que viene de `dir` o de la propiedad CSS `direction`, y la lee en cada scroll. No observa sus cambios: si cambias la dirección de la página, del área o de una de sus partes, llama después a `syncScrollbars()` del viewport. Sin eso, el thumb y los atributos pueden quedar mal hasta el siguiente scroll. Con `dir="rtl"`:

- El scroll horizontal empieza a la derecha. Los atributos y las variables `x-start` y `x-end` son el inicio y el final del texto: `x-start` es el lado derecho. Un degradado hecho con ellos necesita propiedades lógicas, como `inset-inline-start`, o una regla para cada dirección.
- El detalle de `hp-scroll` tiene el `scrollLeft` del navegador, que va de 0, en el inicio, a un número negativo.
- El scrollbar vertical se queda en el lado que le da tu CSS. `@headless-primitives/styles` lo pone a la derecha en las dos direcciones.

## Accesibilidad

`hp-scroll-area` implementa el patrón **WAI-ARIA Scrollbar**:

- `role="scrollbar"` con `aria-controls`, `aria-valuemin`, `aria-valuenow` y `aria-valuemax`
- Navegación completa por teclado (flechas, Page Up/Down, Home, End)
- `aria-hidden="true"` en la esquina (elemento decorativo)
- Los scrollbars son focusables (`tabindex="0"`)
