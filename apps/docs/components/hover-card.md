# Hover Card <span class="hp-badge">Nuevo</span>

`hp-hover-card` muestra una vista previa con contenido enriquecido al posar el puntero o el foco del teclado sobre un trigger, como la tarjeta de usuario de GitHub. No es modal. A diferencia de `hp-tooltip`, admite enlaces y botones; a diferencia de `hp-popover`, se abre sin hacer clic.

::: warning No pongas contenido esencial dentro
En pantallas táctiles la tarjeta **no se puede abrir**: un toque sigue el enlace del trigger. Todo lo que muestre debe estar disponible también en la página de destino o en otro lugar.
:::

## Demostración

### Sin estilos (solo base.css)

`base.css` aporta la posición, la visibilidad y las animaciones. No pone fondo ni borde, así que el contenido se ve sobre el texto de la página.

<div class="hp-demo-card">
  <p class="demo-hover-card-text">Escrito por <hp-hover-card><hp-hover-card-trigger><a href="#sin-estilos-solo-base-css">@ada</a></hp-hover-card-trigger><hp-hover-card-content><strong>Ada Lovelace</strong><br />Primera programadora. <a href="#sin-estilos-solo-base-css">Ver perfil</a></hp-hover-card-content></hp-hover-card>.</p>
</div>

### Con estilos personalizados

Pasa el puntero sobre un enlace o llega hasta él con `Tab`. Con la tarjeta abierta, `Tab` entra en sus enlaces.

<div class="hp-demo-card">
  <p class="demo-hover-card-text">Escrito por <hp-hover-card><hp-hover-card-trigger><a href="#con-estilos-personalizados">@ada</a></hp-hover-card-trigger><hp-hover-card-content class="demo-hover-card"><span class="demo-hover-card-name">Ada Lovelace</span><span class="demo-hover-card-bio">Escribió el primer algoritmo pensado para una máquina.</span><a href="#con-estilos-personalizados">Ver perfil</a></hp-hover-card-content></hp-hover-card>, con notas de <hp-hover-card align="end" open-delay="200"><hp-hover-card-trigger><a href="#con-estilos-personalizados">@charles</a></hp-hover-card-trigger><hp-hover-card-content class="demo-hover-card"><span class="demo-hover-card-name">Charles Babbage</span><span class="demo-hover-card-bio">Diseñó la máquina analítica. Esta tarjeta se abre en 200&nbsp;ms y se alinea por la derecha.</span></hp-hover-card-content></hp-hover-card>.</p>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<p>
  Escrito por
  <hp-hover-card>
    <hp-hover-card-trigger><a href="/users/ada">@ada</a></hp-hover-card-trigger>
    <hp-hover-card-content class="profile-card">
      <strong>Ada Lovelace</strong>
      <span class="profile-bio">Escribió el primer algoritmo.</span>
      <a href="/users/ada">Ver perfil</a>
    </hp-hover-card-content>
  </hp-hover-card>
</p>
```

```css [style.css]
.profile-card {
  max-width: 300px;
  padding: 16px;
  background: white;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1);
}

.profile-bio {
  display: block;
  margin: 4px 0 8px;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<p>
  Escrito por
  <hp-hover-card>
    <hp-hover-card-trigger><a href="/users/ada">@ada</a></hp-hover-card-trigger>
    <hp-hover-card-content
      class="max-w-xs! rounded-lg border border-gray-200 bg-white p-4 text-gray-900 shadow-lg"
    >
      <strong>Ada Lovelace</strong>
      <span class="my-1 block text-sm text-gray-600">Escribió el primer algoritmo.</span>
      <a class="text-blue-700 underline" href="/users/ada">Ver perfil</a>
    </hp-hover-card-content>
  </hp-hover-card>
</p>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/hover-card @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/hover-card @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/hover-card @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/hover-card @headless-primitives/utils
```

:::

```ts
import "@headless-primitives/utils/base.css";
import "@headless-primitives/hover-card";
// Opcional: aspecto del panel
import "@headless-primitives/styles/theme.css";
import "@headless-primitives/styles/hover-card.css";
```

`base.css` es necesario: sin él el contenido no se posiciona.

## Features

- ⌨️ Se abre con el foco del teclado y `Tab` entra en el contenido.
- ♿️ El contenido cerrado queda fuera del orden de tabulación y del árbol de accesibilidad.
- 🖱️ El puntero puede cruzar el espacio entre trigger y contenido sin cerrarla.
- 📐 Sigue al trigger, gira hacia arriba si no cabe debajo y se abre junto a la línea correcta de un enlace partido.
- 🎨 Sin estilos visuales (Headless).

## Anatomía

```html
<hp-hover-card>
  <hp-hover-card-trigger></hp-hover-card-trigger>
  <hp-hover-card-content></hp-hover-card-content>
</hp-hover-card>
```

Dentro de un `<p>`, usa en el contenido solo elementos de línea (`span`, `a`, `strong`, `img`): el analizador de HTML cierra el párrafo al encontrar un `<div>` o un `<p>`.

## API Reference

### `hp-hover-card`

Contenedor que controla el estado.

#### Atributos / Propiedades

| Atributo / Propiedad           | Tipo                 | Por Defecto | Descripción                                                                                                |
| ------------------------------ | -------------------- | ----------- | ---------------------------------------------------------------------------------------------------------- |
| `open`                         | `boolean`            | `false`     | Estado de la tarjeta. Se refleja como atributo.                                                            |
| `default-open` / `defaultOpen` | `boolean`            | `false`     | Abre la tarjeta al crearse. Solo cuenta hasta el primer renderizado y un `open` asignado por ti gana.      |
| `open-delay` / `openDelay`     | `number`             | `700`       | Milisegundos de puntero o foco sobre el trigger antes de abrir.                                            |
| `close-delay` / `closeDelay`   | `number`             | `300`       | Milisegundos sin puntero ni foco antes de cerrar. Con `0` el puntero no llega a cruzar hasta el contenido. |
| `align`                        | `"start"` \| `"end"` | `"start"`   | Borde del trigger con el que se alinea el contenido.                                                       |

#### Eventos

| Evento           | Detalle             | Descripción                          |
| ---------------- | ------------------- | ------------------------------------ |
| `hp-open-change` | `{ open: boolean }` | El usuario abrió o cerró la tarjeta. |

Se emite al abrir por puntero o foco, y al cerrar porque se fueron, con `Escape` o con un clic fuera. **No** se emite al asignar `open`, ni por `default-open`. El evento burbujea: con tarjetas anidadas, comprueba `event.target`.

```js
const card = document.querySelector("hp-hover-card");

card.addEventListener("hp-open-change", (event) => {
  if (event.target === card) console.log(event.detail.open);
});

card.open = true; // abre sin demora y sin emitir
```

Una tarjeta abierta desde código se cierra igual que las demás: cuando el puntero o el foco salen de ella, con `Escape` o con un clic fuera. El clic fuera cuenta aunque otro componente detenga su propagación. Si tu manejador asigna `open`, como en un botón que alterna la tarjeta, decide él.

#### Qué la mantiene abierta

- El puntero sobre el trigger o el contenido.
- El foco del teclado (`:focus-visible`). El foco que deja un clic de ratón en un enlace o un botón no cuenta; los campos de texto sí, así que escribir en ellos la mantiene abierta.
- Un `<select>` nativo del contenido mientras tenga el foco, aunque lo haya recibido del ratón.
- Una pulsación que empezó en el contenido, por ejemplo al seleccionar texto, hasta que se suelta.
- Un overlay abierto dentro del contenido: diálogo, popover, select, dropdown menu, combobox, context menu o navigation menu, sin importar cómo se abrió ni dónde esté el foco. Al cerrarse, la tarjeta vuelve a mirar el puntero y el foco y se cierra con `close-delay`. Una hover card anidada no cuenta: sigue sus propios retardos.

Mientras un overlay siga abierto, ni un clic fuera ni `Escape` cierran la tarjeta. Si el overlay se cierra con ese mismo clic fuera, como un popover o un select, la tarjeta se cierra también; `Escape` actúa primero sobre el overlay. **`open = false` sí la cierra**, y el overlay queda oculto dentro de ella aunque siga abierto (un diálogo mantiene además el scroll bloqueado), así que ciérralo antes. Un overlay propio se detecta si marca su contenido con `data-hp-overlay-content` y `data-state="open"`.

Al cerrarse con el foco dentro del contenido, el foco vuelve al trigger. Un clic en el trigger cancela una apertura pendiente.

### `hp-hover-card-trigger`

Envuelve el elemento que abre la tarjeta, normalmente un enlace.

#### Atributos ARIA gestionados automáticamente

- `tabindex="0"` — Solo si no contiene ningún elemento enfocable. Un `tabindex` escrito por ti nunca se toca.
- `data-state` — `"open"` | `"closed"`.

Si contiene algo más alto que el texto, como una imagen o un avatar, dale `display: inline-block` para que la tarjeta no lo tape. No le pongas `display: contents`: sin caja propia no hay dónde anclar la tarjeta.

### `hp-hover-card-content`

Panel flotante con contenido enriquecido. No tiene `role` ni `aria-modal`.

#### Atributos gestionados automáticamente

- `data-state` — `"open"` | `"closed"`.
- `aria-hidden` e `inert` — Activos mientras está cerrado.
- `data-side` — `"bottom"` | `"top"`.
- `data-align` — Refleja el valor de `align`.
- `data-hp-overlay-content` — Usado por `base.css` para la visibilidad y la posición fija.

#### Separación y ancho

El componente calcula `top` y `left`, así que un `margin` no mueve el contenido. Para separarlo más usa `translate`, con el valor opuesto cuando se abre hacia arriba. El pseudo-elemento `::before` del contenido cubre los 8px de separación, para que un puntero lento no cierre la tarjeta al cruzarlos: no lo uses para otra cosa. Si separas más, sube también `close-delay`, porque el espacio añadido queda sin cubrir.

Si el contenido recorta su desbordamiento (`overflow: hidden`, `auto` o `scroll`), ese puente se pierde y, abierto hacia arriba, puede aparecer una barra de desplazamiento de 8px. Pon el `overflow` en un elemento interior.

```css
hp-hover-card-content {
  translate: 0 4px;
}
hp-hover-card-content[data-side="top"] {
  translate: 0 -4px;
}
```

`base.css` le da el ancho de su contenido, hasta `100vw - 16px`. Limítalo con `max-width`, no con `width: auto`.

Si tu CSS está dentro de un `@layer`, como las utilidades de Tailwind v4, `base.css` tiene prioridad porque no usa capas. En ese caso necesitas `!important`: por ejemplo, `w-80!` o `max-w-sm!`.

## Accesibilidad

No existe un patrón WAI-ARIA APG para este componente. La tarjeta es una ayuda visual para quien ve el trigger: no se anuncia al abrirse y el trigger no la referencia. Un lector de pantalla puede leerla a continuación del trigger mientras está abierta, pero no conviene depender de ello.

### Navegación por teclado

| Tecla         | Acción                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| `Tab`         | Al enfocar el trigger se abre tras `open-delay`. Con la tarjeta abierta, entra en los enlaces del contenido. |
| `Shift` `Tab` | Vuelve del contenido al trigger.                                                                             |
| `Escape`      | Cierra la tarjeta o cancela la apertura pendiente. Si el foco estaba dentro, vuelve al trigger.              |

Solo abre el foco visible (`:focus-visible`), así que un clic o un toque no la abren por foco.
