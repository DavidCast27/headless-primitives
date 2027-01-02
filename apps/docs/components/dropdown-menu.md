# Dropdown Menu <span class="hp-badge">Nuevo</span>

El componente `hp-dropdown-menu` muestra un menú de acciones al hacer clic en un trigger. Implementa el patrón [WAI-ARIA Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/) con un panel anclado al trigger, foco real en los items, búsqueda por tecleo y separadores.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-dropdown-menu` usando únicamente `@headless-primitives/utils/base.css`. El trigger, navegación por teclado y visibilidad funcionan completamente.

> El fondo y el borde del panel los añade esta documentación para que la demo sea legible: `base.css` lo deja transparente.

<div class="hp-demo-card">
  <hp-dropdown-menu>
    <hp-dropdown-menu-trigger><button>Opciones (sin estilos)</button></hp-dropdown-menu-trigger>
    <hp-dropdown-menu-content>
      <hp-dropdown-menu-item value="1">Opción 1</hp-dropdown-menu-item>
      <hp-dropdown-menu-item value="2">Opción 2</hp-dropdown-menu-item>
    </hp-dropdown-menu-content>
  </hp-dropdown-menu>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-dropdown-menu class="demo-dropdown-menu">
    <hp-dropdown-menu-trigger class="demo-dm-trigger">Opciones ▼</hp-dropdown-menu-trigger>
    <hp-dropdown-menu-content class="demo-dm-content">
      <hp-dropdown-menu-label>Cuenta</hp-dropdown-menu-label>
      <hp-dropdown-menu-item value="profile">👤 Perfil</hp-dropdown-menu-item>
      <hp-dropdown-menu-item value="settings">⚙️ Ajustes</hp-dropdown-menu-item>
      <hp-dropdown-menu-separator></hp-dropdown-menu-separator>
      <hp-dropdown-menu-item value="logout">🚪 Cerrar sesión</hp-dropdown-menu-item>
    </hp-dropdown-menu-content>
  </hp-dropdown-menu>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-dropdown-menu>
  <hp-dropdown-menu-trigger class="trigger">Opciones ▼</hp-dropdown-menu-trigger>
  <hp-dropdown-menu-content class="content">
    <hp-dropdown-menu-item value="profile">Perfil</hp-dropdown-menu-item>
    <hp-dropdown-menu-item value="settings">Ajustes</hp-dropdown-menu-item>
    <hp-dropdown-menu-separator></hp-dropdown-menu-separator>
    <hp-dropdown-menu-item value="logout">Cerrar sesión</hp-dropdown-menu-item>
  </hp-dropdown-menu-content>
</hp-dropdown-menu>
```

```css [style.css]
hp-dropdown-menu-content[data-state="closed"] {
  display: none;
}
hp-dropdown-menu-content[data-state="open"] {
  position: absolute;
  min-width: 160px;
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  padding: 4px 0;
  z-index: 50;
}
hp-dropdown-menu-item {
  padding: 6px 12px;
  cursor: pointer;
}
hp-dropdown-menu-item:hover {
  background: #f3f4f6;
}
hp-dropdown-menu-separator {
  height: 1px;
  background: #e5e7eb;
  margin: 4px 0;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-dropdown-menu>
  <hp-dropdown-menu-trigger class="px-4 py-2 border rounded-md cursor-pointer"
    >Opciones ▼</hp-dropdown-menu-trigger
  >
  <hp-dropdown-menu-content
    class="absolute z-50 min-w-[160px] bg-white border rounded-md shadow-lg py-1 data-[state=closed]:hidden"
  >
    <hp-dropdown-menu-item value="profile" class="px-3 py-1.5 cursor-pointer hover:bg-gray-100"
      >Perfil</hp-dropdown-menu-item
    >
    <hp-dropdown-menu-item value="settings" class="px-3 py-1.5 cursor-pointer hover:bg-gray-100"
      >Ajustes</hp-dropdown-menu-item
    >
  </hp-dropdown-menu-content>
</hp-dropdown-menu>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/dropdown-menu
```

```bash [npm]
npm install @headless-primitives/dropdown-menu
```

```bash [yarn]
yarn add @headless-primitives/dropdown-menu
```

```bash [bun]
bun add @headless-primitives/dropdown-menu
```

:::

## Features

- ⌨️ `Enter`/`Space`, flechas, `Home`, `End`, `Escape`, `Tab` y búsqueda por tecleo.
- ♿️ `role="button"` + `aria-haspopup="menu"` en trigger, `role="menu"` + `role="menuitem"` automáticos.
- 🎨 Sin estilos visuales (Headless) — el panel se coloca debajo del trigger, o encima si no cabe, y respeta RTL.
- 📏 Separadores y labels de sección disponibles.
- 🔒 Items deshabilitables individualmente.

## Anatomía

```html
<hp-dropdown-menu>
  <hp-dropdown-menu-trigger></hp-dropdown-menu-trigger>
  <hp-dropdown-menu-content>
    <hp-dropdown-menu-label></hp-dropdown-menu-label>
    <hp-dropdown-menu-item value="action1"></hp-dropdown-menu-item>
    <hp-dropdown-menu-separator></hp-dropdown-menu-separator>
    <hp-dropdown-menu-item value="action2"></hp-dropdown-menu-item>
  </hp-dropdown-menu-content>
</hp-dropdown-menu>
```

## API Reference

### `hp-dropdown-menu`

Contenedor raíz.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                        |
| -------------------- | --------- | ----------- | -------------------------------------------------- |
| `open`               | `boolean` | `false`     | Estado abierto/cerrado.                            |
| `disabled`           | `boolean` | `false`     | Impide abrir el menú y cierra el que esté abierto. |

#### Métodos

| Método            | Descripción                                                                 |
| ----------------- | --------------------------------------------------------------------------- |
| `openMenu(edge?)` | Abre el menú y enfoca un item. `edge`: `"first"` (por defecto) \| `"last"`. |
| `close()`         | Cierra y devuelve foco al trigger.                                          |
| `toggle()`        | Alterna abierto/cerrado. También desde el `click` de un botón externo.      |

#### Eventos

| Evento         | Detalle                  | Descripción                                                                                                                                                                                                                      |
| -------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hp-select`    | `{ value, label, item }` | Cuando se activa un item. El foco ya está en el trigger; si el handler lo mueve, se queda donde lo dejó. Si al terminar no lo tiene ningún elemento, por ejemplo porque el handler reemplazó el trigger, pasa al trigger actual. |
| `hp-highlight` | `{ value, label, item }` | Cuando un item se destaca: al abrir el menú, al navegar con el teclado, al pasar el puntero o cuando un cambio en los items mueve el destacado (como máximo una vez por tarea).                                                  |
| `hp-open`      | —                        | El menú se abre.                                                                                                                                                                                                                 |
| `hp-close`     | —                        | El menú se cierra.                                                                                                                                                                                                               |

#### Abrir y cerrar desde un botón de fuera

El menú se cierra al empezar la pulsación, antes del `click` del botón. Usa `toggle()` en ese `click`: sabe que esa pulsación acaba de cerrar el menú y lo deja cerrado.

```js
button.addEventListener("click", () => menu.toggle());
```

`openMenu()` y `open = true` siempre abren, también en ese `click`. Por eso, si tu página guarda su propio estado y asigna `open` (por ejemplo, `menu.open = !isOpen`), el menú se vuelve a abrir: el componente no puede distinguir ese botón de uno que solo abre. Tampoco puede si `toggle()` se llama más tarde, después de un `setTimeout` o de una petición.

### `hp-dropdown-menu-trigger`

Botón que abre/cierra el menú.

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Siempre presente.
- `aria-haspopup="menu"` — Siempre presente.
- `aria-expanded` — `"true"` | `"false"`.
- `aria-disabled` — Sincronizado con `disabled`.
- `aria-controls` — ID del content.
- `tabindex="0"`.

### `hp-dropdown-menu-content`

Popup del menú. Se abre debajo del trigger, alineado con el borde donde empieza el texto, y se queda en la parte visible de la ventana y de los contenedores que lo recortan, como uno con `overflow: auto`:

- Si no cabe debajo y sí encima, se abre encima. Si no cabe desde ese borde del trigger, se alinea con el otro o se desplaza lo necesario.
- Si no cabe ni debajo ni encima, tiene un `max-height` en línea que lo limita al lado con más espacio, y no cubre el trigger. Para llegar a todos los items necesita `overflow-y: auto`, que `base.css` ya incluye.
- Al moverse por los items solo se desplaza el panel, no la página ni esos contenedores.
- Un `margin` de tu CSS es más distancia al trigger: `margin-top` cuando está debajo y `margin-bottom` cuando está encima.

Mientras está abierto, el componente escribe en línea `left` y `top` y, si hacen falta, `max-height`, `max-width`, `right` y `margin-right`. Al cerrarse, los cuatro últimos recuperan los valores que hayas definido en línea.

#### Atributos ARIA gestionados automáticamente

- `role="menu"` — Siempre presente.
- `data-state` — `"open"` | `"closed"`.
- `data-side` — `"bottom"` | `"top"`. El lado del trigger en el que está.
- `data-align` — `"start"` | `"end"`. El borde del trigger con el que se alinea, según la dirección del texto.
- `aria-hidden` — Sincronizado con estado.
- `tabindex="-1"` — Recibe el foco cuando ningún item puede tenerlo, para que el teclado siga funcionando.

### `hp-dropdown-menu-item`

Item de acción.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción             |
| -------------------- | --------- | ----------- | ----------------------- |
| `value`              | `string`  | `""`        | Identificador del item. |
| `disabled`           | `boolean` | `false`     | Deshabilita el item.    |

#### Atributos ARIA gestionados automáticamente

- `role="menuitem"` — Siempre presente.
- `aria-disabled` — Sincronizado con `disabled`.
- `tabindex="-1"` — Los items reciben el foco desde el menú y no son paradas de `Tab`.
- `data-highlighted` — Presente en el item que tiene el foco mientras el menú está abierto, tanto con el teclado como con el puntero. Usa `hp-dropdown-menu-item[data-highlighted]` para estilizar el item que `Enter` activa. `base.css` le da un fondo y el anillo de foco.

### `hp-dropdown-menu-separator`

Separator visual (`role="separator"`).

### `hp-dropdown-menu-label`

Label de sección (`role="presentation"`).

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Menu Button](https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/).

### Navegación por teclado

| Tecla             | Acción                                                       |
| ----------------- | ------------------------------------------------------------ |
| `Enter` / `Space` | Abre el menú (trigger) o activa el item (content).           |
| `ArrowDown`       | Abre y foco en primer item (trigger) o siguiente (content).  |
| `ArrowUp`         | Abre y foco en último item (trigger) o anterior (content).   |
| `Home`            | Primer item.                                                 |
| `End`             | Último item.                                                 |
| `Escape`          | Cierra y foco al trigger.                                    |
| `Tab`             | Cierra el menú y pasa al elemento siguiente al trigger.      |
| Una letra         | Foco en el siguiente item que empieza por el texto tecleado. |

### Foco y cierre

- Al abrir, el foco pasa a un item. Un menú que ya está abierto al cargar la página (`open` en el HTML) no toma el foco.
- `Escape`, `Tab`, activar un item, `close()` y `open = false` devuelven el foco al trigger antes de `hp-close`. `Escape` no se lo quita a un elemento de fuera del menú.
- Pulsar fuera, o mover el foco fuera, cierra el menú y no devuelve el foco al trigger. Un clic sin pulsación previa, como `element.click()` o el de un lector de pantalla, también lo cierra, y el foco que estaba en el menú vuelve al trigger.
- `Escape` cierra solo lo último que se abrió. Con el foco en el menú o en su trigger, la tecla sigue hasta la página ya cancelada (`event.defaultPrevented`), y el menú se cierra cuando llega a `window`: si la página la detiene antes con `stopPropagation()`, sigue abierto. Con el foco en otro lugar, la página no la recibe. Si un elemento del panel la cancela antes, el menú sigue abierto.
- El menú también se cierra cuando el usuario desplaza la página o un contenedor del trigger, o cuando cambia el tamaño de la ventana. Moverse por los items no lo cierra, tampoco con `scroll-behavior: smooth`.
- En un campo de texto dentro del panel, las teclas de edición y `Enter` son del campo.
- Con un menú dentro de otro, `Escape` cierra solo el interior. Al cerrarse el exterior, se cierra también el interior.

### Campos dentro del menú

No se admite un `hp-select` ni un `hp-combobox` dentro del panel: `role="menu"` solo acepta items de menú, y un lector de pantalla puede no anunciar el campo o no dejar llegar a él. Para un panel con campos, usa [`hp-popover`](/components/popover).
