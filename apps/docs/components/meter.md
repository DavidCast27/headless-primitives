# Meter <span class="hp-badge">Nuevo</span>

El componente `hp-meter` implementa el patrón [WAI-ARIA Meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/): muestra un valor dentro de un rango conocido (almacenamiento usado, puntaje, fortaleza de una contraseña). Para el avance de una tarea usa `hp-progress`.

## Demostración

### Sin estilos (solo base.css)

Así se ve usando únicamente la capa base estructural.

<div class="hp-demo-card">
  <hp-meter value="60" aria-label="Espacio usado"><hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track></hp-meter>
</div>

> **Sin estilos, el meter es invisible:** la demo anterior se ve vacía porque ni `base.css` ni el componente definen la altura o el fondo de `hp-meter-track` y `hp-meter-fill`. Define ambos, y usa `data-range` (que el componente setea automáticamente) para los colores:
>
> ```css
> hp-meter-track {
>   height: 8px;
>   background: #e5e7eb;
> }
> hp-meter-fill {
>   height: 100%;
>   background: #16a34a;
> }
> hp-meter[data-range="even-less-good"] hp-meter-fill {
>   background: #dc2626;
> }
> @media (forced-colors: active) {
>   hp-meter-track {
>     border: 1px solid CanvasText;
>   }
>   hp-meter[data-range] hp-meter-fill {
>     background: CanvasText;
>   }
> }
> ```

### Con estilos personalizados

<div class="hp-demo-card">
  <div style="width: 100%; max-width: 300px; display: flex; flex-direction: column; gap: 1.5rem;">
    <div>
      <p id="meter-demo-optimum" style="font-size: 0.85rem; margin-bottom: 8px;">Disco: 20% usado (optimum)</p>
      <hp-meter class="demo-meter" value="20" low="50" high="80" optimum="0" aria-labelledby="meter-demo-optimum"><hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track></hp-meter>
    </div>
    <div>
      <p id="meter-demo-sub" style="font-size: 0.85rem; margin-bottom: 8px;">Disco: 65% usado (sub-optimum)</p>
      <hp-meter class="demo-meter" value="65" low="50" high="80" optimum="0" aria-labelledby="meter-demo-sub"><hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track></hp-meter>
    </div>
    <div>
      <p id="meter-demo-bad" style="font-size: 0.85rem; margin-bottom: 8px;">Disco: 92% usado (even-less-good)</p>
      <hp-meter class="demo-meter" value="92" low="50" high="80" optimum="0" aria-labelledby="meter-demo-bad"><hp-meter-track><hp-meter-fill></hp-meter-fill></hp-meter-track></hp-meter>
    </div>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<span id="disk-label">Espacio usado</span>
<hp-meter class="my-meter" value="65" low="50" high="80" optimum="0" aria-labelledby="disk-label">
  <hp-meter-track>
    <hp-meter-fill></hp-meter-fill>
  </hp-meter-track>
</hp-meter>
```

```css [style.css]
.my-meter hp-meter-track {
  height: 8px;
  background: #e5e7eb;
  border-radius: 999px;
  overflow: hidden;
}

.my-meter hp-meter-fill {
  height: 100%;
  background: #16a34a;
}

.my-meter[data-range="sub-optimum"] hp-meter-fill {
  background: #d97706;
}

.my-meter[data-range="even-less-good"] hp-meter-fill {
  background: #dc2626;
}

/* Forced colors remove backgrounds, so draw the meter with system colors */
@media (forced-colors: active) {
  .my-meter hp-meter-track {
    border: 1px solid CanvasText;
  }

  .my-meter[data-range] hp-meter-fill {
    background: CanvasText;
  }
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-meter class="group" value="65" low="50" high="80" optimum="0" aria-label="Espacio usado">
  <hp-meter-track class="h-2 overflow-hidden rounded-full bg-gray-200 forced-colors:border">
    <hp-meter-fill
      class="h-full bg-green-600 group-data-[range=sub-optimum]:bg-amber-600 group-data-[range=even-less-good]:bg-red-600 forced-colors:!bg-[CanvasText]"
    ></hp-meter-fill>
  </hp-meter-track>
</hp-meter>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/meter @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/meter @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/meter @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/meter @headless-primitives/utils
```

:::

::: warning `base.css` es obligatorio
Las reglas que muestran las partes como bloque y dan al relleno su ancho viven en `base.css`. Sin esa hoja de estilos, **el relleno no representa el valor**.
:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/meter";
```

## Features

- ♿️ `role="meter"`, `aria-valuenow`, `aria-valuemin` y `aria-valuemax` gestionados automáticamente.
- 🚦 `data-range` calculado con el mismo algoritmo que el elemento nativo `<meter>`.
- 📐 Variable CSS `--hp-meter-percentage` para dimensionar el relleno.
- 🎨 Sin estilos visuales (Headless).
- 🛡️ Valores no numéricos o rangos inválidos (`max <= min`) nunca producen `NaN`.

## Anatomía

```html
<hp-meter>
  <hp-meter-track>
    <hp-meter-fill></hp-meter-fill>
  </hp-meter-track>
</hp-meter>
```

## API Reference

### `hp-meter`

Contenedor raíz. Calcula el rango y expone los atributos ARIA.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                  | Por Defecto | Descripción                               |
| -------------------- | --------------------- | ----------- | ----------------------------------------- |
| `value`              | `number`              | `0`         | Valor medido. Conserva el valor asignado. |
| `min`                | `number`              | `0`         | Límite inferior.                          |
| `max`                | `number`              | `100`       | Límite superior. Nunca menor que `min`.   |
| `low`                | `number \| undefined` | `min`       | Límite superior de la zona baja.          |
| `high`               | `number \| undefined` | `max`       | Límite inferior de la zona alta.          |
| `optimum`            | `number \| undefined` | punto medio | Indica qué zona del rango es la óptima.   |

> A diferencia del elemento nativo `<meter>`, `max` es `100` por defecto (no `1`).

El recorte a `[min, max]` se aplica a los atributos ARIA, a `percentage` y a `data-range`. La propiedad `value` sigue devolviendo el valor asignado (por ejemplo, `150` con `max="100"`).

#### Propiedades de solo lectura

| Propiedad    | Tipo     | Descripción                                          |
| ------------ | -------- | ---------------------------------------------------- |
| `percentage` | `number` | Porcentaje 0–100 derivado de `value`, `min` y `max`. |

#### Cómo se calcula `data-range`

| Posición de `optimum`        | `optimum`              | `sub-optimum`         | `even-less-good` |
| ---------------------------- | ---------------------- | --------------------- | ---------------- |
| Menor que `low`              | `value <= low`         | `low < value <= high` | `value > high`   |
| Entre `low` y `high` (incl.) | `low <= value <= high` | resto                 | —                |
| Mayor que `high`             | `value >= high`        | `low <= value < high` | `value < low`    |

#### Variables CSS

| Variable                | Descripción                       |
| ----------------------- | --------------------------------- |
| `--hp-meter-percentage` | Porcentaje calculado (ej: `65%`). |

#### Atributos ARIA gestionados automáticamente

- `role="meter"` - Asignado si no se especifica.
- `aria-valuemin`, `aria-valuemax`, `aria-valuenow` - Sincronizados con los valores ya limitados.
- `data-range` - `"optimum" | "sub-optimum" | "even-less-good"`.

### `hp-meter-track`

Pista del medidor. No tiene atributos, propiedades ni eventos.

### `hp-meter-fill`

Relleno proporcional. `base.css` le asigna `width: var(--hp-meter-percentage)`. No tiene atributos, propiedades ni eventos.

## Accesibilidad

Adhiere al [patrón WAI-ARIA APG para Meter](https://www.w3.org/WAI/ARIA/apg/patterns/meter/).

- **Un meter necesita un nombre accesible.** Proporciona `aria-label` o `aria-labelledby`; el componente no puede inventarlo. Un `<label for>` no funciona con custom elements.
- Usa `aria-valuetext` cuando el número no se entienda por sí solo (ej: `aria-valuetext="6 GB de 8 GB"`). El componente no lo genera ni lo sobrescribe.
- No comuniques el estado solo con color: incluye el valor o el estado en texto.

### Navegación por teclado

El meter no es interactivo: no recibe foco ni responde al teclado.

<style>
hp-meter {
  width: 100%;
  max-width: 300px;
}
.demo-meter hp-meter-track {
  height: 8px;
  background: var(--vp-c-divider);
  border-radius: 999px;
  overflow: hidden;
}
.demo-meter hp-meter-fill {
  height: 100%;
  background: #16a34a;
  transition: width 0.3s ease;
}
.demo-meter[data-range="sub-optimum"] hp-meter-fill {
  background: #d97706;
}
.demo-meter[data-range="even-less-good"] hp-meter-fill {
  background: #dc2626;
}
@media (forced-colors: active) {
  .demo-meter hp-meter-track {
    border: 1px solid CanvasText;
  }
  .demo-meter[data-range] hp-meter-fill {
    background: CanvasText;
  }
}
</style>
