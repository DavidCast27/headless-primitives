# Toggle <span class="hp-badge">Nuevo</span>

El componente `hp-toggle` es un botón presionable con estado on/off — equivalente a un `<button>` con `aria-pressed`. Distinto de [`hp-switch`](/components/switch) (interruptor de setting con `role="switch"`) y de [`hp-toggle-group`](/components/toggle-group) (colección de toggles agrupados). Útil para botones de toolbar (Bold/Italic), filtros activos, o acciones tipo "mostrar contraseña".

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-toggle` usando únicamente `@headless-primitives/utils/base.css`. El click, `aria-pressed`, `data-state="on/off"` y el teclado funcionan completamente.

<div class="hp-demo-card">
  <hp-toggle>Toggle</hp-toggle>
  <hp-toggle pressed>Pressed</hp-toggle>
  <hp-toggle disabled>Disabled</hp-toggle>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="toggle-page-row">
    <hp-toggle class="toggle-page-demo"><b>B</b></hp-toggle>
    <hp-toggle class="toggle-page-demo" pressed><i>I</i></hp-toggle>
    <hp-toggle class="toggle-page-demo"><u>U</u></hp-toggle>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-toggle class="my-toggle">
  <b>B</b>
</hp-toggle>
<script type="module" src="/main.js"></script>
```

```js [main.js]
import "@headless-primitives/toggle";
import "./style.css";
```

```css [style.css]
.my-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s;
}

.my-toggle[data-state="on"] {
  background: #3b82f6;
  border-color: #3b82f6;
  color: #fff;
}

.my-toggle:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: 2px;
}

.my-toggle[aria-disabled="true"] {
  opacity: 0.4;
  cursor: not-allowed;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-toggle
  class="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-200 cursor-pointer transition-colors data-[state=on]:bg-blue-600 data-[state=on]:border-blue-600 data-[state=on]:text-white aria-disabled:opacity-40 aria-disabled:cursor-not-allowed"
>
  <b>B</b>
</hp-toggle>
<script type="module" src="/main.js"></script>
```

```js [main.js]
import "@headless-primitives/toggle";
import "./style.css"; // tu hoja de estilos con Tailwind
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/toggle
```

```bash [npm]
npm install @headless-primitives/toggle
```

```bash [yarn]
yarn add @headless-primitives/toggle
```

```bash [bun]
bun add @headless-primitives/toggle
```

:::

> **Compatibilidad:** `@headless-primitives/toggle-group` 1.1.x o anterior registra su propio `hp-toggle`, así que choca con este paquete: el que se cargue primero se queda con el tag. Si usas ambos, necesitas `toggle-group` 1.2.0 o superior.
>
> `toggle-group` incluye su propia copia del elemento. Con los dos paquetes cargados, se ejecuta la primera copia que se cargue: actualiza `toggle` y `toggle-group` a la vez.

## Features

- ⌨️ Activación por teclado con `Space` y `Enter`.
- ♿️ `role="button"` y `aria-pressed` gestionados automáticamente.
- 🎨 Sin estilos visuales (Headless).
- ⚡️ `data-state="on" | "off"` sincronizado para estilizado CSS.
- 🧱 Base reutilizable para patrones como password toggle, filtros activos o botones de formato.

## Anatomía

```html
<hp-toggle>Texto del botón</hp-toggle>

<script type="module">
  import "@headless-primitives/toggle";
</script>
```

Los ejemplos con imports usan el nombre del paquete, así que necesitan un bundler (por ejemplo Vite).

## Solo o dentro de un grupo

`<hp-toggle>` es un único elemento. El modo depende de si tiene un `<hp-toggle-group>` como ancestro, y se actualiza al moverlo.

|                                | Solo                                  | Dentro de `hp-toggle-group`                       |
| ------------------------------ | ------------------------------------- | ------------------------------------------------- |
| Dueño del estado               | El toggle                             | El grupo (`value`)                                |
| Click                          | `hp-change` y luego `hp-toggle-press` | `hp-toggle-press`; el grupo emite `hp-change`     |
| `Space` / `Enter`              | Igual que el click                    | Los gestiona el grupo (sin `hp-toggle-press`)     |
| `toggle()`                     | Alterna y emite `hp-change`           | Pide el cambio al grupo (emite `hp-toggle-press`) |
| Asignar `pressed`              | Cambia el estado                      | Se ignora: usa `group.value`                      |
| Asignar `disabled` (propiedad) | Deshabilita                           | Deshabilita                                       |
| Asignar `disabled = false`     | Habilita                              | Habilita, salvo que el grupo esté deshabilitado   |
| Rol                            | `button` + `aria-pressed`             | `radio` (`type="single"`) o `button` (`multiple`) |
| `tabindex`                     | `0` (`-1` dentro de `hp-toolbar`)     | Lo asigna el grupo: `0` en un solo toggle         |

Mientras el grupo está deshabilitado, `toggle.disabled` vale `true` en todos sus toggles. Al habilitarlo, solo siguen deshabilitados los que deshabilitaste tú.

Un `<fieldset disabled>` o un [`hp-fieldset`](/components/fieldset#controles-deshabilitados) deshabilitado también deshabilita los toggles que contiene, solos o en un grupo, salvo los de su primera leyenda. En ese caso ni la propiedad ni el atributo `disabled` del toggle cambian, como en un control nativo.

Mientras un toggle está deshabilitado, los clics no llegan a sus listeners de `click` ni a los de los elementos que lo contienen. Solo se ejecutan los listeners de la fase de captura de esos contenedores, y los que se añadieron al propio toggle con captura antes de que el elemento quedara definido (el paquete se cargó después, o el elemento viene de un `<template>` y aún no estaba en el documento).

El contenido del toggle no queda deshabilitado: un checkbox, su etiqueta, un enlace o un botón dentro de él siguen funcionando, sin cambiar el toggle. Esos clics sí llegan a los listeners del toggle y de sus contenedores; comprueba `event.target` si solo esperas los del toggle.

`setPressed(valor)` cambia el estado sin emitir eventos en ambos modos; dentro de un grupo, la siguiente sincronización del grupo lo sobrescribe. Al entrar en un grupo, desde fuera o desde otro grupo, un toggle descarta su estado y toma el de `group.value`; al salir, conserva el estado visible.

Un toggle que se añade a un grupo ya activo queda presionado si `group.value` contiene su `value`, y sin presionar si no, aunque tenga el atributo `pressed` o se haya usado `setPressed()` antes de insertarlo. Lo mismo ocurre cuando cambia su `value`.

`hp-toggle` no envía nada con un formulario por sí solo. Un [`hp-toggle-group` con `name`](/components/toggle-group#formularios) envía los suyos.

## API Reference

### `hp-toggle`

Botón presionable con `role="button"` y estado `aria-pressed`. Activable con click, `Enter` y `Space`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                |
| -------------------- | --------- | ----------- | ---------------------------------------------------------- |
| `pressed`            | `boolean` | `false`     | Estado presionado del toggle (sirve también como inicial). |
| `disabled`           | `boolean` | `false`     | Quita `tabindex`, añade `aria-disabled`.                   |
| `value`              | `string`  | `""`        | Identifica al toggle dentro de un grupo.                   |

#### Métodos

| Método              | Descripción                                                     |
| ------------------- | --------------------------------------------------------------- |
| `toggle()`          | Alterna `pressed` si no está deshabilitado y emite `hp-change`. |
| `setPressed(valor)` | Cambia el estado sin emitir eventos.                            |

#### Eventos

| Evento            | Detalle                | Descripción                                                              |
| ----------------- | ---------------------- | ------------------------------------------------------------------------ |
| `hp-change`       | `{ pressed: boolean }` | Se emite con click, teclado o `toggle()`. Asignar `pressed` no lo emite. |
| `hp-toggle-press` | `{ value: string }`    | Activación del usuario (click o teclado), después de `hp-change`.        |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado si no se especifica.
- `aria-pressed` — Sincronizado con `pressed` (`"true"` / `"false"`).
- `aria-disabled` — Presente con `disabled` o dentro de un fieldset deshabilitado.
- `tabindex="0"` — Valor por defecto cuando no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe; al deshabilitar solo se retira el valor `0`. Dentro de `hp-toolbar` el valor por defecto es `-1`: la toolbar elige su tab stop.
- `data-state` — `"on"` | `"off"`.

## Accesibilidad

Adhiere al patrón WAI-ARIA de [Button con `aria-pressed`](https://www.w3.org/WAI/ARIA/apg/patterns/button/) — un toggle button anuncia su estado presionado al lector de pantalla.

### Navegación por teclado

| Tecla   | Acción                        |
| ------- | ----------------------------- |
| `Space` | Alterna el estado del toggle. |
| `Enter` | Alterna el estado del toggle. |

Mantener la tecla presionada alterna una sola vez.

Un click no cancela la acción por defecto, y las teclas pulsadas en contenido enfocable dentro del toggle se ignoran.

### ¿Cuándo usar `hp-toggle` vs `hp-switch`?

| Caso                                                                     | Usa                               |
| ------------------------------------------------------------------------ | --------------------------------- |
| Activar un setting persistente del sistema (modo oscuro, notificaciones) | `hp-switch`                       |
| Botón de formato (Bold, Italic), filtro activo, "mostrar contraseña"     | `hp-toggle`                       |
| Conjunto de varios toggles relacionados (toolbar, alineación)            | `hp-toggle-group` con `hp-toggle` |

## Ejemplos

### Control programático

```javascript
import "@headless-primitives/toggle";

const t = document.querySelector("hp-toggle");

// Cambiar estado
t.pressed = true;

// Alternar imperativamente
t.toggle();

// Escuchar cambios
t.addEventListener("hp-change", (e) => {
  console.log("Pressed:", e.detail.pressed);
});
```

### Password toggle

```html
<input id="pw" type="password" />
<hp-toggle id="eye" aria-label="Mostrar contraseña">👁</hp-toggle>

<script type="module">
  import "@headless-primitives/toggle";

  const eye = document.getElementById("eye");
  const pw = document.getElementById("pw");
  eye.addEventListener("hp-change", (e) => {
    pw.type = e.detail.pressed ? "text" : "password";
  });
</script>
```
