# Aspect Ratio <span class="hp-badge">Nuevo</span>

El componente `hp-aspect-ratio` es un primitivo estructural que mantiene su contenido (imágenes, videos o iframes) en una proporción fija como `16/9`, `4/3` o `1/1`. Usa la propiedad CSS `aspect-ratio`, sin cálculos en JavaScript.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <div style="width: 100%; max-width: 240px;">
    <hp-aspect-ratio ratio="16/9">Contenido 16/9</hp-aspect-ratio>
  </div>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div style="width: 100%; max-width: 320px;">
    <hp-aspect-ratio class="demo-aspect-ratio" ratio="16/9"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='800'%3E%3Crect width='1200' height='800' fill='%23fdba74'/%3E%3Ccircle cx='820' cy='300' r='110' fill='%23fff7ed'/%3E%3Cpath d='M0 800 400 260l250 330 180-210 370 420z' fill='%23475569'/%3E%3C/svg%3E" alt="Montañas al amanecer" /></hp-aspect-ratio>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-aspect-ratio class="media" ratio="16/9">
  <img src="/photo.jpg" alt="Montañas al amanecer" />
</hp-aspect-ratio>
```

```css [style.css]
.media {
  overflow: hidden;
  border-radius: 8px;
}

.media > img {
  object-fit: cover;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-aspect-ratio class="overflow-hidden rounded-lg" ratio="16/9">
  <img class="object-cover" src="/photo.jpg" alt="Montañas al amanecer" />
</hp-aspect-ratio>
```

:::

En Tailwind v4, añade `!` a las utilidades de tamaño y visibilidad de la imagen, el video o el iframe: `w-1/2!`, `h-1/2!`, `hidden!`, `dark:hidden!`, `dark:block!`. Sin `!` no tienen efecto, porque las utilidades de v4 viven en una capa CSS y `base.css`, que no usa capas, siempre les gana.

No importes `base.css` dentro de una capa para evitar el `!`: las utilidades ganarían también a las reglas que ocultan contenido en otros componentes. Por ejemplo, un `<hp-tab-panel class="flex">` sin seleccionar quedaría visible.

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/aspect-ratio @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/aspect-ratio @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/aspect-ratio @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/aspect-ratio @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
El componente solo escribe la proporción. Las reglas que lo muestran como bloque y ajustan imágenes, videos e iframes viven en `base.css`. Sin esa hoja de estilos, **la proporción no se aplica**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/aspect-ratio";
```

## Features

- 📐 Cualquier proporción con el formato `"<ancho>/<alto>"`.
- ⚡️ CSS `aspect-ratio` nativo, sin medir el DOM.
- 🛡️ Los valores inválidos vuelven a `1/1`.
- 🎨 Sin estilos visuales (Headless).

## Anatomía

```html
<hp-aspect-ratio></hp-aspect-ratio>
```

## API Reference

### `hp-aspect-ratio`

Contenedor único; su contenido va como hijo directo. Los `img`, `video` e `iframe` que sean hijos directos llenan el contenedor. Si los envuelves en otro elemento (`<picture>`, `<a>`), ajusta tú su tamaño. Una sola clase basta para cambiar el tamaño de un hijo directo; las utilidades de Tailwind v4 necesitan `!`, como se explica en el ejemplo de Tailwind.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                               |
| -------------------- | -------- | ----------- | ----------------------------------------- |
| `ratio`              | `string` | `"1/1"`     | Proporción en formato `"<ancho>/<alto>"`. |

Ambos números deben ser mayores que cero y pueden tener decimales (`2.35/1`). Un valor ausente, mal formado (`16:9`, `16`, `abc`) o con cero (`16/0`) se reemplaza por `1/1`, tanto en la propiedad como en el atributo.

#### Eventos

Este componente no emite eventos.

#### Atributos gestionados automáticamente

- `data-hp-component="aspect-ratio"` - Identifica el componente.
- `style="aspect-ratio: …"` - Sincronizado con `ratio`. El resto de tus estilos inline se conserva. Si reemplazas el atributo `style` completo (`setAttribute("style", …)`), la proporción se pierde hasta que `ratio` cambie o el elemento se vuelva a conectar; modifica propiedades individuales (`element.style.width = "200px"`).

::: tip
`base.css` no define `object-fit`: por defecto el navegador deforma la imagen para llenar el contenedor. Usa `object-fit: cover` para recortarla o `contain` para verla completa.

Si un contenido sin `img`, `video` ni `iframe` es más alto que la proporción, el contenedor crece; añade `overflow: hidden` para recortarlo.
:::

## Accesibilidad

El componente es puramente estructural: no añade `role` ni atributos ARIA y no es interactivo, por lo que no requiere navegación por teclado. La accesibilidad depende del contenido: usa `alt` en las imágenes, `title` en los iframes y subtítulos en los videos.

<style>
.demo-aspect-ratio {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}
.demo-aspect-ratio > img {
  object-fit: cover;
}
</style>
