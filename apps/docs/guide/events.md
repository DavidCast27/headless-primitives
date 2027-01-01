# Eventos

Todos los eventos de Headless Primitives son **Custom Events nativos del navegador**. Usan el prefijo `hp-` para evitar colisiones con eventos del DOM estándar. Todos tienen `bubbles: true` y `composed: true` salvo que se indique lo contrario.

## Referencia rápida

| Componente                 | Evento            | Detalle                                                                              | Disparado cuando                  |
| :------------------------- | :---------------- | :----------------------------------------------------------------------------------- | :-------------------------------- |
| `hp-button`                | `hp-change`       | `{ pressed: boolean }`                                                               | Cambia `aria-pressed`             |
| `hp-checkbox`              | `hp-change`       | `{ checked: boolean \| "mixed" }`                                                    | Cambia el estado checked          |
| `hp-switch`                | `hp-change`       | `{ checked: boolean }`                                                               | Cambia el estado on/off           |
| `hp-radio-group`           | `hp-change`       | `{ value: string }`                                                                  | Cambia la opción seleccionada     |
| `hp-toggle-group`          | `hp-change`       | `{ value: string[] }`                                                                | Cambia la selección del grupo     |
| `hp-toggle`                | `hp-change`       | `{ pressed: boolean }`                                                               | Cambia un toggle suelto           |
| `hp-toggle`                | `hp-toggle-press` | `{ value: string }`                                                                  | El usuario activa un toggle       |
| `hp-tabs`                  | `hp-change`       | `{ value: string }`                                                                  | Cambia la pestaña activa          |
| `hp-accordion`             | `hp-change`       | `{ open: boolean, value: string }`                                                   | Cambia cualquier panel            |
| `hp-accordion-item`        | `hp-open`         | `{ value: string }`                                                                  | Un panel se expande               |
| `hp-accordion-item`        | `hp-close`        | `{ value: string }`                                                                  | Un panel se colapsa               |
| `hp-collapsible`           | `hp-change`       | `{ open: boolean }`                                                                  | Cambia el estado                  |
| `hp-collapsible`           | `hp-open`         | `{ value: boolean }`                                                                 | Se abre                           |
| `hp-collapsible`           | `hp-close`        | `{ value: boolean }`                                                                 | Se cierra                         |
| `hp-dialog`                | `hp-open`         | —                                                                                    | El dialog se abre                 |
| `hp-dialog`                | `hp-close`        | —                                                                                    | El dialog se cierra               |
| `hp-alert-dialog`          | `hp-open`         | —                                                                                    | Se abre                           |
| `hp-alert-dialog`          | `hp-close`        | —                                                                                    | Se cierra                         |
| `hp-alert-dialog`          | `hp-cancel`       | —                                                                                    | El usuario activa cancel          |
| `hp-alert-dialog`          | `hp-action`       | —                                                                                    | El usuario activa action          |
| `hp-drawer`                | `hp-show`         | —                                                                                    | El drawer se abre                 |
| `hp-drawer`                | `hp-hide`         | —                                                                                    | El drawer se cierra               |
| `hp-popover`               | `hp-open`         | —                                                                                    | El popover se abre                |
| `hp-popover`               | `hp-close`        | —                                                                                    | El popover se cierra              |
| `hp-tooltip`               | `hp-open`         | —                                                                                    | El tooltip aparece                |
| `hp-tooltip`               | `hp-close`        | —                                                                                    | El tooltip desaparece             |
| `hp-pin-input`             | `hp-change`       | `{ value: string }`                                                                  | Cambia cualquier dígito           |
| `hp-pin-input`             | `hp-complete`     | `{ value: string }`                                                                  | Todos los campos completados      |
| `hp-slider`                | `hp-input`        | `{ value: number }`                                                                  | Mientras se arrastra              |
| `hp-slider`                | `hp-change`       | `{ value: number }`                                                                  | Al soltar o usar teclado          |
| `hp-color-picker`          | `hp-input`        | `{ value: string, format: string, channels: { h, s, b, a } }`                        | Cada cambio del usuario           |
| `hp-color-picker`          | `hp-change`       | `{ value: string, format: string, channels: { h, s, b, a } }`                        | El color se confirma              |
| `hp-color-swatch`          | `hp-select`       | `{ value: string }`                                                                  | Se activa fuera de un picker      |
| `hp-command`               | `hp-select`       | `{ value: string }`                                                                  | Se ejecuta un ítem                |
| `hp-command`               | `hp-highlight`    | `{ value: string }`                                                                  | Cambia el ítem activo             |
| `hp-tree`                  | `hp-select`       | `{ value: string, item: HTMLElement }` / `{ value, item, selectedValues: string[] }` | Se selecciona un ítem             |
| `hp-tree-item`             | `hp-expand`       | `{ value: string, item: HTMLElement }`                                               | Un nodo se expande                |
| `hp-tree-item`             | `hp-collapse`     | `{ value: string, item: HTMLElement }`                                               | Un nodo se colapsa                |
| `hp-stepper`               | `hp-change`       | `{ value: number, prev: number }`                                                    | Cambia el paso activo             |
| `hp-stepper`               | `hp-complete`     | `{ steps: number }`                                                                  | El wizard se completa             |
| `hp-navigation-menu`       | `hp-open`         | `{ value: string }`                                                                  | Un panel flyout se abre           |
| `hp-navigation-menu`       | `hp-close`        | `{ value: string }`                                                                  | Un panel flyout se cierra         |
| `hp-tag`                   | `hp-remove`       | `{ value: string }`                                                                  | Se pide eliminar un tag           |
| `hp-menubar`               | `hp-value-change` | `{ value: string }`                                                                  | Se abre, cambia o cierra un menú  |
| `hp-menubar-item`          | `hp-select`       | `{ value: string, label: string \| null, item: HTMLElement }`                        | Se activa un ítem                 |
| `hp-menubar-checkbox-item` | `hp-change`       | `{ checked: boolean }`                                                               | El usuario lo marca o desmarca    |
| `hp-menubar-checkbox-item` | `hp-select`       | `{ value: string, label: string \| null, item: HTMLElement }`                        | Se activa, después de `hp-change` |
| `hp-menubar-radio-group`   | `hp-change`       | `{ value: string }`                                                                  | Cambia la opción seleccionada     |
| `hp-menubar-radio-item`    | `hp-select`       | `{ value: string, label: string \| null, item: HTMLElement }`                        | Se activa un ítem                 |
| `hp-hover-card`            | `hp-open-change`  | `{ open: boolean }`                                                                  | El usuario la abre o cierra       |

---

## Escuchar eventos

### addEventListener estándar

```js
const checkbox = document.querySelector("hp-checkbox");

checkbox.addEventListener("hp-change", (event) => {
  console.log(event.detail.checked); // true | false | "mixed"
});
```

### Delegación desde un contenedor

Todos los eventos tienen `bubbles: true`, por lo que puedes escucharlos en un elemento padre:

```js
// Escucha todos los cambios del formulario desde un solo listener
document.querySelector("form").addEventListener("hp-change", (event) => {
  const component = event.target;
  console.log(component.tagName, event.detail);
});
```

### Con frameworks

**Vue**

```html
<hp-checkbox @hp-change="onCheckboxChange" />
```

**React** (usar `ref` porque React no maneja Custom Events nativamente)

```jsx
const ref = useRef(null);

useEffect(() => {
  const el = ref.current;
  const handler = (e) => console.log(e.detail);
  el.addEventListener("hp-change", handler);
  return () => el.removeEventListener("hp-change", handler);
}, []);

return <hp-checkbox ref={ref} />;
```

---

## Detalle de eventos por componente

### `hp-button`

Solo dispara `hp-change` si el atributo `aria-pressed` está presente (modo toggle):

```js
const btn = document.querySelector("hp-button");

btn.addEventListener("hp-change", (e) => {
  console.log(e.detail.pressed); // boolean
});
```

```html
<!-- Sin aria-pressed: solo dispara click nativo -->
<hp-button>Enviar</hp-button>

<!-- Con aria-pressed: dispara hp-change en cada activación -->
<hp-button aria-pressed="false">Favorito</hp-button>
```

### `hp-checkbox`

```js
document.querySelector("hp-checkbox").addEventListener("hp-change", (e) => {
  // e.detail.checked puede ser true, false, o "mixed" (indeterminate)
  console.log(e.detail.checked);
});
```

Puedes también llamar al método `toggle()` directamente para disparar el evento programáticamente:

```js
document.querySelector("hp-checkbox").toggle();
```

### `hp-switch`

```js
document.querySelector("hp-switch").addEventListener("hp-change", (e) => {
  console.log(e.detail.checked); // boolean
});
```

Igual que checkbox, expone `toggle()`:

```js
document.querySelector("hp-switch").toggle();
```

### `hp-radio-group`

El evento se dispara en el grupo, no en el radio individual:

```js
document.querySelector("hp-radio-group").addEventListener("hp-change", (e) => {
  console.log(e.detail.value); // string — el value del radio seleccionado
});
```

### `hp-tabs`

```js
document.querySelector("hp-tabs").addEventListener("hp-change", (e) => {
  console.log(e.detail.value); // string — el value del tab activo
});
```

### `hp-accordion`

Los eventos se disparan tanto en el item (específico) como en el acordeón padre (general):

```js
// Escuchar cualquier cambio desde el contenedor
document.querySelector("hp-accordion").addEventListener("hp-change", (e) => {
  console.log(e.detail.open); // boolean
  console.log(e.detail.value); // string — el value del item que cambió
});

// Escuchar apertura/cierre específico en un item
document.querySelector("hp-accordion-item").addEventListener("hp-open", (e) => {
  console.log("Abierto:", e.detail.value);
});

document.querySelector("hp-accordion-item").addEventListener("hp-close", (e) => {
  console.log("Cerrado:", e.detail.value);
});
```

### `hp-collapsible`

```js
const collapsible = document.querySelector("hp-collapsible");

collapsible.addEventListener("hp-change", (e) => {
  console.log(e.detail.open); // boolean
});

collapsible.addEventListener("hp-open", () => console.log("abierto"));
collapsible.addEventListener("hp-close", () => console.log("cerrado"));
```

### `hp-toggle-group`

El grupo dispara `hp-change` con el array completo de valores activos. Cada toggle dispara `hp-toggle-press` con su propio valor:

```js
// Cambio en el grupo
document.querySelector("hp-toggle-group").addEventListener("hp-change", (e) => {
  console.log(e.detail.value); // string[] — ej. ["bold", "italic"]
});

// Activación individual
document.querySelector("hp-toggle").addEventListener("hp-toggle-press", (e) => {
  console.log(e.detail.value); // string — el value del toggle
});
```

### `hp-toggle`

Fuera de un grupo, el toggle es dueño de su estado y emite `hp-change`:

```js
document.querySelector("hp-toggle").addEventListener("hp-change", (e) => {
  console.log(e.detail.pressed); // boolean
});
```

### Eventos de las capas

Los componentes que abren algo sobre la página avisan cuando se cierran, sea con una tecla, con una pulsación fuera o porque se cerró el componente que los contiene. [Capas dentro de capas](/guide/layers) explica qué cierra cada una.

- **El evento de una capa burbujea por las que la contienen.** Un `hp-close` que llega a un diálogo puede ser de un select que está dentro. Comprueba `event.target`:

  ```js
  dialog.addEventListener("hp-close", (e) => {
    if (e.target !== dialog) return;
    console.log("dialog cerrado");
  });
  ```

- **Al cerrarse una capa, primero llegan los eventos de las que tiene dentro**, la de encima primero, y después el suyo.
- **El foco ya volvió a su lugar** cuando llega el evento. Si un listener lo mueve a otro elemento, se queda ahí. `hp-menubar` es la excepción: con `Escape`, `hp-value-change` llega antes de que el foco vuelva al trigger. Además, si un listener mueve el foco, el trigger lo recupera, tanto con `Escape` como al activar un item con `Enter`.
- **Con un clic fuera, el evento llega después de todos los manejadores de ese clic**, en la siguiente tarea. En `hp-dropdown-menu`, `hp-context-menu` y `hp-menubar` llega antes, al empezar la pulsación.
- Cerrar desde código también emite el evento, salvo en `hp-menubar` y `hp-hover-card`.

### `hp-dialog`

```js
const dialog = document.querySelector("hp-dialog");

dialog.addEventListener("hp-open", (e) => {
  if (e.target === dialog) console.log("dialog abierto");
});
dialog.addEventListener("hp-close", (e) => {
  if (e.target === dialog) console.log("dialog cerrado");
});
```

### `hp-alert-dialog`

Además de `hp-open` / `hp-close`, expone `hp-cancel` y `hp-action` para reaccionar a la decisión del usuario antes del cierre.

```js
const alert = document.querySelector("hp-alert-dialog");

alert.addEventListener("hp-open", () => console.log("alert abierto"));
alert.addEventListener("hp-cancel", () => console.log("usuario canceló"));
alert.addEventListener("hp-action", async () => {
  await fetch("/api/destroy", { method: "POST" });
  // hp-close se dispara automáticamente después de hp-action
});
alert.addEventListener("hp-close", () => console.log("alert cerrado"));
```

### `hp-drawer`

A diferencia del dialog, el drawer usa `hp-show` / `hp-hide` para evitar colisión con otros overlays que puedan estar activos simultáneamente. También puedes controlarlo mediante su API imperativa:

```js
const drawer = document.querySelector("hp-drawer");

drawer.addEventListener("hp-show", () => console.log("drawer visible"));
drawer.addEventListener("hp-hide", () => console.log("drawer oculto"));

// API imperativa
drawer.show();
drawer.hide();
drawer.toggle();
console.log(drawer.isOpen); // boolean
```

El evento `hp-hide` también puede dispararse programáticamente desde cualquier hijo, lo que permite botones de cierre personalizados:

```js
// Cierre desde un botón interno
closeBtn.addEventListener("click", () => {
  closeBtn
    .closest("hp-drawer")
    .dispatchEvent(new CustomEvent("hp-hide", { bubbles: true, composed: true }));
});
```

### `hp-hover-card`

Emite `hp-open-change` cuando el usuario abre o cierra la tarjeta, no al asignar `open`. El evento burbujea, así que ignora los de tarjetas anidadas:

```js
const card = document.querySelector("hp-hover-card");

card.addEventListener("hp-open-change", (e) => {
  if (e.target !== card) return;
  console.log(e.detail.open);
});
```

### `hp-popover`

```js
const popover = document.querySelector("hp-popover");

popover.addEventListener("hp-open", () => console.log("popover visible"));
popover.addEventListener("hp-close", () => console.log("popover oculto"));
```

Úsalo para lanzar lógica de posicionamiento dinámico cuando el popover aparece:

```js
popover.addEventListener("hp-open", () => {
  const content = popover.querySelector("hp-popover-content");
  const trigger = popover.querySelector("hp-popover-trigger");
  // calcular posición y aplicar top/left...
});
```

### `hp-tooltip`

```js
const tooltip = document.querySelector("hp-tooltip");

tooltip.addEventListener("hp-open", () => console.log("tooltip visible"));
tooltip.addEventListener("hp-close", () => console.log("tooltip oculto"));
```

### `hp-pin-input`

Emite `hp-change` en cada pulsación de tecla y `hp-complete` cuando todos los campos tienen valor:

```js
const pin = document.querySelector("hp-pin-input");

pin.addEventListener("hp-change", (e) => {
  console.log("Valor parcial:", e.detail.value); // string — ej. "12"
});

pin.addEventListener("hp-complete", (e) => {
  console.log("PIN completo:", e.detail.value); // string — ej. "1234"
  // verificar OTP, desbloquear formulario, etc.
});
```

El valor es siempre un `string` con la concatenación de los campos rellenados. Los campos vacíos no se incluyen:

```js
// Pin de 4 dígitos con solo 2 campos rellenos → "12"
// Pin de 4 dígitos completo → "1234"
pin.addEventListener("hp-change", (e) => {
  submitBtn.disabled = e.detail.value.length < pin.length;
});
```

### `hp-slider`

Emite dos eventos distintos: `hp-input` se dispara continuamente mientras se arrastra (ideal para actualizaciones en tiempo real), y `hp-change` una sola vez al soltar o al usar el teclado (ideal para persistir el valor):

```js
const slider = document.querySelector("hp-slider");

slider.addEventListener("hp-input", (e) => {
  console.log("Moviendo:", e.detail.value); // número
});

slider.addEventListener("hp-change", (e) => {
  console.log("Valor final:", e.detail.value); // número
});
```

Cuando se usa el atributo `show-value`, el valor visible se actualiza automáticamente sin necesidad de JS. Los eventos son útiles para sincronizar con estado externo:

```js
// Sincronizar con una variable de estado
slider.addEventListener("hp-change", (e) => {
  appState.volume = e.detail.value;
});
```

### `hp-color-picker`

Emite `hp-input` con cada cambio del usuario y `hp-change` cuando el color se confirma: al soltar, con cada tecla, al aplicar el texto o al elegir una muestra. Los cambios por código no emiten eventos:

```js
const picker = document.querySelector("hp-color-picker");

picker.addEventListener("hp-input", (e) => {
  console.log("Moviendo:", e.detail.value); // string — ej. "#3b82f6"
});

picker.addEventListener("hp-change", (e) => {
  if (e.target !== picker) return; // evento de otro componente anidado
  console.log("Color final:", e.detail.value);
  console.log("Canales HSB:", e.detail.channels); // { h, s, b, a }
});
```

`hp-color-area`, `hp-color-slider` y `hp-color-input` emiten los mismos eventos solo cuando están fuera de un picker. Una muestra `selectable` fuera de un picker emite `hp-select`:

```js
document.querySelector("hp-color-swatch").addEventListener("hp-select", (e) => {
  console.log(e.detail.value); // string — el color de la muestra
});
```

### `hp-command`

La raíz emite `hp-select` al ejecutar un ítem con `Enter` o clic, y `hp-highlight` cuando el ítem activo cambia por el teclado, el puntero, la búsqueda o un cambio en los ítems. Asignar una propiedad no emite eventos:

```js
const palette = document.querySelector("hp-command");

palette.addEventListener("hp-select", (e) => {
  if (e.target !== palette) return; // otros componentes también emiten hp-select
  console.log("Ejecutar:", e.detail.value);
});

palette.addEventListener("hp-highlight", (e) => {
  if (e.target !== palette) return;
  console.log("Ítem activo:", e.detail.value); // "" si no hay ninguno
});
```

### `hp-tag-group`

Cada `hp-tag` `removable` emite `hp-remove` cuando el usuario pide eliminarlo. El componente no lo quita: hazlo tú. El evento burbujea, así que ignora los de grupos anidados:

```js
const group = document.querySelector("hp-tag-group");

group.addEventListener("hp-remove", (e) => {
  if (e.target.closest("hp-tag-group") !== group) return;
  e.target.remove(); // e.detail.value identifica al tag
});
```

### `hp-tree`

El árbol emite `hp-select` cuando el usuario selecciona un ítem, y los ítems emiten `hp-expand` / `hp-collapse` al abrirse o cerrarse:

```js
const tree = document.querySelector("hp-tree");

// Selección única (comportamiento por defecto)
tree.addEventListener("hp-select", (e) => {
  console.log("Seleccionado:", e.detail.value); // string
  console.log("Elemento:", e.detail.item); // HTMLElement
});

// Expansión / colapso — escuchar desde el árbol gracias a bubbles: true
tree.addEventListener("hp-expand", (e) => {
  console.log("Expandido:", e.detail.value);
});

tree.addEventListener("hp-collapse", (e) => {
  console.log("Colapsado:", e.detail.value);
});
```

En modo **multi-select** (`multi-select` attribute), `hp-select` incluye además `selectedValues`:

```js
const tree = document.querySelector("hp-tree[multi-select]");

tree.addEventListener("hp-select", (e) => {
  console.log("Último clic:", e.detail.value);
  console.log("Todos seleccionados:", e.detail.selectedValues); // string[]
});

// También disponible como método
console.log(tree.getSelectedValues()); // Set<string>
```

### `hp-stepper`

Emite `hp-change` en cada avance o retroceso, y `hp-complete` cuando el usuario pulsa `hp-stepper-finish` (o se llama `complete()` programáticamente):

```js
const stepper = document.querySelector("hp-stepper");

stepper.addEventListener("hp-change", (e) => {
  console.log("Paso actual:", e.detail.value); // number — índice 0-based
  console.log("Paso anterior:", e.detail.prev); // number
});

stepper.addEventListener("hp-complete", (e) => {
  console.log("Wizard completado. Total de pasos:", e.detail.steps);
  // enviar formulario, redirigir, mostrar pantalla de éxito…
});
```

Puedes también controlar la navegación programáticamente:

```js
stepper.next(); // avanza un paso
stepper.prev(); // retrocede un paso
stepper.goTo(2); // salta al paso con índice 2
stepper.complete(); // completa el wizard (dispara hp-complete)
```

### `hp-navigation-menu`

Emite `hp-open` cuando un panel flyout se abre y `hp-close` cuando se cierra. Ambos incluyen el `value` del ítem que cambió — el mismo string que se pasa al atributo `value` del `hp-navigation-menu-item`.

```js
const nav = document.querySelector("hp-navigation-menu");

nav.addEventListener("hp-open", (e) => {
  console.log("Panel abierto:", e.detail.value); // ej. "productos"
});

nav.addEventListener("hp-close", (e) => {
  console.log("Panel cerrado:", e.detail.value); // ej. "productos"
});
```

Cuando el usuario pasa de un panel a otro directamente, se disparan ambos eventos en secuencia: primero `hp-close` del panel anterior y luego `hp-open` del nuevo:

```js
nav.addEventListener("hp-close", (e) => {
  console.log("Cerrado:", e.detail.value); // "productos"
});
nav.addEventListener("hp-open", (e) => {
  console.log("Abierto:", e.detail.value); // "soluciones"
});
```

La API imperativa permite controlar el menú desde código:

```js
const nav = document.querySelector("hp-navigation-menu");

nav.open("productos"); // abre el panel con value="productos"
nav.close(); // cierra el panel activo
nav.toggle("recursos"); // alterna: abre si estaba cerrado, cierra si estaba abierto

console.log(nav.value); // string — value del panel abierto, "" si ninguno
```

Úsalo para sincronizar el estado del menú con la URL o con un store:

```js
// Abrir el panel correcto al cargar la página
const section = new URLSearchParams(location.search).get("section");
if (section) nav.open(section);

// Guardar el panel activo en la URL
nav.addEventListener("hp-open", (e) => {
  history.replaceState(null, "", `?section=${e.detail.value}`);
});
nav.addEventListener("hp-close", () => {
  history.replaceState(null, "", location.pathname);
});
```

### `hp-menubar`

Emite `hp-value-change` cuando el usuario abre, cambia o cierra un menú. Los ítems emiten `hp-select`, y los ítems checkbox y los grupos de radio emiten además `hp-change`. Los cambios por código no emiten eventos:

```js
const menubar = document.querySelector("hp-menubar");

menubar.addEventListener("hp-value-change", (e) => {
  console.log("Menú abierto:", e.detail.value); // string — "" si todos están cerrados
});

menubar.addEventListener("hp-select", (e) => {
  console.log(e.detail.value, e.detail.label);
});

menubar.addEventListener("hp-change", (e) => {
  if (e.target.matches("hp-menubar-radio-group")) console.log(e.detail.value);
  else console.log(e.detail.checked); // ítem checkbox
});
```

Llamar a `preventDefault()` en `hp-select` mantiene el menú abierto.

---

## Cancelar o interceptar eventos

Los Custom Events de Headless Primitives son cancelables (`cancelable: true`), pero casi todos solo notifican: el estado ya cambió cuando se disparan y `preventDefault()` no lo deshace. La excepción es `hp-select` en `hp-menubar`, donde mantiene el menú abierto.

Para prevenir un cambio de estado, escucha el `click` nativo antes de que llegue al componente:

```js
// Prevenir que un checkbox cambie bajo ciertas condiciones
document.querySelector("hp-checkbox").addEventListener(
  "click",
  (e) => {
    if (!formIsValid) {
      e.stopImmediatePropagation();
    }
  },
  { capture: true },
);
```

Detener el `click` no evita que una pulsación fuera cierre una capa, ni `preventDefault()` en `hp-close`. [Capas dentro de capas](/guide/layers) dice cómo dejarla abierta.

---

## Sincronizar con estado externo

El patrón típico para conectar componentes con un estado externo (store, servidor, etc.):

```js
// Estado de la aplicación
const state = { filters: [] };

// Leer cambios del componente
document.querySelector("hp-toggle-group").addEventListener("hp-change", (e) => {
  state.filters = e.detail.value;
  renderResults(state.filters);
});

// Escribir estado en el componente desde fuera
function setFilters(newFilters) {
  state.filters = newFilters;
  document.querySelector("hp-toggle-group").setAttribute("value", newFilters.join(","));
}
```
