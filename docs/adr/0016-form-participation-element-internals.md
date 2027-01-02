# ADR 0016 — Participación en formularios con ElementInternals

**Status:** Accepted
**Date:** 2026-12-30
**Deciders:** David Castrillón
**Related issues:** [#129](https://github.com/DavidCast27/headless-primitives/issues/129), [#134](https://github.com/DavidCast27/headless-primitives/issues/134), [#251](https://github.com/DavidCast27/headless-primitives/issues/251), [#252](https://github.com/DavidCast27/headless-primitives/issues/252), [#253](https://github.com/DavidCast27/headless-primitives/issues/253)
**Updated:** 2027-01-02 — `name` y `disabled` pasan a la clase base, y `hp-select`, `hp-color-picker`, `hp-pin-input` y `hp-toggle-group` la usan

## Context

Al tomar esta decisión, `hp-radio-group`, `hp-checkbox` y `hp-switch` declaraban `name` en sus tipos, pero no enviaban nada con el formulario. `hp-select` y `hp-color-picker` sí lo hacían, con un `<input type="hidden">` que creaban como hijo.

La primera implementación de `hp-radio-group` usó ese mismo input. En Light DOM (ADR 0002), el input queda entre los hijos del consumidor, y las pruebas en Chromium 149 mostraron que otros se lo encuentran: frameworks, otros componentes y el propio consumidor.

## Decision

Un componente que guarda un valor que un formulario puede enviar participa mediante `ElementInternals`, con la clase base `FormAssociatedElement` de `@headless-primitives/utils`. Nunca crea un `<input type="hidden">`.

| Tema            | Decisión                                                                                                                     |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Forma           | Clase base que extiende `HeadlessElement`                                                                                    |
| `name`          | Propiedad reflejada de la clase base. El setter escribe el atributo, porque el navegador lee de ahí                          |
| `disabled`      | También de la clase base. El componente lee `isDisabled`, que suma los fieldsets, y se actualiza en `formDisabledCallback()` |
| Valor           | De cada componente, con su tipo y su valor inicial. Llama a `setFormValue()` cuando cambia el valor o `isDisabled`           |
| Nada que enviar | `setFormValue(null)`. Sin valor no hay entrada: un `hp-select` sin valor no envía `name=`                                    |
| Varios valores  | `setFormValue()` con un `FormData` que tiene una entrada por valor, y el estado como JSON. Es lo que hace `hp-toggle-group`  |
| Reset           | Vuelve al valor que tenía al conectarse por primera vez                                                                      |
| Fieldset        | `<fieldset disabled>` y `hp-fieldset` deshabilitado cuentan igual, sin cambiar el `disabled` del autor                       |
| `required`      | Solo escribe `aria-required`, hasta que se decida si debe bloquear el envío                                                  |
| Sin la API      | El componente funciona y no envía nada. La librería no incluye ni importa un polyfill                                        |

### Componentes con un input nativo visible

Un input en el que el usuario escribe es otro caso. Si el valor es el texto de ese input, lo envía el propio input con su `name`, y el componente no lo envía otra vez. Es lo que hace hoy `hp-color-input` con el input del consumidor.

Si el valor no es el texto de un solo input, pertenece al componente y se aplica la regla general:

- `hp-pin-input` reparte el código en un input por carácter. Envía lo que está escrito, también si está incompleto, y `name=` si está vacío, como un input de texto. Sus inputs no tienen `name`, y el componente les copia su atributo `form`: `Enter` envía el formulario del input, y su reset lo vacía.
- `hp-combobox` guarda el `value` de la opción, y todavía no lo envía. Un `name` en su input de texto envía el texto, no ese valor.

## Consequences

### Positiva

- ✅ El componente no añade nodos: la hidratación de React 19 y Vue 3 da el mismo resultado que sin `name`.
- ✅ El navegador aporta el atributo `form`, `form.elements`, el reset, los fieldsets y la restauración al volver atrás.
- ✅ Un `<label>` nativo que apunta al componente, o que lo envuelve, le da nombre accesible.

### Negativa

- ❌ El envío necesita la API, disponible desde Chrome 77, Firefox 98 y Safari 16.4.
- ❌ El elemento pasa a ser etiquetable: un clic en su `<label>` nativo también genera un `click` en el componente.
- ❌ `disabled` pasa a significar algo para el navegador: el elemento coincide con `:disabled` y, en Chromium, los `click`, `dblclick`, `mousedown` y `mouseup` del ratón que ocurren dentro no llegan al elemento ni a la página. Un `hp-select` abierto no se cierra con un clic ahí, igual que con un `<button disabled>`.
- ❌ happy-dom no tiene `attachInternals`: los tests usan `packages/vanilla/utils/test/fake-internals.ts`, y el comportamiento real se comprueba en un navegador.
- ❌ El control es el componente y no la parte que recibe el foco. Un `<label>` le da nombre a `hp-select`, no a su trigger, y su clic llega al componente, que mueve el foco al trigger. Un `<label>` alrededor de `hp-color-picker` tampoco nombra ya a su campo de texto.

## Alternatives Considered

### 1. `<input type="hidden">` creado por el componente

❌ Rechazado. Comprobado en Chromium 149:

- React 19 descarta el HTML del servidor y vuelve a crear el árbol si el componente tiene `name` y no tiene hijos, lo normal en un checkbox o un switch.
- `hp-field` lo toma como el control y pone ahí el nombre accesible. `hp-toolbar` le escribe `tabindex`.
- `cloneNode(true)` lo copia. Un `hp-select` con `name` clonado dentro de su formulario enviaba tres entradas en total, no dos.
- `hp-fieldset` y el componente escriben el mismo `disabled`. Si el valor cambia con el fieldset deshabilitado, se envía.

### 2. Un mixin o funciones sueltas en lugar de una clase base

❌ Rechazado: los tres componentes extienden `HeadlessElement` directamente, así que la herencia simple alcanza. TypeScript no genera la declaración de un mixin con miembros `protected`, y `formAssociated` y los callbacks tienen que estar en la clase, no en una función.

### 3. Incluir un polyfill

❌ Rechazado: modifica `attachShadow`, `customElements.define` y `HTMLFormElement` para toda la página. El consumidor puede cargarlo por su cuenta: ver la [guía de formularios](../../apps/docs/guide/forms.md).

## Related Decisions

- **ADR 0002** (Light DOM vs Shadow DOM) — Por eso un input creado queda entre los hijos del consumidor.
- **ADR 0010** (HeadlessElement / Lit migration) — La clase base extiende `HeadlessElement`.
- **ADR 0011** (UUID y `_sync()`) — `name` y `disabled` se escriben en el setter por la misma razón.
