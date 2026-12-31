# Carousel <span class="hp-badge">Nuevo</span>

El componente `hp-carousel` permite mostrar una serie de slides navegables con controles de anterior/siguiente, indicadores (dots) y autoplay opcional. Implementa el patrón [WAI-ARIA Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/).

<script setup>
import { onMounted } from "vue";

onMounted(() => {
  const carousel = document.querySelector("#demo-car-auto");
  const button = document.querySelector("#demo-car-auto-toggle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let playing = true;

  function setPlaying(value) {
    playing = value;
    if (playing) carousel.start();
    else carousel.stop();
    button.textContent = playing ? "Pausar" : "Reproducir";
  }

  function followPreference() {
    if (reducedMotion.matches) setPlaying(false);
  }

  button.addEventListener("click", () => setPlaying(!playing));
  reducedMotion.addEventListener("change", followPreference);
  followPreference();
});
</script>

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-carousel` usando únicamente `@headless-primitives/utils/base.css`. La navegación, el autoplay y la gestión de estados funcionan completamente sin estilos adicionales.

<div class="hp-demo-card">
  <hp-carousel label="Demo carousel bare" class="demo-car-bare">
    <hp-carousel-content>
      <hp-carousel-item class="demo-car-item">Slide 1</hp-carousel-item>
      <hp-carousel-item class="demo-car-item">Slide 2</hp-carousel-item>
      <hp-carousel-item class="demo-car-item">Slide 3</hp-carousel-item>
    </hp-carousel-content>
    <div class="demo-car-controls">
      <hp-carousel-previous><button>←</button></hp-carousel-previous>
      <div class="demo-car-dots">
        <hp-carousel-dot index="0"><button class="demo-car-dot-btn"></button></hp-carousel-dot>
        <hp-carousel-dot index="1"><button class="demo-car-dot-btn"></button></hp-carousel-dot>
        <hp-carousel-dot index="2"><button class="demo-car-dot-btn"></button></hp-carousel-dot>
      </div>
      <hp-carousel-next><button>→</button></hp-carousel-next>
    </div>
  </hp-carousel>
</div>

### Con estilos personalizados

El componente estilizado usando clases CSS y variables de tema.

<div class="hp-demo-card">
  <hp-carousel loop class="demo-car">
    <hp-carousel-content>
      <hp-carousel-item class="demo-car-item demo-car-item--brand">Slide 1</hp-carousel-item>
      <hp-carousel-item class="demo-car-item demo-car-item--indigo">Slide 2</hp-carousel-item>
      <hp-carousel-item class="demo-car-item demo-car-item--green">Slide 3</hp-carousel-item>
    </hp-carousel-content>
    <div class="demo-car-controls">
      <hp-carousel-previous>←</hp-carousel-previous>
      <div class="demo-car-dots">
        <hp-carousel-dot index="0"></hp-carousel-dot>
        <hp-carousel-dot index="1"></hp-carousel-dot>
        <hp-carousel-dot index="2"></hp-carousel-dot>
      </div>
      <hp-carousel-next>→</hp-carousel-next>
    </div>
  </hp-carousel>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-carousel loop>
  <hp-carousel-content>
    <hp-carousel-item>Slide 1</hp-carousel-item>
    <hp-carousel-item>Slide 2</hp-carousel-item>
  </hp-carousel-content>
  <hp-carousel-previous>←</hp-carousel-previous>
  <hp-carousel-next>→</hp-carousel-next>
  <hp-carousel-dot index="0"></hp-carousel-dot>
  <hp-carousel-dot index="1"></hp-carousel-dot>
</hp-carousel>
```

```css [style.css]
hp-carousel-item[data-state="inactive"] {
  display: none;
}
hp-carousel-dot[data-state="active"] {
  background: var(--vp-c-brand-1);
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-carousel loop class="relative w-full max-w-md">
  <hp-carousel-content>
    <hp-carousel-item class="data-[state=inactive]:hidden p-8 text-center bg-blue-50"
      >Slide 1</hp-carousel-item
    >
    <hp-carousel-item class="data-[state=inactive]:hidden p-8 text-center bg-indigo-50"
      >Slide 2</hp-carousel-item
    >
  </hp-carousel-content>
  <hp-carousel-previous class="absolute left-2 top-1/2">←</hp-carousel-previous>
  <hp-carousel-next class="absolute right-2 top-1/2">→</hp-carousel-next>
</hp-carousel>
```

:::

</Flavor>

</CodeSnippet>

### Rotación automática

Con `autoplay`, los slides cambian solos. La página debe ofrecer un control visible para pausar la rotación: lo pide el criterio [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) y el componente no incluye ninguno. Basta un botón nativo que llame a `stop()` y `start()`.

<div class="hp-demo-card">
  <div class="demo-car-auto">
    <button type="button" class="demo-car-toggle" id="demo-car-auto-toggle">Pausar</button>
    <hp-carousel loop autoplay interval="3000" label="Demo con rotación automática" class="demo-car" id="demo-car-auto">
      <hp-carousel-content>
        <hp-carousel-item class="demo-car-item demo-car-item--brand">Slide 1</hp-carousel-item>
        <hp-carousel-item class="demo-car-item demo-car-item--indigo">Slide 2</hp-carousel-item>
        <hp-carousel-item class="demo-car-item demo-car-item--green">Slide 3</hp-carousel-item>
      </hp-carousel-content>
      <div class="demo-car-controls">
        <hp-carousel-previous>←</hp-carousel-previous>
        <hp-carousel-next>→</hp-carousel-next>
      </div>
    </hp-carousel>
  </div>
</div>

::: code-group

```html [index.html]
<button type="button" id="toggle">Pausar</button>
<hp-carousel loop autoplay interval="3000" id="carousel">
  <hp-carousel-content>
    <hp-carousel-item>Slide 1</hp-carousel-item>
    <hp-carousel-item>Slide 2</hp-carousel-item>
    <hp-carousel-item>Slide 3</hp-carousel-item>
  </hp-carousel-content>
  <hp-carousel-previous>←</hp-carousel-previous>
  <hp-carousel-next>→</hp-carousel-next>
</hp-carousel>
```

```js [main.js]
const carousel = document.querySelector("#carousel");
const button = document.querySelector("#toggle");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let playing = true;

function setPlaying(value) {
  playing = value;
  if (playing) carousel.start();
  else carousel.stop();
  button.textContent = playing ? "Pausar" : "Reproducir";
}

// With reduced motion, autoplay does not start: the button must not say that it did
function followPreference() {
  if (reducedMotion.matches) setPlaying(false);
}

button.addEventListener("click", () => setPlaying(!playing));
reducedMotion.addEventListener("change", followPreference);
followPreference();
```

:::

::: tip El botón va fuera de `hp-carousel`
Dentro, el foco que recibe al pulsarlo retendría la rotación que acaba de pedir.
:::

#### Cuándo se detiene la rotación

| Situación                                              | Rotación                                                                           |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| El puntero está sobre el carrusel                      | Se retiene. Sigue al salir, con un intervalo completo.                             |
| El foco está dentro del carrusel, también tras un clic | Se retiene. Sigue al salir, con un intervalo completo.                             |
| Último slide, sin `loop`                               | Termina. Sigue si el usuario retrocede, si se activa `loop` o si se añaden slides. |
| `stop()`                                               | Se detiene hasta la próxima llamada a `start()`.                                   |
| `prefers-reduced-motion: reduce`                       | `autoplay` no la inicia. `start()` sí, porque alguien la ha pedido.                |

::: tip Diálogos abiertos desde un slide
El foco pasa al diálogo y la rotación sigue por detrás: puede ocultar el botón que lo abrió, y el foco se pierde al cerrar. Llama a `stop()` al abrir el diálogo y, si la rotación estaba en marcha, a `start()` después de cerrarlo.
:::

::: warning Diferencia con el patrón APG
El [patrón APG](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) no reanuda la rotación cuando el foco sale del carrusel: espera a que el usuario la pida. `hp-carousel` sí la reanuda, para que el botón de la página siga diciendo la verdad. Para seguir el patrón, llama a `stop()` en el evento `focusin` y actualiza el botón.
:::

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/carousel
```

```bash [npm]
npm install @headless-primitives/carousel
```

```bash [yarn]
yarn add @headless-primitives/carousel
```

```bash [bun]
bun add @headless-primitives/carousel
```

:::

## Features

- ⌨️ Soporte completo de navegación por teclado (flechas, Enter, Space).
- ♿️ Accesibilidad WAI-ARIA incorporada (`role="region"`, `aria-roledescription`).
- 🎨 Sin estilos visuales (Headless) — control total sobre la transición.
- 🔁 Autoplay configurable con intervalos y modo loop circular.
- ⏸️ El autoplay espera mientras el puntero o el foco están en el carrusel y respeta `prefers-reduced-motion`.
- 📐 Orientación configurable (`horizontal` / `vertical`) para sliders complejos.

## Anatomía

```html
<hp-carousel>
  <hp-carousel-content>
    <hp-carousel-item></hp-carousel-item>
  </hp-carousel-content>
  <hp-carousel-previous></hp-carousel-previous>
  <hp-carousel-next></hp-carousel-next>
  <hp-carousel-dot index="0"></hp-carousel-dot>
</hp-carousel>
```

## API Reference

### `hp-carousel`

Contenedor raíz del carrusel.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto    | Descripción                                                                                       |
| -------------------- | ------------------------------ | -------------- | ------------------------------------------------------------------------------------------------- |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"horizontal"` | Orientación de la navegación.                                                                     |
| `loop`               | `boolean`                      | `false`        | Habilita la navegación circular infinita.                                                         |
| `autoplay`           | `boolean`                      | `false`        | Activa el avance automático de slides. Necesita un [control para pausarlo](#rotacion-automatica). |
| `interval`           | `number`                       | `5000`         | Tiempo de espera entre slides en ms.                                                              |
| `label`              | `string`                       | `"Carousel"`   | Etiqueta accesible para el área del carrusel.                                                     |

`interval` debe ser un número finito mayor que 0: con cualquier otro valor se usa `5000`. Si cambia mientras el autoplay está en marcha, el temporizador se reinicia con el nuevo valor. Un `orientation` distinto de `"vertical"` equivale a `"horizontal"`.

#### Propiedades

| Propiedad     | Tipo     | Descripción                                     |
| ------------- | -------- | ----------------------------------------------- |
| `activeIndex` | `number` | Índice del slide actualmente visible (0-based). |

#### Métodos

| Método        | Descripción                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `next()`      | Avanza al siguiente slide disponible.                                                                                  |
| `previous()`  | Retrocede al slide anterior disponible.                                                                                |
| `goTo(index)` | Salta directamente al slide con el índice indicado.                                                                    |
| `start()`     | Pide la rotación, también con movimiento reducido. Si el puntero o el foco están en el carrusel, empieza cuando salen. |
| `stop()`      | Detiene la rotación hasta la próxima llamada a `start()`.                                                              |

#### Eventos

| Evento      | Detalle                   | Descripción                             |
| ----------- | ------------------------- | --------------------------------------- |
| `hp-change` | `{ activeIndex: number }` | Se emite cuando el slide activo cambia. |

#### Atributos ARIA gestionados automáticamente

- `role="region"` — Define el carrusel como una sección significativa de la página.
- `aria-roledescription="carousel"` — Indica la naturaleza del componente a screen readers.
- `aria-label` — Sincronizado con la propiedad `label`.

### `hp-carousel-content`

Wrapper estructural para los slides.

#### Atributos ARIA gestionados automáticamente

- `aria-live` — `"off"` mientras los slides cambian solos y `"polite"` el resto del tiempo, para anunciar solo los cambios que hace el usuario.

### `hp-carousel-item`

Contenedor individual para cada slide.

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Identifica el slide dentro del conjunto.
- `aria-roledescription="slide"` — Describe el elemento como un slide.
- `aria-hidden` — `"true"` si el slide no está activo.
- `data-state` — `"active"` | `"inactive"` para estilizado CSS.

### `hp-carousel-previous` / `hp-carousel-next`

Botones de control para navegar entre slides.

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Identifica los elementos como botones accionables.
- `aria-label` — Etiquetas descriptivas ("Previous slide", "Next slide").
- `tabindex="0"` — Asegura que sean accesibles mediante el teclado.

### `hp-carousel-dot`

Indicador de paginación individual.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                     |
| -------------------- | -------- | ----------- | ------------------------------- |
| `index`              | `number` | `0`         | Índice del slide al que apunta. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Identifica el indicador como un botón.
- `aria-label` — Etiqueta dinámica ("Go to slide N") que sigue a `index`. Un `aria-label` propio no se reemplaza, salvo que su texto sea idéntico al generado.
- `aria-pressed` — `"true"` si es el slide activo actual.
- `data-state` — `"active"` | `"inactive"` para estilizado CSS.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/), salvo en [cuándo se reanuda la rotación](#rotacion-automatica). Si usas `autoplay`, añade un control visible para pausarlo.

### Navegación por teclado

| Tecla                      | Acción                                                |
| -------------------------- | ----------------------------------------------------- |
| `ArrowRight` / `ArrowDown` | Mueve el foco al siguiente slide (según orientación). |
| `ArrowLeft` / `ArrowUp`    | Mueve el foco al slide anterior (según orientación).  |
| `Enter` / `Space`          | Activa botones de navegación o indicadores de puntos. |
