# Aspect Ratio <span class="hp-badge">Nuevo</span>

El componente `hp-aspect-ratio` es un primitivo estructural que mantiene su contenido (imágenes, videos o iframes) en una proporción fija como `16/9`, `4/3` o `1/1`. Usa la propiedad CSS `aspect-ratio`, sin cálculos en JavaScript.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <div style="max-width: 240px;">
    <hp-aspect-ratio ratio="16/9">Contenido 16/9</hp-aspect-ratio>
  </div>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div style="max-width: 320px;">
    <hp-aspect-ratio class="demo-aspect-ratio" ratio="16/9"><div class="demo-aspect-ratio-content">16/9</div></hp-aspect-ratio>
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
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-aspect-ratio class="block overflow-hidden rounded-lg" ratio="16/9">
  <img class="block h-full w-full object-cover" src="/photo.jpg" alt="Montañas al amanecer" />
</hp-aspect-ratio>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/aspect-ratio
```

```bash [npm]
npm install @headless-primitives/aspect-ratio
```

```bash [yarn]
yarn add @headless-primitives/aspect-ratio
```

```bash [bun]
bun add @headless-primitives/aspect-ratio
```

:::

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

Contenedor único; su contenido va como hijo directo.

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
El elemento necesita `display: block` (incluido en `base.css`). Si el contenido es más alto que la proporción, CSS hace crecer el contenedor; añade `overflow: hidden` para evitarlo.
:::

## Accesibilidad

El componente es puramente estructural: no añade `role` ni atributos ARIA y no es interactivo, por lo que no requiere navegación por teclado. La accesibilidad depende del contenido: usa `alt` en las imágenes, `title` en los iframes y subtítulos en los videos.

<style>
hp-aspect-ratio {
  display: block;
}
.demo-aspect-ratio {
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
}
.demo-aspect-ratio-content {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
</style>
