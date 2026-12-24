# Visually Hidden <span class="hp-badge">Nuevo</span>

El componente `hp-visually-hidden` oculta contenido visualmente pero lo mantiene disponible para lectores de pantalla. Es el equivalente en custom element a las clases `.sr-only` de Tailwind o `.visually-hidden` de Bootstrap.

## Demostración

### Sin estilos (solo base.css)

El botón muestra solo un icono. El texto "Cerrar" no se ve, pero es el nombre accesible del botón.

<div class="hp-demo-card">
  <button type="button"><span aria-hidden="true">✕</span><hp-visually-hidden>Cerrar</hp-visually-hidden></button>
</div>

### Con estilos personalizados

Los estilos se aplican al elemento que contiene el texto oculto, no a `hp-visually-hidden`.

<div class="hp-demo-card">
  <button type="button" class="demo-icon-btn"><span aria-hidden="true">🔍</span><hp-visually-hidden>Buscar</hp-visually-hidden></button>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<button type="button" class="icon-btn">
  <span aria-hidden="true">🔍</span>
  <hp-visually-hidden>Buscar</hp-visually-hidden>
</button>
```

```css [style.css]
.icon-btn {
  width: 40px;
  height: 40px;
  border: 1px solid #ddd;
  border-radius: 8px;
  cursor: pointer;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<button type="button" class="h-10 w-10 rounded-lg border border-gray-200">
  <span aria-hidden="true">🔍</span>
  <hp-visually-hidden>Buscar</hp-visually-hidden>
</button>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/visually-hidden @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/visually-hidden @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/visually-hidden @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/visually-hidden @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
El componente no aplica estilos por sí mismo: las reglas que ocultan el contenido viven en `base.css`. Sin esa hoja de estilos, **el contenido se muestra en pantalla**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/visually-hidden";
```

## Features

- ♿️ El contenido permanece en el árbol de accesibilidad.
- 🎨 Ocultamiento solo mediante CSS estructural, sin estilos inline.
- 🧩 Sin estado, sin eventos y sin interacción.

## Anatomía

```html
<hp-visually-hidden></hp-visually-hidden>
```

## API Reference

### `hp-visually-hidden`

Envuelve el contenido que solo deben percibir las tecnologías de asistencia. No tiene atributos, propiedades ni eventos propios.

#### Atributos ARIA gestionados automáticamente

Ninguno. El componente no añade `role` ni `aria-*`, así que el contenido se lee como parte de su contexto. Los atributos que añadas (por ejemplo `role="status"` o `aria-live`) se conservan.

## Accesibilidad

- No uses `aria-hidden`, `hidden` ni `display: none` junto a este componente: también ocultarían el contenido a los lectores de pantalla.
- Marca los iconos decorativos que lo acompañan con `aria-hidden="true"`.
- No pongas elementos enfocables (enlaces, botones, inputs) dentro: recibirían el foco sin ser visibles.

### Navegación por teclado

El componente no es interactivo y no gestiona ninguna tecla.

<style>
.demo-icon-btn {
  width: 40px;
  height: 40px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  color: var(--vp-c-text-1);
  cursor: pointer;
}
</style>
