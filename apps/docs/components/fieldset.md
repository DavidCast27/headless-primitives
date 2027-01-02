# Fieldset <span class="hp-badge">Nuevo</span>

El componente `hp-fieldset` agrupa controles de formulario relacionados con una leyenda accesible, análogo al `<fieldset>/<legend>` nativo. Propaga `disabled` a los controles que contiene (nativos y ARIA), salvo los de la leyenda, y conserva el estado propio de cada uno.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-fieldset id="demo-fieldset">
    <hp-fieldset-legend>Información de contacto</hp-fieldset-legend>
    <div class="demo-fset-body">
      <input type="text" placeholder="Nombre completo" class="demo-fset-input" />
      <input type="email" placeholder="correo@ejemplo.com" class="demo-fset-input" />
      <button class="demo-fset-submit">Enviar</button>
    </div>
  </hp-fieldset>
  <button id="toggle-disabled-btn" class="demo-fset-toggle">Deshabilitar grupo</button>
</div>

<script>
;(function () {
  if (typeof document === "undefined") return;
  const btn = document.getElementById("toggle-disabled-btn");
  const fs = document.getElementById("demo-fieldset");
  if (btn && fs) {
    btn.addEventListener("click", function () {
      fs.disabled = !fs.disabled;
      btn.textContent = fs.disabled ? "Habilitar grupo" : "Deshabilitar grupo";
    });
  }
})();
</script>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-fieldset class="contact-group">
  <hp-fieldset-legend>Información de contacto</hp-fieldset-legend>
  <div class="fields">
    <input type="text" placeholder="Nombre completo" />
    <input type="email" placeholder="correo@ejemplo.com" />
    <button type="submit">Enviar</button>
  </div>
</hp-fieldset>

<button id="toggle">Deshabilitar grupo</button>

<script>
  const btn = document.getElementById("toggle");
  const fs = document.querySelector("hp-fieldset");
  btn.addEventListener("click", () => {
    fs.disabled = !fs.disabled;
    btn.textContent = fs.disabled ? "Habilitar grupo" : "Deshabilitar grupo";
  });
</script>
```

```css [style.css]
.contact-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.fields {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}

hp-fieldset[data-state="disabled"] {
  opacity: 0.5;
  pointer-events: none;
}

/* Los controles de la leyenda siguen habilitados */
hp-fieldset[data-state="disabled"] > hp-fieldset-legend {
  pointer-events: auto;
}

hp-fieldset-legend {
  font-weight: 600;
  font-size: 0.9rem;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-fieldset id="contact-group" class="flex flex-col gap-1 p-4 border border-gray-200 rounded-lg">
  <hp-fieldset-legend class="font-semibold text-sm">Información de contacto</hp-fieldset-legend>
  <div class="flex flex-col gap-2 mt-2">
    <input type="text" placeholder="Nombre completo" class="border rounded px-3 py-2" />
    <input type="email" placeholder="correo@ejemplo.com" class="border rounded px-3 py-2" />
    <button type="submit" class="bg-blue-600 text-white rounded px-4 py-2 hover:bg-blue-700">
      Enviar
    </button>
  </div>
</hp-fieldset>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/fieldset
```

```bash [npm]
npm install @headless-primitives/fieldset
```

```bash [yarn]
yarn add @headless-primitives/fieldset
```

```bash [bun]
bun add @headless-primitives/fieldset
```

:::

## Features

- ♿️ `role="group"`, `aria-disabled` y `aria-labelledby` gestionados automáticamente.
- 🔒 Propagación inteligente de `disabled` a controles nativos e interactivos.
- 🎨 Sin estilos visuales (Headless).
- 🔄 Eventos `hp-disable` / `hp-enable` en cada transición de estado.

## Anatomía

```html
<hp-fieldset>
  <hp-fieldset-legend></hp-fieldset-legend>
  <!-- controles de formulario -->
</hp-fieldset>
```

## API Reference

### `hp-fieldset`

Contenedor raíz con `role="group"` y propagación de `disabled`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                                |
| -------------------- | --------- | ----------- | -------------------------------------------------------------------------- |
| `disabled`           | `boolean` | `false`     | Propaga `disabled` a controles nativos y `aria-disabled` a controles ARIA. |

#### Propiedades de solo lectura

| Propiedad | Tipo     | Descripción                   |
| --------- | -------- | ----------------------------- |
| `baseId`  | `string` | Prefijo único para IDs hijos. |

#### Eventos

| Evento       | Detalle | Descripción                                        |
| ------------ | ------- | -------------------------------------------------- |
| `hp-disable` | —       | Cuando `disabled` transiciona de `false` a `true`. |
| `hp-enable`  | —       | Cuando `disabled` transiciona de `true` a `false`. |

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Asignado si no se especifica.
- `aria-disabled` — Sincronizado con `disabled`.
- `data-state` — `"disabled"` | `"enabled"`.
- `aria-labelledby` — Apunta a la primera `hp-fieldset-legend` si no se especifica, y cambia cuando esa leyenda se quita o se reemplaza. También reemplaza una referencia a un `id` con la forma de los que genera la librería.

### `hp-fieldset-legend`

Leyenda accesible del grupo.

#### Atributos gestionados automáticamente

- `id` — Se asigna `{baseId}-legend` si no se especifica. Un `id` tuyo con la forma de los que genera la librería, que es `hp-` seguido de un UUID, como el que devuelve `uid()`, se reemplaza.
- `aria-disabled="false"` — Asignado si no se especifica. Evita que los lectores de pantalla anuncien como deshabilitados los controles de la leyenda.

## Controles deshabilitados

Un `hp-fieldset` deshabilita:

- Los controles nativos: `input`, `select`, `textarea` y `button`. Cada uno recibe el atributo `disabled`.
- Estos componentes, que leen el estado del fieldset. Su propiedad `disabled` no cambia:
  - `hp-button`
  - `hp-checkbox`
  - `hp-color-picker`
  - `hp-pin-input`
  - `hp-radio-group`
  - `hp-select`
  - `hp-slider`
  - `hp-switch`
  - `hp-toggle`, también dentro de un `hp-toggle-group`

Los elementos con un rol ARIA de control, como `<div role="checkbox">`, solo reciben `aria-disabled`: [su código tiene que comprobarlo](#diferencias-con-fieldset).

Para todos sigue estas reglas de `<fieldset>`:

- Un control con su propio `disabled` sigue deshabilitado cuando se habilita el fieldset, también con fieldsets anidados.
- Un control que se añade mientras el fieldset está deshabilitado queda deshabilitado. Uno que se mueve fuera queda habilitado.
- Si cambias `disabled` o `aria-disabled` en un control mientras el fieldset está deshabilitado, el cambio tiene efecto cuando se habilita.

### La primera leyenda

Como en HTML, los controles de la primera leyenda siguen habilitados y el formulario los envía. Sirve, por ejemplo, para poner en la leyenda el checkbox que habilita el grupo. La leyenda puede ser un `hp-fieldset-legend` o un `<legend>`, y debe ser hija directa del fieldset. Usa `hp-fieldset-legend`: dentro de un `<legend>`, un lector de pantalla puede anunciar esos controles como deshabilitados.

### Diferencias con `<fieldset>`

`hp-fieldset` escribe `disabled` en cada control nativo y `aria-disabled` en cada control ARIA. Por eso:

- Mientras el fieldset está deshabilitado, `input.disabled` es `true` aunque el control no tenga su propio `disabled`. No lo uses para saber o invertir el estado propio del control.
- Los controles que se añaden, se mueven o se cambian mientras el fieldset está deshabilitado se actualizan en una microtarea, justo después del código que hizo el cambio. Un `new FormData(form)` en ese mismo código todavía ve el estado anterior.
- Un elemento que solo recibe `aria-disabled` se anuncia como deshabilitado, pero sigue funcionando si su código no lo comprueba. Usa también su propio `disabled`, si lo tiene.
- Un componente que no está en la lista y no contiene ninguno de esos controles no se deshabilita con el fieldset. Usa su propio `disabled`.
- No uses un `MutationObserver` propio para mantener habilitado un control dentro de un fieldset deshabilitado. El fieldset lo vuelve a deshabilitar, los dos se responden sin fin y la página deja de responder.
- Si clonas un solo control de un fieldset deshabilitado y pones la copia fuera de él, la copia sigue deshabilitada. Clonar el fieldset completo funciona, salvo con un `hp-radio-group` dentro: los radios de la copia siguen deshabilitados al habilitarla.
- Si extiendes `HeadlessFieldset` con otra etiqueta, define el elemento antes de añadir su contenido. Si se define después, los componentes de la lista que ya estaban dentro no siguen su estado, y el formulario envía los que tienen un valor.

## Accesibilidad

Adhiere al patrón WAI-ARIA `group`. Con `disabled`, el fieldset tiene `aria-disabled="true"` y los lectores de pantalla anuncian como deshabilitados los controles que contiene, salvo los de `hp-fieldset-legend`.
