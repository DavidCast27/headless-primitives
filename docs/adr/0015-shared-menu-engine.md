# ADR 0015 — Motor de menú compartido

**Status:** Accepted
**Date:** 2026-12-25
**Deciders:** David Castrillón
**Related issue:** [#57](https://github.com/DavidCast27/headless-primitives/issues/57)

## Context

`hp-menubar` necesita el comportamiento de un menú: foco en los ítems, teclado, búsqueda por tecleo, submenús, posición y cierre. El issue supone que puede reutilizar el de `dropdown-menu`, pero no es posible: esa lógica es privada, está atada a sus propias etiquetas, no tiene submenús, ítems marcables ni búsqueda por tecleo, y nunca enfoca sus ítems.

## Decision

El comportamiento vive en un motor compartido, `MenuController`, en `@headless-primitives/utils`. `menubar` es su primer consumidor y `dropdown-menu` el segundo.

| Tema            | Decisión                                                                                  |
| --------------- | ----------------------------------------------------------------------------------------- |
| Forma           | Clase simple: no registra elementos ni conoce etiquetas. Una instancia maneja un panel    |
| Submenús        | Los controladores forman una cadena mediante `parent`                                     |
| Pertenencia     | Un ítem pertenece a su `[role="menu"]` más cercano; los eventos se delegan desde el panel |
| Foco            | Foco real del DOM en triggers e ítems, no `aria-activedescendant`                         |
| Separadores     | Se reutiliza `hp-separator`; `menubar` no depende del paquete                             |
| Ítems marcables | Elementos propios, no `hp-checkbox` ni `hp-radio`                                         |
| Otros menús     | `dropdown-menu` y `context-menu` migran cada uno en su propio cambio                      |

### Foco real

El elemento enfocado es el que el lector de pantalla anuncia y el que recibe las teclas. No hace falta mantener un id activo ni desplazar el ítem a la vista por separado.

### Separadores sí, controles de formulario no

`hp-separator` ya tiene el rol que un menú necesita. Los roles de `hp-checkbox` y `hp-radio` no son válidos dentro de un menú, `hp-checkbox` es su propia parada de tabulación y las flechas en `hp-radio-group` seleccionan al moverse. En un menú, las flechas solo mueven.

## Consequences

### Positiva

- ✅ Una sola implementación del comportamiento de menú, pensada para tres componentes.
- ✅ El ancla es un rectángulo, así que `context-menu` puede pasar la posición del cursor sin cambiar la API.
- ✅ El motor se prueba por separado, sin etiquetas concretas.

### Negativa

- ❌ `utils` gana API pública (`MenuController`, `MenuControllerOptions` y `Typeahead`), con su compromiso de versionado.
- ❌ Hasta que migre `context-menu`, la librería mantiene dos implementaciones.
- ❌ Más diseño por adelantado: la API se fijó con un solo consumidor real y puede necesitar ajustes al migrar.
- ❌ Quien usa separadores instala e importa un paquete más.

## Alternatives Considered

### 1. Todo dentro de `menubar`

❌ Rechazado: es más rápido, pero deja una tercera implementación de menú que mantener.

### 2. Depender de `dropdown-menu`

❌ Rechazado: registraría sus etiquetas y heredaría su modelo de foco.

## Related Decisions

- **ADR 0002** (Light DOM vs Shadow DOM) — El motor consulta y delega sobre el árbol normal del panel.
- **ADR 0010** (HeadlessElement / Lit migration) — Los elementos extienden `HeadlessElement`; el motor no.
