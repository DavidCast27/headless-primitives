# ADR 0013 — Alert Dialog como Paquete Independiente

**Status:** Accepted
**Date:** 2026-05-02
**Deciders:** David Castrillón
**Related issue:** [#50](https://github.com/DavidCast27/headless-primitives/issues/50)

## Context

Hasta esta decisión, "alert dialog" existía como una variante de `<hp-dialog>` activada con el atributo booleano `data-alert="true"`. Esta variante alteraba tres comportamientos del dialog:

1. Aplicaba `role="alertdialog"` al `<hp-dialog-content>` en lugar de `role="dialog"`.
2. Bloqueaba el cierre con `Escape`.
3. No registraba el listener de click en el `<hp-dialog-backdrop>` para cierre por backdrop.

Esto generaba tres problemas concretos:

1. **Documentación frágil**: en `apps/docs/components/alert-dialog.md` los ejemplos repetían `role="alertdialog"` manualmente, aunque el componente ya lo aplicaba — confundiendo al lector y dejando margen para inconsistencias entre lo declarado y lo aplicado.
2. **API mezclada**: `hp-dialog` exponía dos patrones W3C distintos (Dialog y Alert Dialog) bajo un mismo elemento, lo que dificultaba especializar la semántica del alert (foco inicial al cancel, eventos `hp-cancel` / `hp-action`, anatomía dedicada con cancel/action).
3. **Divergencia respecto al ecosistema**: Radix Primitives, ARK UI y otras librerías comparables exponen `AlertDialog` como paquete propio con anatomía específica.

## Decision

Extraer el alert dialog a un **paquete dedicado** `@headless-primitives/alert-dialog` con **anatomía propia** (8 custom elements) y **breaking change** en `@headless-primitives/dialog`: el atributo `data-alert` se elimina por completo.

### Anatomía nueva

```html
<hp-alert-dialog>
  <hp-alert-dialog-trigger></hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content>
    <hp-alert-dialog-title></hp-alert-dialog-title>
    <hp-alert-dialog-description></hp-alert-dialog-description>
    <hp-alert-dialog-cancel></hp-alert-dialog-cancel>
    <hp-alert-dialog-action></hp-alert-dialog-action>
  </hp-alert-dialog-content>
</hp-alert-dialog>
```

### Comportamiento blindado por defecto

- `role="alertdialog"` aplicado siempre por el componente (el consumidor no puede degradarlo a `dialog`).
- `Escape` siempre llama a `event.preventDefault()` y nunca cierra.
- El backdrop nunca registra listener de click.
- El foco inicial cae en `<hp-alert-dialog-cancel>` (W3C APG: la opción reversible/segura debe ser la predeterminada). El cancel se auto-registra con su root al conectarse.

### Eventos nuevos

`hp-cancel` y `hp-action` se emiten cuando el usuario activa el botón correspondiente, antes del `hp-close` automático. Esto permite ejecutar lógica destructiva o de auditoría sin necesitar listeners de click sobre cada botón.

### Reuso de utilidades

`@headless-primitives/alert-dialog` reutiliza `FocusTrap`, `HeadlessElement` y el decorador `customElement` de `@headless-primitives/utils`. No depende de `@headless-primitives/dialog`.

## Consequences

### Positiva

- ✅ API homologada con Radix / ARK (paquete dedicado `alert-dialog`).
- ✅ Doc Premium v2 limpia: el consumidor no declara role/aria-modal a mano.
- ✅ Foco inicial al cancel cumple W3C APG sin trucos en el orden DOM.
- ✅ Eventos semánticos (`hp-cancel`, `hp-action`) habilitan flujos asincrónicos (auditoría, llamadas API) antes del cierre.
- ✅ `<hp-dialog>` queda enfocado: una sola responsabilidad, una sola anatomía.

### Negativa

- ❌ **Breaking change** en `@headless-primitives/dialog` (de `1.1.0` a `1.2.0` — el proyecto sigue pre-stable, así que el breaking ship como minor): consumidores que usaban `<hp-dialog data-alert>` deben migrar a `<hp-alert-dialog>`.
- ❌ Más superficie de API que mantener (8 custom elements adicionales vs 1 atributo).

## Migration

Antes:

```html
<hp-dialog data-alert="true" aria-labelledby="t" aria-describedby="d">
  <hp-dialog-trigger>Open</hp-dialog-trigger>
  <hp-dialog-backdrop></hp-dialog-backdrop>
  <hp-dialog-content role="alertdialog" aria-modal="true">
    <h2 id="t">Confirm</h2>
    <p id="d">This cannot be undone.</p>
    <button onclick="this.closest('hp-dialog').close()">Cancel</button>
    <button onclick="this.closest('hp-dialog').close()">Delete</button>
  </hp-dialog-content>
</hp-dialog>
```

Después:

```html
<hp-alert-dialog>
  <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
  <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
  <hp-alert-dialog-content>
    <hp-alert-dialog-title>Confirm</hp-alert-dialog-title>
    <hp-alert-dialog-description>This cannot be undone.</hp-alert-dialog-description>
    <hp-alert-dialog-cancel>Cancel</hp-alert-dialog-cancel>
    <hp-alert-dialog-action>Delete</hp-alert-dialog-action>
  </hp-alert-dialog-content>
</hp-alert-dialog>
```

El consumidor ya no tiene que declarar `role="alertdialog"`, `aria-modal`, `aria-labelledby` ni `aria-describedby`: el componente los aplica y los enlaza automáticamente.

## Alternatives Considered

### 1. Endurecer la variante (mantener `data-alert`)

❌ Rechazado: no resuelve la API mezclada de `hp-dialog`. La documentación seguiría manteniendo dos comportamientos bajo el mismo elemento, y la doc de ejemplos seguiría siendo frágil.

### 2. Eliminar silenciosamente `data-alert` sin changeset

❌ Rechazado: cualquier consumidor externo que dependa de `data-alert` rompería sin aviso. Un changeset documentado (minor mientras el proyecto sea pre-stable, major una vez se declare la estabilidad) es la convención correcta.

### 3. Mantener `data-alert` deprecado con `console.warn`

❌ Rechazado: añade peso al runtime y mantiene la API mezclada indefinidamente. El proyecto está aún en versionado temprano (pre-stable), así que el coste de eliminar la API es bajo frente al beneficio de tener una superficie limpia desde el primer release estable.

## Related Decisions

- **ADR 0002** (Light DOM vs Shadow DOM) — Aplicado aquí.
- **ADR 0003** (Naming Conventions) — Prefijo `hp-` usado para los 8 elementos.
- **ADR 0007** (Modular Playground Architecture) — Demo nuevo en `alert-dialog.demo.ts` + `.css`.
- **ADR 0010** (HeadlessElement / Lit migration) — `hp-alert-dialog` extiende `HeadlessElement`.
- **ADR 0011** (UUID y `@property + _sync()`) — Aplicado en `_setup()` + rAF + `_setupDone`.
- **ADR 0012** (Premium Documentation Template v2) — `apps/docs/components/alert-dialog.md` reescrito siguiendo este template.
