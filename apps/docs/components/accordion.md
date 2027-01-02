# Accordion <span class="hp-badge">Nuevo</span>

El componente `hp-accordion` implementa el patrón [WAI-ARIA Accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/), permitiendo crear interfaces de acordeón accesibles con múltiples paneles expandibles, navegación por teclado completa y soporte para modo de panel único.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-accordion` usando únicamente `@headless-primitives/utils/base.css`. La navegación por teclado, `aria-expanded` y la visibilidad de paneles funcionan completamente.

<div class="hp-demo-card">
  <hp-accordion>
    <hp-accordion-item value="a1">
      <hp-accordion-trigger>¿Qué es Headless Primitives?</hp-accordion-trigger>
      <hp-accordion-content><p>Una librería de componentes headless accesibles.</p></hp-accordion-content>
    </hp-accordion-item>
    <hp-accordion-item value="a2">
      <hp-accordion-trigger>¿Por qué usarla?</hp-accordion-trigger>
      <hp-accordion-content><p>Comportamiento y accesibilidad listos, tú pones los estilos.</p></hp-accordion-content>
    </hp-accordion-item>
  </hp-accordion>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-accordion class="hp-demo-acc">
    <hp-accordion-item class="hp-demo-acc-item" value="demo-1">
      <hp-accordion-trigger class="hp-demo-acc-trigger">
        <span class="hp-demo-acc-text">¿Qué es Headless Primitives?</span>
        <span class="hp-demo-acc-icon">▼</span>
      </hp-accordion-trigger>
      <hp-accordion-content class="hp-demo-acc-content">
        <p>Es una librería de componentes headless que proveen la accesibilidad y comportamiento nativo.</p>
      </hp-accordion-content>
    </hp-accordion-item>
    <hp-accordion-item class="hp-demo-acc-item" value="demo-2">
      <hp-accordion-trigger class="hp-demo-acc-trigger">
        <span class="hp-demo-acc-text">¿Por qué usar acordeones?</span>
        <span class="hp-demo-acc-icon">▼</span>
      </hp-accordion-trigger>
      <hp-accordion-content class="hp-demo-acc-content">
        <p>Son perfectos para organizar contenido en secciones expandibles.</p>
      </hp-accordion-content>
    </hp-accordion-item>
  </hp-accordion>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-accordion class="faq-accordion">
  <hp-accordion-item class="faq-item" value="faq-1">
    <hp-accordion-trigger class="faq-trigger">
      ¿Qué es Headless Primitives?
      <span class="faq-icon">▼</span>
    </hp-accordion-trigger>
    <hp-accordion-content class="faq-content">
      <p>
        Es una librería de componentes headless que proveen la accesibilidad y comportamiento
        nativo, dejando total libertad creativa para el diseño visual.
      </p>
    </hp-accordion-content>
  </hp-accordion-item>

  <hp-accordion-item class="faq-item" value="faq-2">
    <hp-accordion-trigger class="faq-trigger">
      ¿Por qué usar acordeones?
      <span class="faq-icon">▼</span>
    </hp-accordion-trigger>
    <hp-accordion-content class="faq-content">
      <p>
        Los acordeones son perfectos para organizar contenido en secciones que pueden
        expandirse/contraerse, mejorando la experiencia de usuario en interfaces densas.
      </p>
    </hp-accordion-content>
  </hp-accordion-item>
</hp-accordion>
```

```css [style.css]
.faq-accordion {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: white;
}

.faq-item {
  border-bottom: 1px solid #e2e8f0;
}

.faq-item:last-child {
  border-bottom: none;
}

.faq-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 16px 20px;
  background: #f8fafc;
  border: none;
  cursor: pointer;
  font-size: 15px;
  font-weight: 500;
  color: #1a202c;
  transition: background-color 0.2s;
}

.faq-trigger:hover {
  background: #f1f5f9;
}

.faq-trigger:focus {
  outline: 2px solid #3b82f6;
  outline-offset: -2px;
}

.faq-trigger[aria-expanded="true"] .faq-icon {
  transform: rotate(180deg);
}

.faq-content {
  padding: 20px;
  background: white;
  border-top: 1px solid #e2e8f0;
}

.faq-content[hidden] {
  display: none;
}

.faq-content p {
  margin: 0;
  color: #475569;
  line-height: 1.6;
}

.faq-icon {
  font-size: 12px;
  transition: transform 0.2s;
  color: #64748b;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-accordion class="border border-gray-200 rounded-lg overflow-hidden bg-white">
  <hp-accordion-item class="border-b border-gray-200 last:border-b-0" value="faq-1">
    <hp-accordion-trigger
      class="flex items-center justify-between w-full px-5 py-4 bg-gray-50 border-none cursor-pointer text-sm font-medium text-gray-900 hover:bg-gray-100 focus:outline focus:outline-2 focus:outline-offset-[-2px] focus:outline-blue-600 transition-colors"
    >
      ¿Qué es Headless Primitives?
      <span class="text-xs text-gray-500 transition-transform duration-200">▼</span>
    </hp-accordion-trigger>
    <hp-accordion-content class="px-5 py-4 bg-white border-t border-gray-200">
      <p class="m-0 text-gray-600 leading-6">
        Es una librería de componentes headless que proveen la accesibilidad y comportamiento
        nativo, dejando total libertad creativa para el diseño visual.
      </p>
    </hp-accordion-content>
  </hp-accordion-item>

  <hp-accordion-item class="border-b border-gray-200 last:border-b-0" value="faq-2">
    <hp-accordion-trigger
      class="flex items-center justify-between w-full px-5 py-4 bg-gray-50 border-none cursor-pointer text-sm font-medium text-gray-900 hover:bg-gray-100 focus:outline focus:outline-2 focus:outline-offset-[-2px] focus:outline-blue-600 transition-colors"
    >
      ¿Por qué usar acordeones?
      <span class="text-xs text-gray-500 transition-transform duration-200">▼</span>
    </hp-accordion-trigger>
    <hp-accordion-content class="px-5 py-4 bg-white border-t border-gray-200">
      <p class="m-0 text-gray-600 leading-6">
        Los acordeones son perfectos para organizar contenido en secciones que pueden
        expandirse/contraerse, mejorando la experiencia de usuario en interfaces densas.
      </p>
    </hp-accordion-content>
  </hp-accordion-item>
</hp-accordion>
```

```css [styles.css]
/* Rotación del icono cuando está abierto */
hp-accordion-trigger[aria-expanded="true"] .transition-transform {
  @apply rotate-180;
}
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/accordion
```

```bash [npm]
npm install @headless-primitives/accordion
```

```bash [yarn]
yarn add @headless-primitives/accordion
```

```bash [bun]
bun add @headless-primitives/accordion
```

:::

## Features

- ⌨️ Navegación completa por teclado (flechas, Home, End).
- ♿️ Relaciones ARIA gestionadas automáticamente (`aria-expanded`, `aria-controls`, `aria-labelledby`).
- 🎨 Sin estilos visuales (Headless) — tú decides el diseño.
- ⚡️ Modo `single-panel` para acordeones tipo exclusivo.
- 🔒 Estado `disabled` propagable desde el root a todos los ítems.

## Anatomía

```html
<hp-accordion>
  <hp-accordion-item>
    <hp-accordion-trigger></hp-accordion-trigger>
    <hp-accordion-content></hp-accordion-content>
  </hp-accordion-item>
</hp-accordion>
```

## API Reference

### `hp-accordion`

Contenedor principal que coordina múltiples paneles de acordeón.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                                                                                                                                                                                                                                                                               |
| -------------------- | --------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `single-panel`       | `boolean` | `false`     | Si está presente, solo un panel está abierto: al abrir uno, sea el usuario o el código, se cierra el que estaba abierto. El trigger del panel abierto no lo contrae: ver [Modo de Panel Único](#modo-de-panel-unico). `single-panel="false"`, que es lo que escribe Vue con `:single-panel="false"`, cuenta como `false`. |
| `disabled`           | `boolean` | `false`     | Si está presente, deshabilita todos los paneles del acordeón.                                                                                                                                                                                                                                                             |

#### Eventos

| Evento      | Detalle                            | Descripción                                                                        |
| ----------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| `hp-change` | `{ open: boolean, value: string }` | Llega desde cada `hp-accordion-item` cuando el usuario cambia su estado (bubbles). |

`hp-open` y `hp-close` llegan de la misma forma. Ver los eventos de [`hp-accordion-item`](#hp-accordion-item) para saber cuándo se emiten y en qué orden.

### `hp-accordion-item`

Panel individual dentro del acordeón.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                    |
| -------------------- | --------- | ----------- | ---------------------------------------------- |
| `value`              | `string`  | auto (UUID) | Identificador único del panel.                 |
| `open`               | `boolean` | `false`     | Si está presente, el panel está expandido.     |
| `disabled`           | `boolean` | `false`     | Si está presente, deshabilita solo este panel. |

Al borrar `value` con `null`, `undefined`, `""` o quitando el atributo, el panel vuelve al valor generado que tenía. El valor generado no se escribe en el atributo.

Los `id` generados del trigger y del contenido no dependen de `value` y no forman parte de la API: si necesitas un `id` estable, escribe el tuyo. Un `id` tuyo con la forma de los que genera la librería, que es `hp-` seguido de un UUID, como el que devuelve `uid()`, se reemplaza.

#### Eventos

| Evento      | Detalle                            | Descripción                                                                     |
| ----------- | ---------------------------------- | ------------------------------------------------------------------------------- |
| `hp-open`   | `{ value: string }`                | Se dispara cuando el usuario expande el panel.                                  |
| `hp-close`  | `{ value: string }`                | Se dispara cuando el usuario contrae el panel o, con `single-panel`, abre otro. |
| `hp-change` | `{ open: boolean, value: string }` | Se dispara antes de cada `hp-open` y de cada `hp-close`, con el estado nuevo.   |

Estos eventos se emiten solo por una acción del usuario sobre un trigger: click, `Enter` o `Space`. Un cambio hecho desde el código no emite ninguno: ni en el panel al que se asigna `open`, por propiedad o por atributo, ni en los paneles que el acordeón cierra por ese cambio (ver [Modo de Panel Único](#modo-de-panel-unico)).

Con `single-panel`, cuando el usuario abre un panel el orden es:

1. `hp-change` (`{ open: false }`) y `hp-close` del panel que se cierra.
2. `hp-change` (`{ open: true }`) y `hp-open` del panel que abrió.

Cuando se emite el primero, la propiedad `open` de los dos paneles, `data-state` de su contenido y `aria-expanded` y `aria-disabled` de sus triggers ya tienen el valor final. El atributo `open` se actualiza después, como en cualquier cambio de la propiedad.

Un listener de estos eventos puede volver a asignar `open` a un panel. Ese valor es el que queda, y los eventos de ese panel que faltaban por emitir no se emiten.

Para guardar en un estado propio qué panel está abierto, actualízalo con los eventos que tienen `detail.open === true`. El cierre llega primero, cuando ese estado todavía tiene el valor anterior:

```javascript
accordion.addEventListener("hp-change", (e) => {
  if (e.detail.open) setOpenPanel(e.detail.value);
});
```

Si escribes `open` en los paneles dentro del propio listener, hazlo solo cuando el estado haya cambiado. Con el estado anterior volverías a abrir el panel que se acaba de cerrar, y el panel que abrió el usuario se cerraría.

### `hp-accordion-trigger`

Botón que controla la visibilidad del contenido del panel.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto | Descripción                                                                                           |
| -------------------- | --------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| `disabled`           | `boolean` | `false`     | Deshabilita el trigger. Se suma al `disabled` del contenedor `hp-accordion-item` y de `hp-accordion`. |

#### Atributos ARIA gestionados automáticamente

- `role="button"` — Asignado automáticamente si no se especifica.
- `aria-expanded` — Sincronizado con el estado `open` del panel.
- `aria-controls` — Referencia al ID del contenido. Solo lo escribe el componente cuando el contenido existe.
- `id` — Se genera uno en el primer trigger del panel, cuando hay contenido y no escribes el tuyo.
- `aria-disabled` — `"true"` mientras el trigger está deshabilitado y, con `single-panel`, también en el trigger del panel abierto, que no se puede contraer. En ese segundo caso el trigger no está deshabilitado: conserva el foco, el `tabindex` y la navegación con flechas, y un `aria-disabled` propio, escrito antes de abrir el panel, no se sobrescribe. Un `aria-disabled="true"` escrito mientras el panel está abierto no se distingue del que añade el componente y se quita al cerrarlo: para deshabilitar un trigger usa `disabled`.
- `data-hp-locked` — Presente solo en ese segundo caso, cuando el componente añadió `aria-disabled`. Para dar estilo a los triggers deshabilitados usa `[disabled]`, o excluye este atributo: `[aria-disabled="true"]:not([data-hp-locked])`.
- `tabindex="0"` — Valor por defecto cuando no está deshabilitado y no hay otro. Un `tabindex` propio o gestionado por un contenedor (por ejemplo `hp-toolbar`) no se sobrescribe. Al deshabilitar se retira; al habilitar vuelve el valor propio o, dentro de `hp-toolbar`, `-1`: la toolbar elige su tab stop.

### `hp-accordion-content`

Panel de contenido que se muestra u oculta según el estado.

#### Atributos ARIA gestionados automáticamente

- `role="region"` — Asignado automáticamente si no se especifica.
- `aria-labelledby` — Referencia al ID del trigger.
- `id` — Se genera uno cuando no escribes el tuyo.
- `data-state` — `"open"` | `"closed"` para estilizado CSS.
- `data-hp-panel` — Presente siempre (usado por `base.css`).

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Accordion](https://www.w3.org/WAI/ARIA/apg/patterns/accordion/).

### Navegación por teclado

| Tecla             | Acción                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------- |
| `Enter` / `Space` | Activa el trigger y abre/cierra el contenido. Con `single-panel` no cierra el panel abierto. |
| `ArrowDown`       | Mueve el foco al siguiente trigger.                                                          |
| `ArrowUp`         | Mueve el foco al trigger anterior.                                                           |
| `Home`            | Mueve el foco al primer trigger.                                                             |
| `End`             | Mueve el foco al último trigger.                                                             |

`Tab` se detiene en cada trigger. Después del último trigger, `ArrowDown` va al primero, y `ArrowUp` hace lo contrario. Los triggers deshabilitados, ocultos o `inert` se omiten. El trigger de un panel que `single-panel` no deja contraer no se omite, aunque tenga `aria-disabled`.

Estas teclas funcionan con el foco en un trigger. Las de un campo, una lista u otro acordeón que esté dentro de un panel son suyas. Las flechas, `Home` y `End` con `Alt`, `Ctrl` o `Meta` quedan para el navegador.

Si el trigger con foco se elimina, se oculta o se deshabilita, el foco pasa al siguiente que se pueda usar o, si no hay, al anterior. Si la página vuelve a crear los paneles, el foco pasa al trigger del que tiene el mismo `value`.

## Ejemplos

### Modo de Panel Único

Con `single-panel`, el panel abierto no se contrae con su propio trigger, ni con click ni con `Enter` o `Space`: solo se cierra al abrir otro. Al inicio todos pueden estar cerrados, pero después de abrir uno el usuario ya no puede cerrarlos todos. Desde el código se puede cerrar con `item.open = false`.

Mientras su panel está abierto, el trigger tiene `aria-disabled="true"`, como indica el patrón WAI-ARIA, para que las tecnologías de asistencia anuncien que no se puede contraer. Sigue recibiendo el foco.

Abrir un panel desde el código, con la propiedad `open` o con el atributo, también cierra el que estaba abierto. Ese cierre no emite eventos, como ningún cambio hecho desde el código.

Si hay más de un panel abierto, queda abierto el último que se abrió y los demás se cierran sin emitir eventos:

- En el HTML inicial con varios `open`, y al activar `single-panel` con varios abiertos, queda el último del documento.
- Al añadir un panel con `open`, queda el panel añadido.

Los paneles de un acordeón anidado no cuentan: cada acordeón gestiona los suyos.

```html
<hp-accordion single-panel>
  <hp-accordion-item value="panel-1">
    <hp-accordion-trigger>Panel 1</hp-accordion-trigger>
    <hp-accordion-content>Contenido del panel 1...</hp-accordion-content>
  </hp-accordion-item>

  <hp-accordion-item value="panel-2">
    <hp-accordion-trigger>Panel 2</hp-accordion-trigger>
    <hp-accordion-content>Contenido del panel 2...</hp-accordion-content>
  </hp-accordion-item>
</hp-accordion>
```

### Control Programático

```javascript
const accordion = document.querySelector("hp-accordion");
const item = document.querySelector("hp-accordion-item");

// Abrir un panel específico. Con single-panel, cierra el que estaba abierto
item.open = true;

// Escuchar cambios
item.addEventListener("hp-change", (e) => {
  console.log("Panel cambiado:", e.detail.open, e.detail.value);
});

// Cambiar a modo de panel único
accordion.singlePanel = true;
```

### Paneles Deshabilitados

```html
<hp-accordion>
  <hp-accordion-item value="enabled">
    <hp-accordion-trigger>Panel Habilitado</hp-accordion-trigger>
    <hp-accordion-content>Contenido accesible...</hp-accordion-content>
  </hp-accordion-item>

  <hp-accordion-item value="disabled" disabled>
    <hp-accordion-trigger>Panel Deshabilitado</hp-accordion-trigger>
    <hp-accordion-content>Contenido no accesible...</hp-accordion-content>
  </hp-accordion-item>
</hp-accordion>
```
