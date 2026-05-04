# Toggle Group <span class="hp-badge">Nuevo</span>

El componente `hp-toggle-group` permite seleccionar una o múltiples opciones de un conjunto con interacción de tipo "presionar". Soporta modo `single` y `multiple`, orientación y roving tabindex.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-toggle-group` usando únicamente `@headless-primitives/utils/base.css`. La selección, el estado `data-state="on/off"` y el teclado funcionan completamente.

<div class="hp-demo-card">
  <hp-toggle-group value="a">
    <hp-toggle-item value="a">Toggle A</hp-toggle-item>
    <hp-toggle-item value="b">Toggle B</hp-toggle-item>
  </hp-toggle-group>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div style="display: flex; flex-direction: column; gap: 1.5rem;">
    <div>
      <p style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; color: var(--vp-c-text-2); margin-bottom: 0.5rem;">Single</p>
      <hp-toggle-group value="center" class="demo-tg">
        <hp-toggle-item value="left" class="demo-toggle">Left</hp-toggle-item>
        <hp-toggle-item value="center" class="demo-toggle">Center</hp-toggle-item>
        <hp-toggle-item value="right" class="demo-toggle">Right</hp-toggle-item>
      </hp-toggle-group>
    </div>
    <div>
      <p style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; color: var(--vp-c-text-2); margin-bottom: 0.5rem;">Multiple</p>
      <hp-toggle-group type="multiple" value="bold" class="demo-tg">
        <hp-toggle-item value="bold" class="demo-toggle"><b>B</b></hp-toggle-item>
        <hp-toggle-item value="italic" class="demo-toggle"><i>I</i></hp-toggle-item>
        <hp-toggle-item value="underline" class="demo-toggle"><u>U</u></hp-toggle-item>
      </hp-toggle-group>
    </div>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<!-- Single mode -->
<hp-toggle-group value="center" type="single">
  <hp-toggle-item value="left" class="my-toggle">Left</hp-toggle-item>
  <hp-toggle-item value="center" class="my-toggle">Center</hp-toggle-item>
  <hp-toggle-item value="right" class="my-toggle">Right</hp-toggle-item>
</hp-toggle-group>

<!-- Multiple mode -->
<hp-toggle-group type="multiple" value="bold,italic">
  <hp-toggle-item value="bold" class="my-toggle">B</hp-toggle-item>
  <hp-toggle-item value="italic" class="my-toggle">I</hp-toggle-item>
  <hp-toggle-item value="underline" class="my-toggle">U</hp-toggle-item>
</hp-toggle-group>
```

```css [style.css]
hp-toggle-group {
  display: inline-flex;
  gap: 0;
}
.my-toggle {
  padding: 6px 12px;
  border: 1px solid #e5e7eb;
  cursor: pointer;
}
.my-toggle[data-state="on"] {
  background: #3b82f6;
  color: #fff;
  border-color: #3b82f6;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-toggle-group
  value="center"
  class="inline-flex rounded-md border border-gray-200 overflow-hidden"
>
  <hp-toggle-item
    value="left"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Left</hp-toggle-item
  >
  <hp-toggle-item
    value="center"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Center</hp-toggle-item
  >
  <hp-toggle-item
    value="right"
    class="px-3 py-1.5 text-sm cursor-pointer data-[state=on]:bg-blue-600 data-[state=on]:text-white"
    >Right</hp-toggle-item
  >
</hp-toggle-group>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/toggle-group
```

```bash [npm]
npm install @headless-primitives/toggle-group
```

```bash [yarn]
yarn add @headless-primitives/toggle-group
```

```bash [bun]
bun add @headless-primitives/toggle-group
```

:::

## Features

- ⌨️ Flechas (según orientación), `Home`, `End`, `Enter`/`Space`.
- ♿️ `role="group"`, `role="button"`, `aria-pressed`, `aria-orientation` automáticos.
- 🎨 Sin estilos visuales (Headless).
- 🔀 Modo `single` (exclusivo) o `multiple`.
- 📐 Orientación configurable (`horizontal` / `vertical`).

## Anatomía

```html
<hp-toggle-group>
  <hp-toggle-item value="opt1"></hp-toggle-item>
  <hp-toggle-item value="opt2"></hp-toggle-item>
</hp-toggle-group>
```

## API Reference

### `hp-toggle-group`

Contenedor raíz con gestión de selección.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto    | Descripción                    |
| -------------------- | ------------------------------ | -------------- | ------------------------------ |
| `type`               | `"single"` \| `"multiple"`     | `"single"`     | Modo de selección.             |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"horizontal"` | Orientación del grupo.         |
| `disabled`           | `boolean`                      | `false`        | Deshabilita todo el grupo.     |
| `required`           | `boolean`                      | `false`        | Marca el grupo como requerido. |

#### Propiedades

| Propiedad | Tipo       | Descripción                     |
| --------- | ---------- | ------------------------------- |
| `value`   | `string[]` | Array de valores seleccionados. |

#### Eventos

| Evento      | Detalle               | Descripción                 |
| ----------- | --------------------- | --------------------------- |
| `hp-change` | `{ value: string[] }` | Cuando cambia la selección. |

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Asignado si no se especifica.
- `aria-orientation` — Sincronizado con `orientation`.
- `aria-required` — Presente cuando `required` es `true`.

### `hp-toggle-item`

Toggle individual dentro del grupo. Para un toggle suelto sin grupo, usa el paquete [`@headless-primitives/toggle`](/components/toggle).

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `value`              | `string`  | `""`        | Valor único del toggle. |
| `disabled`           | `boolean` | `false`     | Deshabilita el toggle.  |

#### Propiedades de solo lectura

| Propiedad | Tipo      | Descripción                   |
| --------- | --------- | ----------------------------- |
| `pressed` | `boolean` | Si el toggle está presionado. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `aria-pressed` — `"true"` | `"false"`.
- `aria-disabled` — Sincronizado con `disabled`.
- `data-state` — `"on"` | `"off"`.
- `tabindex` — `0` para el presionado, `-1` para los demás (roving).

## Accesibilidad

Implementa roving tabindex y gestión de foco según orientación.

### Navegación por teclado

| Tecla                                              | Acción                                 |
| -------------------------------------------------- | -------------------------------------- |
| `ArrowRight` (horizontal) / `ArrowDown` (vertical) | Siguiente toggle.                      |
| `ArrowLeft` (horizontal) / `ArrowUp` (vertical)    | Toggle anterior.                       |
| `Home`                                             | Primer toggle.                         |
| `End`                                              | Último toggle.                         |
| `Enter` / `Space`                                  | Alterna el estado del toggle con foco. |

<style>
hp-toggle-group,
hp-toggle-item {
  display: inline-flex;
}
.demo-tg {
  display: inline-flex;
  gap: 0;
  border-radius: 6px;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
}
.demo-toggle {
  padding: 0.4rem 0.8rem;
  font-size: 0.85rem;
  cursor: pointer;
  border: none;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  border-right: 1px solid var(--vp-c-divider);
  transition: all 0.15s;
}
.demo-toggle:last-child { border-right: none; }
.demo-toggle[data-state="on"] {
  background: var(--vp-c-brand-1);
  color: #fff;
}
.demo-toggle:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: -2px;
}
.demo-toggle[aria-disabled="true"] { opacity: 0.4; cursor: not-allowed; }
</style>
