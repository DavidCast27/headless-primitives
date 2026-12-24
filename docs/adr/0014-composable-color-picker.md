# ADR 0014 — Color Picker Componible

**Status:** Accepted
**Date:** 2026-12-24
**Deciders:** David Castrillón
**Related issue:** [#71](https://github.com/DavidCast27/headless-primitives/issues/71)

## Context

`<input type="color">` es accesible y simple, pero el navegador dibuja su popup: no se puede estilizar ni ampliar con una paleta, un campo de texto o un control de transparencia propios. La librería necesita un equivalente estilizable.

El diseño debía resolver cinco preguntas:

1. ¿Un único elemento configurable o piezas que se combinan?
2. ¿Cómo comparten el color esas piezas sin emitir eventos duplicados ni perder precisión?
3. ¿Qué modelo de color usan el área, los sliders y los eventos?
4. ¿Cómo se expone un área de dos dimensiones a teclado y lectores de pantalla?
5. ¿El paquete incluye el botón y el popup?

## Decision

Crear `@headless-primitives/color-picker` con **cinco elementos componibles**. Cada uno funciona solo o sincronizado por un `hp-color-picker` que lo contenga.

```html
<hp-color-picker>
  <hp-color-area></hp-color-area>
  <hp-color-slider></hp-color-slider>
  <hp-color-swatch></hp-color-swatch>
  <hp-color-input></hp-color-input>
</hp-color-picker>
```

| Tema            | Decisión                                                                             |
| --------------- | ------------------------------------------------------------------------------------ |
| Arquitectura    | Piezas componibles, no un monolito con opciones                                      |
| Sincronización  | Cada pieza usa el estado de su dueño: el picker más cercano o, si no hay, ella misma |
| Modelo de color | HSB (`h`, `s`, `b`, `a`), guardado sin redondear                                     |
| Accesibilidad   | Inputs `range` nativos, ocultos visualmente, dentro de cada thumb                    |
| Botón y popup   | Fuera del paquete: se componen con `hp-popover`                                      |

### Estado del dueño

El dueño guarda el color, notifica a las piezas y es el único que emite. Hay un solo camino de código para el uso independiente y el sincronizado. Dentro de un picker, el `value` de un área, slider o input se ignora, así el resultado no depende del orden del documento. La muestra (`hp-color-swatch`) es la excepción: su `value` siempre es propio.

### HSB sin redondeo

El área representa saturación y brillo, que son ejes directos de HSB. Las cadenas `hex`, `rgb()` y `hsl()` son solo formatos de entrada y salida. Al pasar por un gris se conserva el tono, y al pasar por negro también la saturación.

Los cambios se comparan por canales, no por texto: mover el tono sobre negro emite eventos aunque `value` siga siendo `#000000`.

### Inputs `range` nativos

El área contiene dos inputs, saturación y brillo, y solo uno está en el orden de tabulación. El navegador aporta el rol `slider`, el valor y el ajuste desde lectores de pantalla táctiles.

## Consequences

### Positiva

- ✅ El consumidor arma solo lo que necesita: un slider de tono, una paleta o un panel completo.
- ✅ Una acción del usuario produce como máximo un `hp-change`, emitido por un único elemento.
- ✅ Arrastrar no pierde precisión y el tono sobrevive al negro y a los grises.
- ✅ La semántica accesible proviene de controles nativos.
- ✅ El panel sirve en línea, en un popover o en un diálogo sin cambios.

### Negativa

- ❌ El caso más común, un botón que abre el panel, exige escribir más marcado que un monolito.
- ❌ Cinco elementos públicos que mantener y documentar.
- ❌ Con `base.css` como única hoja, las superficies no tienen color y los thumbs no muestran el foco. El consumidor debe estilizarlos o usar `@headless-primitives/styles`.
- ❌ Los formatos de 8 bits redondean: la precisión se conserva en `channels`, no en `value`.

## Alternatives Considered

### 1. Un `hp-color-picker` monolítico con opciones

❌ Rechazado: cada variante (sin alpha, con paleta, solo tono) sería un atributo nuevo, y el orden y el marcado interno quedarían fuera del control del consumidor.

### 2. Sincronizar solo con eventos

❌ Rechazado: los eventos de `HeadlessElement.emit()` burbujean, por lo que quien escuche en la raíz recibiría los de las piezas y los del picker. Además, el color viajaría como texto o como canales parciales en ambos sentidos.

### 3. Lit context

❌ Rechazado: añade una dependencia y actualizaciones asíncronas, que chocan con el patrón de getter/setter y `_sync()` del ADR 0011.

### 4. HSL como modelo interno

❌ Rechazado: un área de saturación y luminosidad no coincide con la que usan los selectores de color habituales, donde el color puro está en una esquina. HSL se mantiene como formato de texto.

### 5. `role="application"` en el área

❌ Rechazado: desactiva los atajos de lectura del lector de pantalla y obliga a reimplementar los anuncios y el soporte táctil que un input nativo ya ofrece.

### 6. Incluir el botón y el popup

❌ Rechazado: duplicaría el posicionamiento y el cierre de `hp-popover`, e impediría usar el panel en línea sin desactivarlos.

## Related Decisions

- **ADR 0002** (Light DOM vs Shadow DOM) — Las piezas y sus thumbs se estilizan con selectores normales.
- **ADR 0003** (Naming Conventions) — Prefijo `hp-` en elementos y eventos.
- **ADR 0007** (Modular Playground Architecture) — Demo en `color-picker.demo.ts` + `.css`.
- **ADR 0010** (HeadlessElement / Lit migration) — Las cinco piezas extienden `HeadlessElement`.
- **ADR 0011** (UUID y `@property + _sync()`) — Getter/setter y `_sync()` en lugar del ciclo asíncrono de Lit.
- **ADR 0012** (Premium Documentation Template v2) — Estructura de `apps/docs/components/color-picker.md`.
