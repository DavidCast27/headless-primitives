# Callout <span class="hp-badge">Nuevo</span>

`hp-callout` es una región de mensaje inline para información, éxito, advertencia o error. A diferencia de [`hp-toast`](./toast.md), no flota ni desaparece sola: vive en el flujo del documento. Implementa las live regions de WAI-ARIA (`status` y `alert`).

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-callout severity="info" dismissible>Hay una nueva versión disponible.</hp-callout>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-callout class="demo-callout" severity="info" style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe;"><hp-callout-title>Información</hp-callout-title>Hay una nueva versión disponible.</hp-callout>
  <hp-callout class="demo-callout" severity="success" dismissible style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0;">Los cambios se guardaron.</hp-callout>
  <hp-callout class="demo-callout" severity="warning" dismissible style="background: #fffbeb; color: #b45309; border: 1px solid #fde68a;">Tu prueba termina en tres días.<hp-callout-dismiss>Entendido</hp-callout-dismiss></hp-callout>
  <hp-callout class="demo-callout" severity="error" style="background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca;">No se pudo guardar el archivo.</hp-callout>
</div>

<CodeSnippet>
<Flavor only="css">

::: code-group

```html [index.html]
<hp-callout class="callout" severity="success" dismissible>
  <hp-callout-title>Guardado</hp-callout-title>
  Los cambios se guardaron.
</hp-callout>
```

```css [style.css]
.callout {
  padding: 0.75rem 1rem;
  border-radius: 6px;
}

.callout[data-severity="success"] {
  background: #f0fdf4;
  color: #15803d;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-callout class="rounded-md p-4 bg-green-50 text-green-700" severity="success" dismissible>
  Los cambios se guardaron.
</hp-callout>
```

:::

</Flavor>
</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/callout @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/callout @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/callout @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/callout @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
Las reglas que muestran el callout como bloque y lo ocultan al cerrarlo viven en `base.css`. Sin esa hoja de estilos, **el callout sigue visible después de cerrarlo**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/callout";
```

## Features

- ♿️ `role` y `aria-live` gestionados según `severity` y `live`.
- ✕ Botón de cierre automático con `dismissible`, o uno propio con `hp-callout-dismiss`.
- ⌨️ Cierre por teclado con `Enter` y `Space`.
- 🎨 Sin estilos visuales (Headless): se estiliza con `data-severity` y `data-state`.

## Anatomía

```html
<hp-callout>
  <hp-callout-title></hp-callout-title>
  <hp-callout-dismiss></hp-callout-dismiss>
</hp-callout>
```

## API Reference

### `hp-callout`

Contenedor raíz del mensaje.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                                          | Por Defecto | Descripción                                                      |
| -------------------- | --------------------------------------------- | ----------- | ---------------------------------------------------------------- |
| `severity`           | `"info" \| "success" \| "warning" \| "error"` | `"info"`    | Tipo de mensaje. Se refleja en `data-severity`.                  |
| `live`               | `"polite" \| "assertive" \| "off"`            | `"polite"`  | Urgencia del anuncio para tecnologías de asistencia.             |
| `dismissible`        | `boolean`                                     | `false`     | Añade un botón de cierre si no incluyes un `hp-callout-dismiss`. |

#### Eventos

| Evento       | Detalle | Descripción                                   |
| ------------ | ------- | --------------------------------------------- |
| `hp-dismiss` | —       | Se emite cuando el usuario cierra el callout. |

`hp-dismiss` burbujea. Si anidas callouts, comprueba `event.target` para no reaccionar al cierre de uno interior:

```js
callout.addEventListener("hp-dismiss", (event) => {
  if (event.target !== callout) return;
  // ...
});
```

#### Atributos ARIA gestionados automáticamente

| `live`      | `severity`          | `role`   | `aria-live` |
| ----------- | ------------------- | -------- | ----------- |
| `assertive` | `error` / `warning` | `alert`  | `assertive` |
| `assertive` | `info` / `success`  | `status` | `polite`    |
| `polite`    | cualquiera          | `status` | `polite`    |
| `off`       | cualquiera          | ninguno  | `off`       |

Si defines tu propio `role`, se conserva; `aria-live` sigue dependiendo de `live` y `severity`. El componente anota en `data-hp-role` el `role` que asignó él mismo, para distinguirlo del tuyo: no modifiques ese atributo.

- `data-state` - `"open"` | `"closed"`. El elemento no se elimina del DOM: `base.css` oculta `[data-state="closed"]` con `display: none`. Si le asignas otro `display`, oculta tú ese estado. Para reabrirlo, vuelve a asignar `data-state="open"`.

### `hp-callout-title`

Encabezado del mensaje. No asigna un nivel de encabezado; si lo necesitas, coloca un `<h2>`–`<h6>` dentro.

### `hp-callout-dismiss`

Botón de cierre. Solo está activo si el callout es `dismissible`; si no, queda con `data-state="closed"` y sin `tabindex`.

#### Atributos ARIA gestionados automáticamente

- `role="button"` y `tabindex="0"`.
- `aria-label="Dismiss"` - Solo mientras el botón no tenga nombre accesible: sin `aria-label`, `aria-labelledby` ni `title` con valor, y sin contenido que lo nombre (texto o `alt` no oculto). Un símbolo como `×` o una `x` suelta no cuentan como nombre. Para traducirlo, define tu propio `aria-label`. Hazlo también si ocultas el texto con CSS (`display: none` o `visibility: hidden`): el componente lo cuenta como nombre, pero los lectores de pantalla no lo leen.

## Accesibilidad

Adhiere al [patrón WAI-ARIA Alert](https://www.w3.org/WAI/ARIA/apg/patterns/alert/).

- Los lectores de pantalla anuncian los **cambios** en una live region. Un callout presente al cargar la página puede no anunciarse.
- Usa `live="assertive"` solo para mensajes urgentes.
- Al cerrar, el foco no se mueve automáticamente. Si tu flujo lo requiere, muévelo escuchando `hp-dismiss`.
- No dependas solo del color para comunicar la severidad.

### Navegación por teclado

| Tecla             | Acción                                        |
| ----------------- | --------------------------------------------- |
| `Tab`             | Lleva el foco al botón de cierre.             |
| `Enter` / `Space` | Cierra el callout desde `hp-callout-dismiss`. |

<style>
.demo-callout {
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 0.75rem;
}

hp-callout-title {
  font-weight: 600;
}

hp-callout-dismiss {
  margin-left: 0.75rem;
  padding: 0 0.5rem;
}
</style>
