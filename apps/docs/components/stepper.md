# Stepper <span class="hp-badge">Nuevo</span>

El componente `hp-stepper` implementa un wizard multi-paso con indicadores de estado, paneles de contenido y navegación programática. Soporta modo lineal (no se puede saltar pasos) y estado de completado global.

## Demostración

### Sin estilos (solo base.css)

Así se ve `hp-stepper` usando únicamente `@headless-primitives/utils/base.css`. La navegación lineal, los paneles y el estado de completado funcionan completamente.

<div class="hp-demo-card">
  <hp-stepper value="0">
    <hp-stepper-list class="demo-stp-list">
      <hp-stepper-item>1</hp-stepper-item>
      <hp-stepper-item>2</hp-stepper-item>
    </hp-stepper-list>
    <hp-stepper-panel>Paso 1 (sin estilos)</hp-stepper-panel>
    <hp-stepper-panel>Paso 2 (sin estilos)</hp-stepper-panel>
    <div class="demo-stp-actions">
      <hp-stepper-prev><button>Anterior</button></hp-stepper-prev>
      <hp-stepper-next><button>Siguiente</button></hp-stepper-next>
    </div>
  </hp-stepper>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-stepper value="0" class="stepper">
    <hp-stepper-list class="stepper-list">
      <hp-stepper-item class="stepper-item">Paso 1</hp-stepper-item>
      <hp-stepper-item class="stepper-item">Paso 2</hp-stepper-item>
      <hp-stepper-item class="stepper-item">Paso 3</hp-stepper-item>
    </hp-stepper-list>
    <hp-stepper-panel class="stepper-panel">Contenido del paso 1</hp-stepper-panel>
    <hp-stepper-panel class="stepper-panel">Contenido del paso 2</hp-stepper-panel>
    <hp-stepper-panel class="stepper-panel">Contenido del paso 3</hp-stepper-panel>
    <div class="stepper-actions">
      <hp-stepper-prev class="stepper-prev">← Anterior</hp-stepper-prev>
      <hp-stepper-next class="stepper-next">Siguiente →</hp-stepper-next>
      <hp-stepper-finish class="stepper-next">✓ Finalizar</hp-stepper-finish>
    </div>
  </hp-stepper>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-stepper value="0">
  <hp-stepper-list>
    <hp-stepper-item>Paso 1</hp-stepper-item>
    <hp-stepper-item>Paso 2</hp-stepper-item>
    <hp-stepper-item>Paso 3</hp-stepper-item>
  </hp-stepper-list>
  <hp-stepper-panel>Contenido 1</hp-stepper-panel>
  <hp-stepper-panel>Contenido 2</hp-stepper-panel>
  <hp-stepper-panel>Contenido 3</hp-stepper-panel>
  <hp-stepper-prev>Anterior</hp-stepper-prev>
  <hp-stepper-next>Siguiente</hp-stepper-next>
  <hp-stepper-finish>Finalizar</hp-stepper-finish>
</hp-stepper>
```

```css [style.css]
hp-stepper-panel[data-state="hidden"] {
  display: none;
}
hp-stepper-item[data-state="active"] {
  font-weight: bold;
  color: #3b82f6;
}
hp-stepper-item[data-state="completed"] {
  color: #16a34a;
}
hp-stepper-item[data-state="pending"] {
  opacity: 0.5;
}
hp-stepper-prev[disabled],
hp-stepper-next[disabled],
hp-stepper-finish[disabled] {
  opacity: 0.4;
  cursor: not-allowed;
}
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/stepper
```

```bash [npm]
npm install @headless-primitives/stepper
```

```bash [yarn]
yarn add @headless-primitives/stepper
```

```bash [bun]
bun add @headless-primitives/stepper
```

:::

## Features

- ⌨️ Flechas, `Home`, `End` para navegar entre pasos.
- ♿️ `role="tablist"` / `role="tab"` / `role="tabpanel"` con `aria-selected` y `aria-disabled` automáticos.
- 🎨 Sin estilos visuales (Headless).
- 📐 Orientación configurable (`horizontal` / `vertical`).
- 🔒 Modo lineal: impide saltar pasos no completados.
- ✅ Estado global de completado con `complete()`.

## Anatomía

```html
<hp-stepper>
  <hp-stepper-list>
    <hp-stepper-item></hp-stepper-item>
    <hp-stepper-item></hp-stepper-item>
  </hp-stepper-list>
  <hp-stepper-panel></hp-stepper-panel>
  <hp-stepper-panel></hp-stepper-panel>
  <hp-stepper-prev></hp-stepper-prev>
  <hp-stepper-next></hp-stepper-next>
  <hp-stepper-finish></hp-stepper-finish>
</hp-stepper>
```

## API Reference

### `hp-stepper`

Contenedor raíz del wizard.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                           | Por Defecto    | Descripción                                                                                      |
| -------------------- | ------------------------------ | -------------- | ------------------------------------------------------------------------------------------------ |
| `value`              | `number`                       | `0`            | Índice del paso activo (0-based). Ver [Valores que no son un paso](#valores-que-no-son-un-paso). |
| `steps`              | `number`                       | `0`            | Total de pasos (auto-detectado por hijos).                                                       |
| `orientation`        | `"horizontal"` \| `"vertical"` | `"horizontal"` | Orientación del stepper.                                                                         |
| `linear`             | `boolean`                      | `false`        | Impide saltar pasos no completados.                                                              |

#### Valores que no son un paso

Siempre hay un paso activo. Un `value` que no es el índice de un paso (negativo, con decimales o mayor que el último) se ignora: sigue activo el mismo paso y no se emite `hp-change`.

- **Completar**: un `value` igual a la cantidad de pasos tampoco es un paso. Solo `complete()` y `hp-stepper-finish` completan el wizard.
- **Pasos que llegan después**: se puede asignar `value` antes de que existan los pasos. El stepper espera a que llegue el paso con ese índice; entonces lo activa y emite `hp-change`. Mientras tanto hay otro paso activo. Si antes se cambia de paso, deja de esperar. También espera, sin emitir `hp-change`, cuando se quitan todos los pasos y vuelven uno a uno, o cuando `steps` ya contaba los que faltan.
- **Pasos que se quitan**: si `value` queda fuera de rango, se activa el último paso y se emite `hp-change`. Si se quitan todos y vuelven menos, también queda activo el último, pero sin `hp-change`: el stepper no sabe si faltan más.
- **Pasos que cambian de lugar**: si se inserta o se quita un paso antes del activo, o se reordenan, `value` no cambia y queda activo el paso que ahora tiene ese índice. Para mantener el mismo paso, actualiza `value`.
- **Steppers anidados**: un stepper dentro de un panel tiene sus propios pasos. El de fuera no los cuenta ni los cambia. Sus eventos sí suben hasta el de fuera: en `hp-change` y `hp-complete`, comprueba `e.target`.
- **Sin valor**: `null`, `undefined`, un texto vacío o un texto que no es un número vuelven al primer paso.

Si solo usas paneles, sin `hp-stepper-item`, indica la cantidad con `steps`. Sin ella el stepper no puede comprobar `value` y no emite `hp-change`.

Los paneles, la lista y los botones también pueden llegar después que los pasos, o reemplazar a otros: el stepper los actualiza al momento.

#### Métodos

| Método        | Descripción                             |
| ------------- | --------------------------------------- |
| `next()`      | Avanza al siguiente paso.               |
| `prev()`      | Retrocede al paso anterior.             |
| `goTo(index)` | Navega al paso por índice.              |
| `complete()`  | Marca todos los pasos como completados. |

`goTo()` no hace nada si el índice no es el de un paso, tampoco con `null` o `undefined`.

#### Eventos

| Evento        | Detalle                           | Descripción                   |
| ------------- | --------------------------------- | ----------------------------- |
| `hp-change`   | `{ value: number, prev: number }` | Cuando cambia el paso.        |
| `hp-complete` | `{ steps: number }`               | Cuando se completa el wizard. |

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Siempre presente.
- `data-orientation` — Sincronizado con `orientation`.
- `data-state` — `"completed"` cuando `complete()` es invocado.

### `hp-stepper-list`

Lista de indicadores de paso.

#### Atributos ARIA gestionados automáticamente

- `role="tablist"` — Siempre presente.
- `aria-orientation` — Sincronizado con el root.

### `hp-stepper-item`

Indicador individual de paso.

#### Atributos ARIA gestionados automáticamente

- `role="tab"` — Siempre presente.
- `aria-selected` — `"true"` para el paso activo.
- `aria-disabled` — `"true"` en modo lineal para pasos inalcanzables.
- `data-state` — `"completed"` | `"active"` | `"pending"`.
- `data-index` — Índice del paso.
- `tabindex` — `0` en el paso por el que entra `Tab` y `-1` en los demás. Consulta [Dónde entra `Tab`](#donde-entra-tab).

### `hp-stepper-panel`

Panel de contenido de un paso.

#### Atributos ARIA gestionados automáticamente

- `role="tabpanel"` — Siempre presente.
- `aria-hidden` — `"true"` cuando no activo.
- `data-state` — `"active"` | `"hidden"`.

### `hp-stepper-prev` / `hp-stepper-next` / `hp-stepper-finish`

Botones de navegación. Automáticamente deshabilitados según el estado.

## Accesibilidad

Usa el patrón `tablist`/`tab`/`tabpanel` del W3C.

### Navegación por teclado

Con el foco en un paso (`hp-stepper-item`):

| Tecla                   | Acción                                                           |
| ----------------------- | ---------------------------------------------------------------- |
| `ArrowRight`            | Siguiente paso o, con texto de derecha a izquierda, el anterior. |
| `ArrowLeft`             | Paso anterior o, con texto de derecha a izquierda, el siguiente. |
| `ArrowDown` / `ArrowUp` | Siguiente paso / paso anterior.                                  |
| `Home`                  | Primer paso.                                                     |
| `End`                   | Último paso o, con `linear`, el último al que se puede ir.       |
| `Enter` / `Space`       | Activa el paso con foco, si no lo está.                          |

Las cuatro flechas funcionan en las dos orientaciones. Las flechas, `Home` y `End` mueven el foco y activan el paso al que llegan; después del último viene el primero. Omiten los pasos ocultos, los `inert` y los que `linear` no permite, y cuentan desde el paso con foco, que puede no ser el activo: por ejemplo, si la página cambia `value` mientras el usuario está en la lista. Con el wizard completado solo mueven el foco.

Las teclas con `Alt`, `Ctrl` o `Meta` quedan para el navegador. Fuera de los pasos, el stepper no usa estas teclas. En un campo de texto, también dentro de un paso, mueven el cursor, y las de un stepper dentro de un panel no llegan al de fuera.

### Dónde entra `Tab`

La lista tiene una sola parada de `Tab` mientras algún paso se pueda usar. Es el paso activo. Si está oculto, o si el wizard está completado y ninguno está activo, es el último que tuvo el foco o, si no hay, el primero que se pueda usar.

Al abrir un `<dialog>` nativo con `showModal()`, el navegador puede dar el foco al primer paso aunque el activo sea otro, y las flechas cuentan desde ahí. Para evitarlo, pon `autofocus` en el paso activo antes de abrirlo. Con `hp-dialog` no hace falta.

Si el paso con foco se elimina o se oculta, o si deja de estar al alcance porque un stepper `linear` retrocede, el foco pasa al paso activo. Si ese no se puede usar, pasa al siguiente o, si no hay, al anterior, que recibe el foco pero no se activa: el usuario puede activarlo con `Enter` o `Space`.
