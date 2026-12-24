---
inclusion: auto
description: Estructura de páginas de docs, demo "Sin estilos" primero, flavors CSS/Tailwind/base-css y ubicación de los estilos de las demos.
---

# Estándares de Documentación — headless-primitives

## Estructura de página de componente (`apps/docs/components/<name>.md`)

⚠️ **EL ESTÁNDAR SE RIGE POR ADR 0012** ⚠️
Para crear o editar cualquier archivo en `apps/docs/components/`, **DEBES** seguir estricta y rígidamente la anatomía y las plantillas proveídas en `docs/adr/0012-premium-documentation-template-v2.md`.
Ese archivo contiene el "Premium Documentation Template v2" que incluye las reglas anti-alucinación, estructura de demos, tablas de API y teclado.

## Demo "Sin estilos (solo base.css)"

Va **dentro de `## Demostración`** como primera subsección. Patrón del demo en vivo:

```html
<div class="hp-demo-card" style="overflow:visible;align-items:flex-start;min-height:220px;">
  <!-- custom elements sin clases decorativas, solo clases de layout -->
</div>
```

El CSS de layout va en `component-styles/<name>.css`:

```css
/* Solo layout y visibilidad — tokens vp-c-* para colores */
.nmb-nav {
  position: relative;
  display: block;
}
```

**Reglas críticas para el demo en VitePress:**

- Sin `@click.prevent` ni sintaxis Vue en HTML plano del markdown
- HTML compacto, preferiblemente en una línea por elemento — el parser Markdown puede interferir con saltos de línea dentro de custom elements
- Usar tokens VitePress (`--vp-c-text-1`, `--vp-c-bg-soft`, `--vp-c-brand-1`, etc.) para que funcione en light y dark mode
- Prefijos de clase únicos por página para evitar colisiones globales (ej: `nmb-` para navigation-menu bare)
- `position: static` en items de lista para que los panels se anclen al nav raíz

## Flavors de código (`<CodeSnippet>`)

````markdown
<CodeSnippet>
<Flavor only="css">
  ```html
  <!-- ejemplo con CSS personalizado -->
````

</Flavor>
<Flavor only="tailwind">
  ```html
  <!-- ejemplo con Tailwind -->
  ```
</Flavor>
<Flavor only="base-css">
  ```html
  <!-- ejemplo solo con base.css -->
  ```
</Flavor>
</CodeSnippet>
```

## Demo Vue en VitePress (`NavigationMenuDemo.vue` y similares)

- Registrar el componente Vue en `apps/docs/.vitepress/theme/index.ts`
- Usar tokens `--vp-c-*` para colores (no hardcoded)
- `position: static` en items para que los panels floten correctamente
- Para demos con sub-paneles: usar estado Vue reactivo, no `hp-navigation-menu` anidados

## Estilos de las demos

Los estilos van en `apps/docs/.vitepress/theme/component-styles/<name>.css`, importado desde `index.css`. No uses bloques `<style>` en las páginas.

- Los archivos se cargan en todas las páginas: limita cada selector a una clase propia de la demo.
- Los selectores de atributo funcionan, por ejemplo `.demo-badge[data-variant="success"]`.

## Sección "Sin estilos" — tip obligatorio

Incluir tip explicando cómo añadir colores via `data-*`:

```markdown
> **¿Quieres añadir colores?** Usa el atributo `data-state` o `data-variant` que el componente setea automáticamente.
> O importa `@headless-primitives/styles` para obtener el tema completo con tokens CSS.
```

## ADRs (Architecture Decision Records)

Cada decisión de diseño profunda o cambio tecnológico importante **debe** documentarse en `docs/adr/` con formato `[numero-secuencial]-[nombre-decision].md`.
