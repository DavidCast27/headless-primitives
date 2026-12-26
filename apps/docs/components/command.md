# Command <span class="hp-badge">Nuevo</span>

Paleta de comandos (Cmd-K): un campo de búsqueda con ítems filtrados, agrupados y ejecutables con el teclado. Sigue el [patrón WAI-ARIA Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) con la lista siempre visible.

Ejecuta acciones, no guarda una elección. Para elegir un valor de un formulario usa [`hp-combobox`](./combobox.md) o [`hp-select`](./select.md).

## Demostración

### Sin estilos (solo base.css)

<div class="hp-demo-card">
  <hp-command label="Comandos sin estilos">
    <hp-command-input></hp-command-input>
    <hp-command-list>
      <hp-command-item value="new">Nuevo archivo</hp-command-item>
      <hp-command-item value="open">Abrir archivo</hp-command-item>
      <hp-command-item value="save">Guardar todo</hp-command-item>
    </hp-command-list>
    <hp-command-empty>Sin resultados.</hp-command-empty>
  </hp-command>
</div>

::: warning El ítem activo depende de tus estilos
Con `base.css` como única hoja, **no se ve qué ítem ejecutará `Enter`**. El foco se queda en el campo, así que `:focus` no sirve: estiliza `hp-command-item[data-state="active"]`, o usa `@headless-primitives/styles/command.css`.
:::

### Con estilos personalizados

<div class="hp-demo-card">
  <hp-command id="demo-command-grouped" class="demo-command" label="Comandos">
    <hp-command-input>
      <input type="text" placeholder="Escribe un comando..." />
    </hp-command-input>
    <hp-command-list>
      <hp-command-group label="Archivos">
        <hp-command-item value="new">Nuevo archivo</hp-command-item>
        <hp-command-item value="open">Abrir archivo</hp-command-item>
        <hp-command-item value="save">Guardar todo</hp-command-item>
        <hp-command-item value="delete" disabled>Eliminar archivo</hp-command-item>
      </hp-command-group>
      <hp-command-separator></hp-command-separator>
      <hp-command-group label="Vista">
        <hp-command-item value="sidebar">Mostrar barra lateral</hp-command-item>
        <hp-command-item value="terminal">Mostrar terminal</hp-command-item>
        <hp-command-item value="zoom-in">Acercar</hp-command-item>
        <hp-command-item value="zoom-out">Alejar</hp-command-item>
      </hp-command-group>
    </hp-command-list>
    <hp-command-empty>Sin resultados.</hp-command-empty>
  </hp-command>
  <span class="demo-command-output">Último comando: <output id="demo-command-executed">ninguno</output></span>
</div>

<CodeSnippet>

<Flavor only="css">

::: code-group

```html [index.html]
<hp-command id="palette" class="palette" label="Comandos">
  <hp-command-input>
    <input type="text" placeholder="Escribe un comando..." />
  </hp-command-input>
  <hp-command-list>
    <hp-command-group label="Archivos">
      <hp-command-item value="new">Nuevo archivo</hp-command-item>
      <hp-command-item value="open">Abrir archivo</hp-command-item>
      <hp-command-item value="save">Guardar todo</hp-command-item>
      <hp-command-item value="delete" disabled>Eliminar archivo</hp-command-item>
    </hp-command-group>
    <hp-command-separator></hp-command-separator>
    <hp-command-group label="Vista">
      <hp-command-item value="sidebar">Mostrar barra lateral</hp-command-item>
      <hp-command-item value="terminal">Mostrar terminal</hp-command-item>
      <hp-command-item value="zoom-in">Acercar</hp-command-item>
      <hp-command-item value="zoom-out">Alejar</hp-command-item>
    </hp-command-group>
  </hp-command-list>
  <hp-command-empty>Sin resultados.</hp-command-empty>
</hp-command>
```

```css [style.css]
.palette {
  max-width: 420px;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
}

.palette hp-command-input {
  border-bottom: 1px solid #cbd5e1;
}

.palette hp-command-input input {
  box-sizing: border-box;
  width: 100%;
  padding: 12px 16px;
  border: 0;
  border-radius: 12px 12px 0 0;
  background: transparent;
  font: inherit;
}

.palette hp-command-input input:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: -2px;
}

/* base.css makes the list scroll: it only needs a height */
.palette hp-command-list {
  max-height: 280px;
  padding: 6px;
  scroll-padding-block: 6px;
}

.palette [data-hp-command-group-heading] {
  padding: 8px 10px 4px;
  font-size: 12px;
  font-weight: 600;
}

.palette hp-command-item {
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
}

/* Focus stays in the input, so this is the only cue of the item that Enter runs */
.palette hp-command-item[data-state="active"] {
  background: #1d4ed8;
  color: #fff;
}

.palette hp-command-item[aria-disabled="true"] {
  opacity: 0.5;
  cursor: not-allowed;
}

.palette hp-command-separator {
  margin-block: 6px;
  border-top: 1px solid #cbd5e1;
}

.palette hp-command-empty,
.palette hp-command-loading {
  padding: 16px;
  text-align: center;
}

/* Forced colors remove backgrounds */
@media (forced-colors: active) {
  .palette hp-command-item[data-state="active"] {
    forced-color-adjust: none;
    background: Highlight;
    color: HighlightText;
  }
}
```

```js [main.js]
const palette = document.querySelector("#palette");

palette.addEventListener("hp-select", (event) => {
  // El evento burbujea y otros componentes también lo emiten
  if (event.target !== palette) return;
  console.log("Ejecutar:", event.detail.value);
});
```

:::

</Flavor>

<Flavor only="tailwind">

::: code-group

```html [index.html]
<hp-command class="max-w-md rounded-xl border border-slate-300" label="Comandos">
  <hp-command-input class="border-b border-slate-300">
    <input
      class="w-full rounded-t-xl px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2"
      type="text"
      placeholder="Escribe un comando..."
    />
  </hp-command-input>
  <hp-command-list class="max-h-64 p-1.5">
    <hp-command-item
      class="cursor-pointer rounded-md px-2.5 py-2 data-[state=active]:bg-blue-700 data-[state=active]:text-white aria-disabled:opacity-50"
      value="new"
    >
      Nuevo archivo
    </hp-command-item>
  </hp-command-list>
  <hp-command-empty class="p-4 text-center">Sin resultados.</hp-command-empty>
</hp-command>
```

:::

</Flavor>

</CodeSnippet>

### Dentro de un diálogo

El componente no incluye popup ni atajo global: ponlo dentro de [`hp-dialog`](./dialog.md), que se instala aparte, y registra tú el atajo.

<div class="hp-demo-card">
  <hp-dialog id="demo-command-dialog">
    <hp-dialog-trigger class="demo-command-trigger">Abrir paleta</hp-dialog-trigger>
    <hp-dialog-backdrop class="demo-command-backdrop"></hp-dialog-backdrop>
    <hp-dialog-content class="demo-command-dialog" aria-label="Paleta de comandos">
      <hp-command class="demo-command" label="Comandos">
        <hp-command-input>
          <input type="text" placeholder="Ir a..." />
        </hp-command-input>
        <hp-command-list>
          <hp-command-item value="home">Inicio</hp-command-item>
          <hp-command-item value="projects">Proyectos</hp-command-item>
          <hp-command-item value="settings">Configuración</hp-command-item>
        </hp-command-list>
        <hp-command-empty>Sin resultados.</hp-command-empty>
      </hp-command>
    </hp-dialog-content>
  </hp-dialog>
  <span class="demo-command-output">Último destino: <output id="demo-command-destination">ninguno</output></span>
</div>

::: info El atajo en esta página
Aquí `Cmd` + `K` y `Ctrl` + `K` abren el buscador de la documentación, así que la demo solo se abre con el botón. El código siguiente sí registra el atajo.
:::

::: code-group

```html [index.html]
<hp-dialog id="palette-dialog">
  <hp-dialog-trigger>Abrir paleta</hp-dialog-trigger>
  <hp-dialog-backdrop class="palette-backdrop"></hp-dialog-backdrop>
  <hp-dialog-content class="palette-dialog" aria-label="Paleta de comandos">
    <hp-command class="palette" label="Comandos">
      <hp-command-input>
        <input type="text" placeholder="Ir a..." />
      </hp-command-input>
      <hp-command-list>
        <hp-command-item value="home">Inicio</hp-command-item>
        <hp-command-item value="projects">Proyectos</hp-command-item>
        <hp-command-item value="settings">Configuración</hp-command-item>
      </hp-command-list>
      <hp-command-empty>Sin resultados.</hp-command-empty>
    </hp-command>
  </hp-dialog-content>
</hp-dialog>
```

```css [dialog.css]
.palette-backdrop {
  background: rgb(0 0 0 / 0.5);
}

/* base.css centers dialogs and animates `transform`. This moves the top edge to 15vh,
   so that the input stays in place while the results shrink */
.palette-dialog {
  width: min(32rem, 90vw);
  margin-top: -35vh;
  translate: 0 50%;
  border-radius: 12px;
  background: #fff;
}

/* The dialog sets the width */
.palette-dialog .palette {
  max-width: none;
}
```

```js [main.js]
const dialog = document.querySelector("#palette-dialog");
const palette = dialog.querySelector("hp-command");

document.addEventListener("keydown", (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
  event.preventDefault();
  dialog.open();
});

palette.addEventListener("hp-select", (event) => {
  if (event.target !== palette) return;
  dialog.close();
  console.log("Ir a:", event.detail.value);
});

// hp-close también burbujea desde los overlays anidados
dialog.addEventListener("hp-close", (event) => {
  if (event.target === dialog) palette.search = "";
});
```

:::

- `hp-dialog` pone el foco en el primer elemento enfocable. Deja el campo antes que cualquier botón.
- `Escape` cierra el diálogo: la paleta no lo intercepta.
- `search = ""` borra la búsqueda y vuelve siempre al primer ítem, aunque el campo ya estuviera vacío.

### Resultados asíncronos

Con `filter="none"` la paleta muestra todos los ítems que le des, sin filtrarlos. Escucha el evento nativo `input`, que burbujea hasta la raíz, y activa `loading` durante la petición.

<div class="hp-demo-card">
  <hp-command id="demo-command-async" class="demo-command" filter="none" label="Países">
    <hp-command-input>
      <input type="text" placeholder="Busca un país..." />
    </hp-command-input>
    <hp-command-list></hp-command-list>
    <hp-command-empty>Sin resultados.</hp-command-empty>
    <hp-command-loading>Buscando...</hp-command-loading>
  </hp-command>
</div>

::: code-group

```html [index.html]
<hp-command id="countries" class="palette" filter="none" label="Países">
  <hp-command-input>
    <input type="text" placeholder="Busca un país..." />
  </hp-command-input>
  <hp-command-list></hp-command-list>
  <hp-command-empty>Sin resultados.</hp-command-empty>
  <hp-command-loading>Buscando...</hp-command-loading>
</hp-command>
```

```js [main.js]
const palette = document.querySelector("#countries");
const list = palette.querySelector("hp-command-list");
let lastRequest = 0;

async function search(query) {
  const request = ++lastRequest;
  // Sin los resultados anteriores, Enter no puede ejecutar uno que ya no corresponde
  list.replaceChildren();
  palette.loading = true;

  try {
    const countries = await searchCountries(query); // tu petición: [{ code, name }]
    if (request !== lastRequest) return; // hay una búsqueda más reciente

    list.replaceChildren(
      ...countries.map(({ code, name }) => {
        const item = document.createElement("hp-command-item");
        item.value = code;
        item.textContent = name;
        return item;
      }),
    );
    palette.loading = false;
  } catch (error) {
    if (request !== lastRequest) return;
    palette.loading = false;
    console.error(error); // muestra aquí tu mensaje de error
  }
}

palette.addEventListener("input", (event) => search(event.target.value));
search("");
```

:::

Los ítems que añadas, edites o quites más tarde se detectan solos. Con otro valor de `filter`, también se filtran con la búsqueda actual.

::: warning Reiniciar no vuelve a buscar
Asignar `search` no dispara el evento nativo `input`. Si reinicias la paleta con `palette.search = ""`, llama también a tu función de búsqueda: `search("")`.
:::

### Filtro personalizado

Asigna una función a la propiedad `filter`, por ejemplo para encontrar ítems por un alias. Prueba con `dark` o `salir`.

<div class="hp-demo-card">
  <hp-command id="demo-command-aliases" class="demo-command" label="Comandos con alias">
    <hp-command-input>
      <input type="text" placeholder="Escribe un comando o un alias..." />
    </hp-command-input>
    <hp-command-list>
      <hp-command-item value="theme" data-aliases="dark oscuro apariencia">Cambiar tema</hp-command-item>
      <hp-command-item value="language" data-aliases="language traducción">Cambiar idioma</hp-command-item>
      <hp-command-item value="logout" data-aliases="salir logout">Cerrar sesión</hp-command-item>
    </hp-command-list>
    <hp-command-empty>Sin resultados.</hp-command-empty>
  </hp-command>
</div>

::: code-group

```html [index.html]
<hp-command id="aliases" class="palette" label="Comandos con alias">
  <hp-command-input>
    <input type="text" placeholder="Escribe un comando o un alias..." />
  </hp-command-input>
  <hp-command-list>
    <hp-command-item value="theme" data-aliases="dark oscuro apariencia">
      Cambiar tema
    </hp-command-item>
    <hp-command-item value="language" data-aliases="language traducción">
      Cambiar idioma
    </hp-command-item>
    <hp-command-item value="logout" data-aliases="salir logout">Cerrar sesión</hp-command-item>
  </hp-command-list>
  <hp-command-empty>Sin resultados.</hp-command-empty>
</hp-command>
```

```js [main.js]
document.querySelector("#aliases").filter = (text, query, item) => {
  const search = query.toLowerCase();
  if (text.toLowerCase().includes(search)) return 2; // el texto pesa más que un alias
  return item.dataset.aliases?.includes(search) ? 1 : 0;
};
```

:::

## Instalación

::: code-group

```bash [pnpm]
pnpm add @headless-primitives/command @headless-primitives/utils
```

```bash [npm]
npm install @headless-primitives/command @headless-primitives/utils
```

```bash [yarn]
yarn add @headless-primitives/command @headless-primitives/utils
```

```bash [bun]
bun add @headless-primitives/command @headless-primitives/utils
```

:::

```js
import "@headless-primitives/utils/base.css";
import "@headless-primitives/command";
```

::: warning React con SSR
Importa `@headless-primitives/command` después de la hidratación, por ejemplo con `import()` dentro de un `useEffect`. El componente crea nodos, como el encabezado de un grupo, y si lo hace antes, React detecta que el HTML no coincide.
:::

Los estilos opcionales están en otro paquete, `@headless-primitives/styles`:

```js
import "@headless-primitives/styles/command.css";
```

## Features

- 🔎 Búsqueda aproximada, exacta, desactivada o con tu propia función.
- ⌨️ Control completo con el teclado sin que el foco salga del campo.
- ♿️ Roles, relaciones ARIA y anuncios de estado gestionados por el componente.
- ⚡️ Ítems dinámicos y resultados asíncronos, sin mover tus nodos del DOM.
- 🎨 Sin estilos visuales (Headless).

## Anatomía

```html
<hp-command>
  <hp-command-input></hp-command-input>
  <hp-command-list>
    <hp-command-group>
      <hp-command-item></hp-command-item>
    </hp-command-group>
    <hp-command-separator></hp-command-separator>
  </hp-command-list>
  <hp-command-empty></hp-command-empty>
  <hp-command-loading></hp-command-loading>
</hp-command>
```

Los grupos y separadores son opcionales. `hp-command-empty` y `hp-command-loading` van **al lado de la lista, no dentro**: un `listbox` solo puede contener opciones y grupos.

## API Reference

### `hp-command`

Raíz. Guarda la búsqueda, filtra los ítems y decide cuál está activo. Una paleta anidada en otra es independiente.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo                                                    | Por Defecto | Descripción                                                                               |
| -------------------- | ------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------- |
| `value`              | `string`                                                | `""`        | Valor del ítem **activo**, no del último ejecutado. `""` si no hay ninguno                |
| `filter`             | `"fuzzy" \| "exact" \| "none" \| CommandFilterFunction` | `"fuzzy"`   | Cómo se filtran los ítems. La función solo se puede asignar como propiedad                |
| `loop`               | `boolean`                                               | `true`      | Las flechas pasan del último ítem al primero y viceversa. Se desactiva con `loop="false"` |
| `loading`            | `boolean`                                               | `false`     | Muestra `hp-command-loading`, oculta `hp-command-empty` y marca la lista como ocupada     |
| `label`              | `string`                                                | `""`        | Nombre accesible del campo y de la lista, si no tienen otro                               |
| `search`             | `string`                                                | `""`        | Búsqueda actual. Solo propiedad, sin atributo. `""` reinicia la paleta                    |

**`value` puede quedar pendiente.** Si le asignas un valor que todavía no tiene un ítem visible y habilitado, se aplica cuando aparezca, salvo que antes el usuario escriba, navegue o apunte a un ítem. Mientras tanto, `value` devuelve el del ítem que está activo.

#### Eventos

| Evento         | Detalle             | Descripción                                                                            |
| -------------- | ------------------- | -------------------------------------------------------------------------------------- |
| `hp-select`    | `{ value: string }` | Se ejecuta un ítem con `Enter` o clic                                                  |
| `hp-highlight` | `{ value: string }` | El ítem activo cambia por el teclado, el puntero, la búsqueda o un cambio en los ítems |

- **Los emite la raíz**, no el ítem: `event.target` es el `hp-command`.
- **Comprueba `event.target`.** Otros componentes, como `hp-tree`, emiten un evento con el mismo nombre, y también burbujea. No lo confundas con el componente [`hp-select`](./select.md).
- **Las asignaciones son silenciosas.** Cambiar `value`, `search`, `filter` o `loading` por código no emite `hp-highlight`, y la activación inicial tampoco.
- Para reaccionar a la búsqueda, escucha el evento nativo `input`.

#### Filtrado

| `filter`  | Comportamiento                                                                                                                               |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `"fuzzy"` | Los caracteres aparecen en orden, aunque no estén juntos. Puntúan más los seguidos, los inicios de palabra y las coincidencias más tempranas |
| `"exact"` | El texto contiene la búsqueda completa. No exige que sean iguales                                                                            |
| `"none"`  | Se muestran todos los ítems, para resultados que ya filtró un servidor                                                                       |
| Función   | `(text, query, item) => number \| boolean`. `0` y `false` ocultan el ítem; un número mayor puntúa mejor                                      |

- **Se busca en el texto del ítem, no en su `value`.** Cuenta todo el texto que contiene, incluido el de un atajo como `⌘N`.
- `"fuzzy"` y `"exact"` ignoran mayúsculas y acentos: `sesion` encuentra "Cerrar sesión". Tu función recibe los textos sin normalizar.
- **Los ítems conservan su orden.** La puntuación solo decide cuál queda activo: el mejor habilitado, o el primero en caso de empate.
- Con la búsqueda vacía se muestran todos y no se llama a tu función.

#### Atributos ARIA gestionados automáticamente

- `role="status"` - En una región oculta que crea la raíz. Copia el texto de `hp-command-empty` o `hp-command-loading` cuando se muestran, para que los lectores de pantalla lo anuncien.

### `hp-command-input`

Contenedor del campo de búsqueda. Usa el `<input>` que contenga; si no hay ninguno, crea uno.

#### Atributos ARIA gestionados automáticamente

Se aplican al `<input>`:

- `role="combobox"`, `aria-autocomplete="list"` y `autocomplete="off"`.
- `aria-expanded` - `"true"` mientras haya algún ítem visible.
- `aria-controls` - El `id` de la lista.
- `aria-activedescendant` - El `id` del ítem activo.
- `aria-label` - El `label` de la raíz, salvo que el campo tenga un `<label>`, `aria-label` o `aria-labelledby`.

### `hp-command-list`

La lista desplazable. Limita su altura con `max-height`.

#### Atributos ARIA gestionados automáticamente

- `role="listbox"`.
- `tabindex="-1"` - Los navegadores enfocan con `Tab` las áreas desplazables; así queda fuera del orden de tabulación. Si defines otro `tabindex`, se respeta.
- `aria-busy="true"` - Mientras `loading` esté activo.
- `aria-label` - El `label` de la raíz, salvo que definas `aria-label` o `aria-labelledby`.

### `hp-command-group`

Agrupa ítems. Se oculta cuando ninguno coincide.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo     | Por Defecto | Descripción                                     |
| -------------------- | -------- | ----------- | ----------------------------------------------- |
| `label`              | `string` | `""`        | Crea un encabezado visible y da nombre al grupo |

#### Atributos ARIA gestionados automáticamente

- `role="group"`.
- `aria-labelledby` - El `id` del encabezado, salvo que definas `aria-label` o `aria-labelledby`.
- `role="presentation"` - En el encabezado que crea `label`.

### `hp-command-item`

Una acción. No pongas controles interactivos dentro: un `option` no debe contenerlos.

#### Atributos / Propiedades

| Atributo / Propiedad | Tipo      | Por Defecto       | Descripción                                                  |
| -------------------- | --------- | ----------------- | ------------------------------------------------------------ |
| `value`              | `string`  | El texto del ítem | Identifica la acción en los eventos                          |
| `disabled`           | `boolean` | `false`           | Se muestra si coincide, pero no se puede activar ni ejecutar |

**Para ocultar un ítem**, quítalo del DOM o usa el atributo `hidden`, en él o en su grupo. Con `display: none` en línea, como hace `v-show` de Vue, la paleta lo sigue contando y `Enter` podría ejecutarlo.

#### Atributos ARIA gestionados automáticamente

- `role="option"`.
- `aria-selected` - `"true"` solo en el ítem activo.
- `aria-disabled="true"` si está deshabilitado.
- `data-state` - `"active"` | `"inactive"`.

### `hp-command-separator`

Separador visual. Se oculta mientras haya una búsqueda. Recibe `aria-hidden="true"`, porque un `listbox` no puede contener separadores.

### `hp-command-empty`

Mensaje que aparece cuando no hay ítems visibles y `loading` está desactivado.

### `hp-command-loading`

Mensaje que aparece mientras `loading` esté activo.

### Estilos

#### Atributos `data-*`

| Atributo                          | Elementos                                                             | Descripción                                     |
| --------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------- |
| `data-state="active \| inactive"` | `hp-command-item`                                                     | Si es el ítem activo                            |
| `data-hidden`                     | Ítems, grupos, separadores, `hp-command-empty` y `hp-command-loading` | El elemento no se muestra. `base.css` lo oculta |
| `data-hp-component`               | Todos                                                                 | Nombre de la pieza, por ejemplo `command-item`  |
| `data-hp-command-group-heading`   | Encabezado del grupo                                                  | Parte creada por el componente                  |
| `data-hp-command-status`          | Región de estado                                                      | Parte creada por el componente. No la estilices |

#### Cambiar `display`

`base.css` no usa capas (`@layer`), y eso afecta a utilidades como las de Tailwind CSS v4, que sí están en una:

- **Una utilidad de `display` en una capa, como `flex`, no tiene efecto**: gana la regla de `base.css`. Aplícala a un elemento dentro del ítem o usa CSS fuera de las capas.
- **No uses `!important` en una capa**, como `flex!`: gana a la regla que oculta los ítems filtrados y los mostraría.

#### Tokens de los estilos opcionales

| Variable                       | Por Defecto        | Descripción                                     |
| ------------------------------ | ------------------ | ----------------------------------------------- |
| `--hp-command-list-max-height` | `min(20rem, 60vh)` | Altura a partir de la cual la lista se desplaza |

## Accesibilidad

Adhiere al [patrón WAI-ARIA Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) con `aria-activedescendant`: el foco del DOM se queda en el campo y el ítem activo se comunica por su `id`.

- **Nombra la paleta** con `label`, o con un `<label>` asociado a tu `<input>`. Un `placeholder` no es un nombre.
- **Haz visible el ítem activo**, también con colores forzados. Es la única señal de lo que ejecutará `Enter`.
- **Incluye `hp-command-empty` y `hp-command-loading`** si aplican: sin ellos no se anuncia nada.

### Navegación por teclado

| Tecla          | Acción                                                                          |
| -------------- | ------------------------------------------------------------------------------- |
| `ArrowDown`    | Activa el siguiente ítem habilitado. Con `loop`, vuelve al primero              |
| `ArrowUp`      | Activa el ítem habilitado anterior. Con `loop`, vuelve al último                |
| `Home` / `End` | Activa el primer o el último ítem habilitado. **No mueven el cursor del campo** |
| `Enter`        | Ejecuta el ítem activo. No envía el formulario que contenga la paleta           |
| `Escape`       | No se gestiona, para que un diálogo contenedor pueda cerrarse                   |

Las combinaciones con `Shift`, `Ctrl`, `Alt` o `Cmd` conservan su comportamiento nativo: `Shift` + `Home` selecciona texto. Mientras se compone texto con un IME, las teclas no controlan la paleta.

Con el puntero, moverse sobre un ítem lo activa y un clic lo ejecuta, sin quitar el foco del campo.

<script setup>
import { onMounted } from "vue";

const COUNTRIES = [
  { code: "ar", name: "Argentina" },
  { code: "cl", name: "Chile" },
  { code: "co", name: "Colombia" },
  { code: "ec", name: "Ecuador" },
  { code: "py", name: "Paraguay" },
  { code: "uy", name: "Uruguay" },
];

// Simulates a server that filters and takes a while to answer
function searchCountries(query) {
  const text = query.trim().toLowerCase();
  const results = COUNTRIES.filter(({ name }) => name.toLowerCase().includes(text));
  return new Promise((resolve) => setTimeout(() => resolve(results), 600));
}

function showSelection(palette, output) {
  palette.addEventListener("hp-select", (event) => {
    if (event.target === palette) output.textContent = event.detail.value;
  });
}

function setupAsync(palette) {
  const list = palette.querySelector("hp-command-list");
  let lastRequest = 0;

  async function search(query) {
    const request = ++lastRequest;
    list.replaceChildren();
    palette.loading = true;
    const countries = await searchCountries(query);
    if (request !== lastRequest) return;
    list.replaceChildren(
      ...countries.map(({ code, name }) => {
        const item = document.createElement("hp-command-item");
        item.value = code;
        item.textContent = name;
        return item;
      }),
    );
    palette.loading = false;
  }

  palette.addEventListener("input", (event) => search(event.target.value));
  search("");
}

onMounted(() => {
  showSelection(
    document.querySelector("#demo-command-grouped"),
    document.querySelector("#demo-command-executed"),
  );

  const dialog = document.querySelector("#demo-command-dialog");
  const dialogPalette = dialog.querySelector("hp-command");
  showSelection(dialogPalette, document.querySelector("#demo-command-destination"));
  dialogPalette.addEventListener("hp-select", (event) => {
    if (event.target === dialogPalette) dialog.close();
  });
  dialog.addEventListener("hp-close", (event) => {
    if (event.target === dialog) dialogPalette.search = "";
  });

  setupAsync(document.querySelector("#demo-command-async"));

  document.querySelector("#demo-command-aliases").filter = (text, query, item) => {
    const search = query.toLowerCase();
    if (text.toLowerCase().includes(search)) return 2;
    return item.dataset.aliases?.includes(search) ? 1 : 0;
  };
});
</script>
