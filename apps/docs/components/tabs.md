# Tabs <span class="hp-badge">Nuevo</span>

El componente `hp-tabs` implementa el patrón [WAI-ARIA Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), permitiendo organizar contenido en pestañas accesibles con navegación por teclado completa y gestión automática de `aria-selected`.

## Demostración

### Sin estilos (solo base.css)

Así se ven las tabs usando únicamente `@headless-primitives/utils/base.css`. La navegación por teclado, `aria-selected` y la visibilidad de paneles funcionan completamente.

<div class="hp-demo-card">
  <hp-tabs value="a">
    <hp-tab-list>
      <hp-tab value="a">Tab A</hp-tab>
      <hp-tab value="b">Tab B</hp-tab>
      <hp-tab value="c" disabled>Disabled</hp-tab>
    </hp-tab-list>
    <hp-tab-panel value="a"><p>Contenido del panel A.</p></hp-tab-panel>
    <hp-tab-panel value="b"><p>Contenido del panel B.</p></hp-tab-panel>
    <hp-tab-panel value="c"><p>Contenido del panel C.</p></hp-tab-panel>
  </hp-tabs>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-tabs value="profile">
    <hp-tab-list class="demo-tab-list">
      <hp-tab value="profile" class="demo-tab-trigger">Perfil</hp-tab>
      <hp-tab value="settings" class="demo-tab-trigger">Ajustes</hp-tab>
      <hp-tab value="notifications" class="demo-tab-trigger">Notificaciones</hp-tab>
    </hp-tab-list>
    <hp-tab-panel value="profile" class="demo-tab-panel"><p>Gestiona tu información de perfil y datos personales.</p></hp-tab-panel>
    <hp-tab-panel value="settings" class="demo-tab-panel"><p>Configura las preferencias de tu aplicación.</p></hp-tab-panel>
    <hp-tab-panel value="notifications" class="demo-tab-panel"><p>Controla cómo y cuándo recibes notificaciones.</p></hp-tab-panel>
  </hp-tabs>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-tabs value="tab1" class="tabs">
  <hp-tab-list class="tab-list">
    <hp-tab value="tab1" class="tab">Tab 1</hp-tab>
    <hp-tab value="tab2" class="tab">Tab 2</hp-tab>
    <hp-tab value="tab3" class="tab">Tab 3</hp-tab>
  </hp-tab-list>
  <hp-tab-panel value="tab1" class="panel">
    <p>Contenido del Tab 1</p>
  </hp-tab-panel>
  <hp-tab-panel value="tab2" class="panel">
    <p>Contenido del Tab 2</p>
  </hp-tab-panel>
  <hp-tab-panel value="tab3" class="panel">
    <p>Contenido del Tab 3</p>
  </hp-tab-panel>
</hp-tabs>
```

```css [style.css]
.tab-list {
  display: flex;
  border-bottom: 2px solid #e2e8f0;
}

.tab {
  padding: 10px 20px;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: #64748b;
  transition: color 0.2s;
}

.tab:hover {
  color: #1e293b;
}

.tab[aria-selected="true"] {
  color: #3b82f6;
  border-bottom-color: #3b82f6;
}

.tab:focus-visible {
  outline: 2px solid #3b82f6;
  outline-offset: -2px;
  border-radius: 4px;
}

.tab[disabled] {
  opacity: 0.5;
  cursor: not-allowed;
}

.panel {
  padding: 16px;
  border: 1px solid #e2e8f0;
  border-top: none;
  border-radius: 0 0 8px 8px;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-tabs value="tab1">
  <hp-tab-list class="flex border-b-2 border-gray-200">
    <hp-tab
      value="tab1"
      class="px-5 py-2.5 border-b-2 border-transparent -mb-0.5 cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&[aria-selected=true]]:text-blue-600 [&[aria-selected=true]]:border-blue-600 [&[disabled]]:opacity-50 [&[disabled]]:cursor-not-allowed"
    >
      Tab 1
    </hp-tab>
    <hp-tab
      value="tab2"
      class="px-5 py-2.5 border-b-2 border-transparent -mb-0.5 cursor-pointer text-sm font-medium text-gray-500 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 [&[aria-selected=true]]:text-blue-600 [&[aria-selected=true]]:border-blue-600 [&[disabled]]:opacity-50 [&[disabled]]:cursor-not-allowed"
    >
      Tab 2
    </hp-tab>
  </hp-tab-list>
  <hp-tab-panel
    value="tab1"
    class="p-4 border border-t-0 border-gray-200 rounded-b-lg [&[data-state=unselected]]:hidden"
  >
    <p class="m-0 text-gray-600">Contenido del Tab 1</p>
  </hp-tab-panel>
  <hp-tab-panel
    value="tab2"
    class="p-4 border border-t-0 border-gray-200 rounded-b-lg [&[data-state=unselected]]:hidden"
  >
    <p class="m-0 text-gray-600">Contenido del Tab 2</p>
  </hp-tab-panel>
</hp-tabs>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/tabs
```

```bash [npm]
npm install @headless-primitives/tabs
```

```bash [yarn]
yarn add @headless-primitives/tabs
```

```bash [bun]
bun add @headless-primitives/tabs
```

:::

## Features

- ⌨️ Navegación completa por teclado (flechas, Home, End).
- ♿️ Roles `tablist`, `tab` y `tabpanel` gestionados automáticamente.
- 🎨 Sin estilos visuales (Headless) — tú decides el diseño.
- ⚡️ Activación por valor (`value`) para control declarativo y programático.
- 🚫 Soporte para pestañas deshabilitadas individualmente.

## Anatomía

```html
<hp-tabs>
  <hp-tab-list>
    <hp-tab></hp-tab>
  </hp-tab-list>
  <hp-tab-panel></hp-tab-panel>
</hp-tabs>
```

## API Reference

### `hp-tabs`

Elemento raíz que coordina el estado entre tabs y panels.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto                | Descripción                 |
| -------------------- | -------- | -------------------------- | --------------------------- |
| `value`              | `string` | primera pestaña habilitada | Valor de la pestaña activa. |

Sin `value`, se activa la primera pestaña que no tiene `disabled`. Es lo mismo si nunca lo asignas, si está vacío o si lo borras con `null`, `undefined`, `""` o quitando el atributo, y no emite `hp-change`. Mientras todas las pestañas están deshabilitadas no se activa ninguna.

Un `value` que no corresponde a ninguna pestaña se conserva, y no se muestra ningún panel. Si más tarde añades una pestaña con ese `value`, se activa. Lo mismo pasa si eliminas la pestaña activa: `value` no cambia y no se emite `hp-change`, así que asigna otro `value` si quieres mostrar otro panel.

#### Eventos

| Evento      | Detalle             | Descripción                                 |
| ----------- | ------------------- | ------------------------------------------- |
| `hp-change` | `{ value: string }` | Se dispara cuando cambia la pestaña activa. |

#### Métodos

| Método                   | Descripción                                            |
| ------------------------ | ------------------------------------------------------ |
| `activateByValue(value)` | Activa la pestaña con el valor dado programáticamente. |

### `hp-tab-list`

Contenedor de los triggers. Gestiona la navegación por teclado.

#### Atributos ARIA gestionados automáticamente

- `role="tablist"` — Asignado automáticamente.

### `hp-tab`

Trigger individual de una pestaña.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                        |
| -------------------- | --------- | ----------- | ---------------------------------- |
| `value`              | `string`  | —           | Identificador único de la pestaña. |
| `disabled`           | `boolean` | `false`     | Deshabilita la pestaña.            |

#### Atributos ARIA gestionados automáticamente

- `role="tab"` — Asignado automáticamente.
- `aria-selected` — `"true"` / `"false"` según estado activo.
- `aria-disabled` — Sincronizado con `disabled`.
- `tabindex` — `"0"` en la pestaña por la que entra `Tab` y `"-1"` en las demás. Consulta [Dónde entra `Tab`](#donde-entra-tab).
- `aria-controls` — `id` del `hp-tab-panel` que tiene el mismo `value`. Solo está presente cuando ese panel existe.
- `id` — Se genera uno cuando no escribes el tuyo.
- `data-state` — `"selected"` / `"unselected"`.

### `hp-tab-panel`

Panel de contenido asociado a una pestaña por `value`.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                          |
| -------------------- | -------- | ----------- | ---------------------------------------------------- |
| `value`              | `string` | —           | Debe coincidir con el `value` del `hp-tab` asociado. |

#### Atributos ARIA gestionados automáticamente

- `role="tabpanel"` — Asignado automáticamente.
- `tabindex="0"` — Siempre focusable.
- `data-state` — `"selected"` / `"unselected"` (para estilizado CSS).
- `aria-hidden` — `"true"` cuando no está seleccionado.
- `aria-labelledby` — `id` del `hp-tab` que tiene el mismo `value`. Solo está presente cuando esa pestaña existe.
- `id` — Se genera uno cuando no escribes el tuyo.
- `data-hp-panel` — Presente siempre (usado por `base.css`).

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/).

### Navegación por teclado

| Tecla                   | Acción                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------- |
| `ArrowLeft`             | Pestaña anterior o, con texto de derecha a izquierda, la siguiente (con wrap circular). |
| `ArrowRight`            | Pestaña siguiente o, con texto de derecha a izquierda, la anterior (con wrap circular). |
| `ArrowUp` / `ArrowDown` | Pestaña anterior / siguiente (con wrap circular).                                       |
| `Home`                  | Primera pestaña.                                                                        |
| `End`                   | Última pestaña.                                                                         |
| `Enter` / `Space`       | Activa la pestaña con foco, si no lo está.                                              |
| `Tab`                   | Sale del tablist al siguiente elemento enfocable.                                       |

Las flechas, `Home` y `End` mueven el foco y activan la pestaña a la que llegan. Omiten las pestañas deshabilitadas, ocultas o `inert`, y cuentan desde la pestaña con foco, que puede no ser la activa: por ejemplo, si la página cambia `value` mientras el usuario está en la lista.

Las teclas con `Alt`, `Ctrl` o `Meta` quedan para el navegador, y las de un campo de texto dentro de una pestaña, para el campo.

### Dónde entra `Tab`

Cada `hp-tab-list` tiene una sola parada de `Tab` mientras alguna de sus pestañas se pueda usar. Es la pestaña activa. Si está deshabilitada u oculta, o si ninguna corresponde a `value`, es la última que tuvo el foco o, si no hay, la primera que se pueda usar. `value` no cambia hasta que el usuario elige una.

Si la pestaña con foco se elimina, se oculta o se deshabilita, el foco pasa a la siguiente que se pueda usar o, si no hay, a la anterior. Esa pestaña recibe el foco pero no se activa, porque el usuario no la eligió: puede activarla con `Enter` o `Space`. Si la página vuelve a crear las pestañas, el foco pasa a la nueva que tiene el mismo `value`.

### Relación entre pestaña y panel

Cada `hp-tab` se asocia con el `hp-tab-panel` que tiene el mismo `value` dentro del mismo `hp-tabs`. La pestaña nombra al panel con `aria-controls` y el panel nombra a la pestaña con `aria-labelledby`.

- **Tu `id` se respeta.** Si escribes un `id` en una pestaña o en un panel, las referencias usan ese `id` y el componente lo conserva. Si lo cambias o lo quitas más tarde, las referencias se actualizan. La única excepción es un `id` o una referencia con la forma de los que genera la librería, que es `hp-` seguido de un UUID, con o sin el nombre de una parte en medio (`hp-dialog-title-…`): si no se generó para ese elemento (una copia, marcado serializado o renderizado en el servidor), el componente reemplaza el `id`, y quita una referencia con esa forma cuando el elemento no tiene pareja.
- **El `id` generado no forma parte de la API.** Una pestaña o un panel sin `id` recibe uno generado. No dependas de su formato: si necesitas un `id` estable, escribe el tuyo.
- **Sin pareja no hay referencia.** Una pestaña sin panel no tiene `aria-controls`, y un panel sin pestaña no tiene `aria-labelledby`.
- **Las referencias siguen los cambios.** Se actualizan cuando añades, quitas o mueves pestañas y paneles, y cuando cambias su `value`.
- **Referencias escritas por ti.** Un `aria-controls` o un `aria-labelledby` que escribas se conserva solo mientras el elemento no tiene pareja. Cuando aparece la pareja, el componente lo reemplaza. Si la pareja desaparece después, el componente quita el atributo y no restaura tu valor.

```html
<hp-tabs value="perfil">
  <hp-tab-list>
    <hp-tab value="perfil" id="pestana-perfil">Perfil</hp-tab>
  </hp-tab-list>
  <!-- La pestaña recibe aria-controls="panel-perfil" y el panel aria-labelledby="pestana-perfil" -->
  <hp-tab-panel value="perfil" id="panel-perfil">Contenido</hp-tab-panel>
</hp-tabs>
```

## Ejemplos

### Control Programático

```javascript
const tabs = document.querySelector("hp-tabs");

// Activar una pestaña
tabs.activateByValue("settings");

// Escuchar cambios
tabs.addEventListener("hp-change", (e) => {
  console.log("Pestaña activa:", e.detail.value);
});
```

### Pestaña Deshabilitada

```html
<hp-tabs value="tab1">
  <hp-tab-list>
    <hp-tab value="tab1">Activa</hp-tab>
    <hp-tab value="tab2" disabled>Deshabilitada</hp-tab>
    <hp-tab value="tab3">Otra</hp-tab>
  </hp-tab-list>
  <hp-tab-panel value="tab1"><p>Panel 1</p></hp-tab-panel>
  <hp-tab-panel value="tab2"><p>Panel 2</p></hp-tab-panel>
  <hp-tab-panel value="tab3"><p>Panel 3</p></hp-tab-panel>
</hp-tabs>
```
