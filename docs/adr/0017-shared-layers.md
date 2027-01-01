# ADR 0017 — Un orden compartido para las capas

**Status:** Accepted
**Date:** 2026-12-31
**Deciders:** David Castrillón
**Related issues:** [#272](https://github.com/DavidCast27/headless-primitives/issues/272), [#278](https://github.com/DavidCast27/headless-primitives/issues/278), [#279](https://github.com/DavidCast27/headless-primitives/issues/279), [#300](https://github.com/DavidCast27/headless-primitives/issues/300)

## Context

Doce componentes abren algo sobre la página: `dialog`, `alert-dialog`, `drawer`, `popover`, `select`, `combobox`, `dropdown-menu`, `context-menu`, `menubar`, `navigation-menu`, `hover-card` y `tooltip`. Cada uno decidía por su cuenta cuándo se cierra: con Escape, con una pulsación fuera, cuando el foco sale o cuando la página se desplaza.

Un arreglo llega a una sola de esas copias. "Un Escape cierra dos capas" se reportó varias veces, y ningún componente puede evitarlo solo, porque ninguno sabe qué capa se abrió la última.

Ese orden no puede vivir en una variable del módulo. Cada paquete fija la versión de `utils` con la que se publicó y cada bundle UMD lleva la suya, así que una página puede tener varias copias a la vez.

## Decision

Una clase, `Layer`, en `@headless-primitives/utils`, decide cuándo se cierra una capa. Todas las capas abiertas de la página están en un único orden, guardado en `document` bajo una clave de `Symbol.for()`, como ya hace el bloqueo del scroll.

| Tema                   | Decisión                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Forma                  | Clase simple que el componente crea y a la que delega. No registra elementos. Lo que cambia por componente es una opción                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Orden                  | La última que se abrió está encima, pero una capa siempre está encima de la que la contiene                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Escape                 | Cierra solo la de encima, y se cancela para que los elementos que la contienen la vean como usada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Quién decide           | Con el foco dentro de la capa, su raíz, cuando la tecla sube: un widget puede usarla antes. La raíz solo la cancela, y la capa se cierra cuando la tecla llega a `window`. Con el foco fuera, `document` en captura, y la detiene. También en captura si la capa se cierra con cualquier Escape, como un `tooltip`                                                                                                                                                                                                                                                                                                                                                                                            |
| Un `<dialog>` nativo   | Abierto con `showModal()` encima o dentro de una capa, se queda con el Escape. Si hay otro que contiene la capa, solo cuenta el que tiene el foco. Si la capa contiene un `popover` nativo, se cierra la capa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Un modal de la página  | Si pone `inert` en el contenido de una capa o en algo que lo contiene, también fuera de un shadow root, esa capa no usa el Escape: la tecla queda para el modal. Tampoco lo usa la capa que la contiene, porque al cerrarse la cerraría también. Un `tooltip` inerte no cuenta para eso. Una pulsación sí la tiene en cuenta: un `dialog` propio que está inerte la detiene, y no se cierra ni él ni lo que lo contiene. Con `aria-hidden` y sin `inert`, la capa sigue usando el Escape. La excepción son las capas con `modal`: también sin `inert` dejan la tecla a un elemento contiguo con `aria-modal="true"` o con un `FocusTrap` activo que tiene el foco, porque su propia trampa de foco se lo deja |
| Pulsación fuera        | Se decide cuando empieza, contra las capas abiertas en ese momento: el gesto que abre una capa nunca la cierra. Un `click` de teclado o de código es una pulsación completa                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `click` o al presionar | Con `click`, tiene que empezar y terminar fuera. Los menús usan `pointerdown`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Capas dentro           | Se cierran antes que la que las contiene, la de encima primero                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Foco                   | Vuelve antes de `onClose`, si está dentro de la capa y no en el disparador. Con Escape, también si no está en ningún elemento. Nunca se le quita a un elemento de fuera                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Elemento movido        | La capa sigue abierta y conserva su lugar. Si la que la contiene se cerró mientras las dos estaban fuera del documento, se cierra al volver. Un cierre que ya estaba decidido se cumple aunque la página quite el elemento antes                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Versiones              | Los campos del registro y de sus entradas solo se añaden: nunca cambian ni se quitan                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

La raíz no detiene la tecla porque un framework puede escuchar desde más arriba: React lo hace en el elemento donde se monta, que puede ser `document`, y ahí un campo dentro de la capa todavía puede usar el Escape. Por eso el último paso está en `window`.

Para dejar la capa abierta, un elemento de dentro puede cancelar la tecla. Por encima de la raíz solo sirve `stopPropagation()`: la tecla ya llega cancelada, así que `preventDefault()` no cambia nada.

El componente conserva lo que es suyo: `data-state` y ARIA, los nombres de sus eventos, sus demoras y lo que hace cada tecla. `Layer` le avisa con `onClose(reason)`, y ahí escribe su estado y emite.

El registro es interno. La API pública es `Layer` con sus tipos.

### Versiones anteriores a `Layer`

Los doce componentes usan `Layer`, pero una página puede tener un paquete nuevo junto a una versión anterior de otro, que no está en el orden. Solo para ellas se mantiene la consulta por etiqueta al DOM, aislada en `old-layers.ts`, que se quita en la próxima versión mayor. La llaman `Layer` y el bloqueo del scroll, nunca un componente.

La capa les deja el Escape si tienen el foco, si están abiertos dentro de ella y lo escuchan desde cualquier lugar, o si son un `hover-card` o un `tooltip`. Los que tiene dentro se cierran con ella. Una capa con `onLayersInsideClosed`, como `hover-card`, también los espera: un `MutationObserver` avisa a la capa cuando se cierran.

Algunas versiones anteriores se cierran también con una tecla cancelada. Si una de ellas está abierta, en la página o en un shadow root que contiene el foco, la raíz cierra la capa y detiene la tecla en el momento, y un framework que escucha más arriba no la recibe. Son `select`, `combobox`, `navigation-menu`, `dropdown-menu`, `context-menu` y `menubar`, y un `popover` que no contiene el foco.

`closeOverlaysIn()` y `dismissOverlayOnTopIn()` siguen exportadas, como obsoletas, porque las importan las versiones publicadas de `dialog`, `alert-dialog` y `drawer`.

## Consequences

### Positiva

- ✅ Un arreglo llega a todos los componentes que usan la clase.
- ✅ Una tecla o una pulsación cierra lo mismo con una copia de `utils` que con varias.
- ✅ Un componente nuevo obtiene el comportamiento con opciones, sin listeners propios.
- ✅ Los `stopPropagation()` de la página no ocultan una pulsación ni un cambio de foco.

### Negativa

- ❌ Los nombres y el significado de los campos del registro quedan fijos: una versión futura tiene que convivir con ellos.
- ❌ Con `click`, la capa se cierra una tarea después. Un test que comprueba el estado justo después de `click()` tiene que esperar.
- ❌ Cada copia escucha las pulsaciones de la página desde la primera capa que se crea, aunque ninguna esté abierta.
- ❌ El botón Atrás de Android no cierra una capa: solo llega a los mecanismos nativos.
- ❌ Conviven dos sistemas hasta la próxima versión mayor.
- ❌ Dentro de un shadow root cerrado, el recorrido de un evento no muestra la capa desde `window`. La copia que oye la pulsación la sigue hasta ese shadow root y decide otra vez con el recorrido completo. Si la página detiene el evento antes, en captura, esa parte falta: una pulsación dentro de la capa cuenta como una de fuera, y si detiene el `pointerdown` en `document`, el clic en el backdrop no cierra el modal. Llamar a `open()` en un modal abierto desde un `pointerdown` en captura tampoco lo mantiene abierto ahí.
- ❌ Con versiones anteriores de `navigation-menu`, `dialog` y `drawer`: una capa inerte abierta dentro de uno de ellos usa el Escape si ese componente se cerraría con la tecla. Si la dejara pasar, se cerrarían los dos.
- ❌ Con una versión anterior de `dialog`, `alert-dialog` o `drawer` abierta dentro de una capa que no es un modal y el foco en `<body>`, un Escape cierra los dos. Dentro de un modal, el Escape no cierra nada hasta que el foco vuelve al de dentro, y el clic en el backdrop de fuera es para el de dentro, también si está en un `popover` abierto en medio.

## Alternatives Considered

### 1. Los mecanismos nativos: `popover="auto"`, `closedby` y `CloseWatcher`

❌ Rechazado por ahora. `closedby` y `CloseWatcher` están en todos los navegadores solo desde diciembre de 2026, así que haría falta mantener también el código propio. Un componente no puede mantener abierto un `popover="auto"`, y ninguno de los tres cierra cuando el foco sale. `Layer` puede usarlos por dentro más adelante, sin cambios en los componentes.

### 2. Una clase base con todo el comportamiento

❌ Rechazado: la herencia de JavaScript es simple, y un componente como `hp-select` también tiene que poder extender `FormAssociatedElement` (ADR 0016).

### 3. Un reactive controller de Lit

❌ Rechazado por lo mismo que en ADR 0010 y ADR 0015. Además, el comportamiento no depende del ciclo de actualización de Lit.

### 4. Consultar el DOM para saber qué está abierto

❌ Rechazado: es lo que hacían los componentes antes de `Layer`, y lo que queda en `old-layers.ts`. Conoce cada componente por su etiqueta, no dice cuál de dos capas contiguas se abrió la última y no ve dentro de un shadow root.

## Related Decisions

- **ADR 0010** (HeadlessElement / Lit migration) — Los componentes delegan en clases simples.
- **ADR 0013** (Alert Dialog como paquete separado) — `alert-dialog` usa el Escape y no se cierra: es una opción de `Layer`.
- **ADR 0015** (Motor de menú compartido) — `MenuController` usa una `Layer` por panel: un submenú es una capa dentro de otra.
- **ADR 0016** (Formularios con ElementInternals) — Otra pieza compartida de `utils`.
