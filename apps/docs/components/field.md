# Field <span class="hp-badge">Nuevo</span>

El componente `hp-field` orquesta automáticamente la accesibilidad entre etiquetas, descripciones, mensajes de error y controles de formulario. Genera IDs únicos y vincula `aria-labelledby`, `aria-describedby` y `for` sin intervención manual.

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-field>
    <hp-field-label>Email</hp-field-label>
    <hp-field-description>No enviamos spam.</hp-field-description>
    <hp-field-control><input type="email" placeholder="tu@email.com" /></hp-field-control>
    <hp-field-error>Email inválido.</hp-field-error>
  </hp-field>
</div>

### Con estilos personalizados

<div class="hp-demo-card">
  <div class="demo-fld-wrap">
    <hp-field>
      <div class="demo-fld-body">
        <hp-field-label class="demo-fld-label">Nombre de Usuario</hp-field-label>
        <hp-field-description class="demo-fld-desc">Este es el nombre público en tu perfil.</hp-field-description>
        <hp-field-control>
          <input type="text" placeholder="Ej: david_c" class="demo-fld-input">
        </hp-field-control>
        <hp-field-error class="demo-fld-error">El nombre ya está en uso.</hp-field-error>
      </div>
    </hp-field>
  </div>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-field class="field-container">
  <hp-field-label>Email</hp-field-label>
  <hp-field-description>No enviamos spam.</hp-field-description>
  <hp-field-control>
    <input type="email" />
  </hp-field-control>
  <hp-field-error>Email inválido.</hp-field-error>
</hp-field>
```

```css [style.css]
.field-container {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

hp-field-label {
  font-weight: bold;
}
hp-field-description {
  font-size: 12px;
  color: gray;
}
hp-field-error {
  color: red;
}
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-field class="flex flex-col gap-1">
  <hp-field-label class="font-bold">Email</hp-field-label>
  <hp-field-description class="text-xs text-gray-500">No enviamos spam.</hp-field-description>
  <hp-field-control>
    <input
      type="email"
      class="border rounded px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
    />
  </hp-field-control>
  <hp-field-error class="text-sm text-red-500">Email inválido.</hp-field-error>
</hp-field>
```

:::

</Flavor>

</CodeSnippet>

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/field
```

```bash [npm]
npm install @headless-primitives/field
```

```bash [yarn]
yarn add @headless-primitives/field
```

```bash [bun]
bun add @headless-primitives/field
```

:::

## Features

- ♿️ `aria-labelledby`, `aria-describedby` y `for` gestionados automáticamente.
- 🔗 Contexto por proximidad — los sub-componentes coordinan IDs con el `hp-field` ancestro.
- 🎨 Sin estilos visuales (Headless).
- 📋 Soporte para label, description, error y control.
- 🧩 Un control o un grupo: los radios, toggles y campos de un grupo conservan su propio nombre.
- 🔄 Los textos y el control pueden llegar después, reemplazarse o quitarse.
- 🖱️ Un clic en el label lleva al control.

## Anatomía

```html
<hp-field>
  <hp-field-label></hp-field-label>
  <hp-field-description></hp-field-description>
  <hp-field-control>
    <input type="text" />
  </hp-field-control>
  <hp-field-error></hp-field-error>
</hp-field>
```

## API Reference

### `hp-field`

Contenedor raíz que genera un `baseId` estable para coordinar IDs.

#### Propiedades de solo lectura

| Propiedad | Tipo     | Descripción                                                    |
| --------- | -------- | -------------------------------------------------------------- |
| `baseId`  | `string` | Prefijo único para IDs de label, control, descripción y error. |

#### Atributos ARIA gestionados automáticamente

- `role="group"` — Asignado si no se especifica.

### `hp-field-label`

Label accesible para el control.

#### Atributos gestionados automáticamente

- `for` — Apunta al `id` del control, `{baseId}-control` si no tiene otro. Un `for` tuyo se respeta.
- `id` — Se asigna `{baseId}-label` si no se especifica.

#### Clic

Un clic en el label enfoca el control y le envía el clic, como `hp-label`: un campo de texto toma el foco y un checkbox cambia. Un `hp-select` toma el foco y no se abre. Un grupo nativo no hace nada, como con un `<legend>`. Un enlace, un botón u otro label dentro del label responden solos.

### `hp-field-description`

Descripción del campo.

#### Atributos gestionados automáticamente

- `id` — Se asigna `{baseId}-description`. Incluido en `aria-describedby` del control.

### `hp-field-error`

Mensaje de error del campo.

#### Atributos ARIA gestionados automáticamente

- `role="alert"` — Asignado si no se especifica.
- `id` — Se asigna `{baseId}-error`. Incluido en `aria-describedby` del control.

Añádelo solo cuando haya un error y quítalo después. Con `hidden` no se ve, pero un lector de pantalla lo sigue leyendo en la descripción del control. Si hay varios, solo el primero describe el control.

### `hp-field-control`

Wrapper del control real. Inyecta `id`, `aria-labelledby` y `aria-describedby` automáticamente.

Lo que ya tenga el control se conserva: su `id`, y los `id` de su `aria-labelledby` y de su `aria-describedby`, que quedan después de los del campo.

## Qué elemento es el control

El label, la descripción y el error van al elemento que tiene el rol, que es el que se anuncia:

| Contenido de `hp-field-control`                                        | Recibe el label                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------- |
| `<input>`, `<select>`, `<textarea>`                                    | El primero. Nunca un `<input type="hidden">`            |
| `hp-checkbox`, `hp-switch`                                             | El componente                                           |
| `hp-select`, `hp-combobox`, `hp-slider`                                | El trigger, el `<input>` y el thumb                     |
| `hp-radio-group`, `hp-toggle-group`, `hp-pin-input`, `hp-color-picker` | El grupo. Cada radio, toggle o campo conserva su nombre |
| `role="radiogroup"`, `role="group"`, `<fieldset>`                      | El grupo                                                |

- `hp-color-picker` no tiene rol propio: recibe `role="group"`. Si solo contiene un campo, el label es para ese campo.
- Un grupo alrededor de un solo campo de texto, por ejemplo con un botón al lado, es solo su marco: el label es para el campo.
- Un `<fieldset>` con `<legend>` conserva el nombre de su leyenda, y recibe la descripción y el error.
- Con `label`, `hp-slider` se anuncia con los dos textos: primero el del campo y después el suyo.

```html
<hp-field>
  <hp-field-label>Plan</hp-field-label>
  <hp-field-control>
    <hp-radio-group name="plan">
      <hp-radio value="free">Gratis</hp-radio>
      <hp-radio value="pro">Pro</hp-radio>
    </hp-radio-group>
  </hp-field-control>
  <hp-field-error>Elige un plan.</hp-field-error>
</hp-field>
```

## Accesibilidad

`hp-field` garantiza vinculación semántica automática entre label, description, error y control, cumpliendo los estándares WAI-ARIA para Labels and Descriptions.
