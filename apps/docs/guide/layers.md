# Capas dentro de capas

Doce componentes abren algo sobre la página: `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover`, `hp-select`, `hp-combobox`, `hp-dropdown-menu`, `hp-context-menu`, `hp-menubar`, `hp-navigation-menu`, `hp-hover-card` y `hp-tooltip`. Aquí, cada cosa abierta es una **capa**.

Todas las capas de la página comparten un solo orden, aunque vengan de paquetes distintos:

- La última que se abrió está encima.
- Una capa que está dentro de otra siempre está encima de ella.

Ese orden decide qué cierra una tecla o una pulsación. No tienes que configurar nada.

## Qué cierra un `Escape`

Un `Escape` cierra **solo la capa de encima**, esté donde esté el foco. Con una lista abierta en un popover que está dentro de un diálogo, hacen falta tres:

```html
<hp-dialog>
  <hp-dialog-trigger><button>Editar</button></hp-dialog-trigger>
  <hp-dialog-backdrop></hp-dialog-backdrop>
  <hp-dialog-content aria-label="Editar">
    <hp-popover>
      <hp-popover-trigger><button>Filtros</button></hp-popover-trigger>
      <hp-popover-content>
        <hp-select>
          <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
          <hp-select-content>
            <!-- El primer Escape cierra esta lista; el segundo, el popover; el tercero, el diálogo -->
            <hp-select-item value="a">Opción A</hp-select-item>
          </hp-select-content>
        </hp-select>
      </hp-popover-content>
    </hp-popover>
  </hp-dialog-content>
</hp-dialog>
```

Hay casos que no siguen esa regla:

| Caso                                                                       | Qué hace el `Escape`                                                                     |
| :------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| La capa de encima es un `hp-alert-dialog`                                  | No cierra nada: el usuario tiene que elegir.                                             |
| Hay un `hp-tooltip` visible y después se abrió otra capa                   | Cierra los dos. Si el tooltip es la capa de encima, cierra solo el tooltip.              |
| Un elemento de la capa ya canceló la tecla con `preventDefault()`          | No cierra la capa. Un tooltip visible sí se cierra.                                      |
| La tecla cancela un texto en composición, por ejemplo en japonés           | No cierra nada.                                                                          |
| Hay un `<dialog>` nativo abierto con `showModal()` encima o dentro de ella | La tecla es para el `<dialog>`. Una capa que está dentro del `<dialog>` se cierra antes. |
| La capa está dentro de un elemento con `inert`                             | La tecla es para tu página. Mira [Un modal propio](#un-modal-propio).                    |

## Qué cierra una pulsación fuera

Una pulsación fuera puede cerrar **varias capas**: desde la de encima hacia abajo, se cierra cada una que no la contiene. Se detiene en la primera que la contiene, o en un modal.

Con un popover abierto y un select abierto dentro:

| Dónde se pulsa                                | Qué se cierra                           |
| :-------------------------------------------- | :-------------------------------------- |
| En la página                                  | El select y el popover                  |
| En el contenido del popover, fuera del select | El select                               |
| En la lista del select                        | Nada, o la lista si se elige una opción |

- El trigger de otra capa también está fuera: pulsarlo cierra la que estaba abierta y abre la suya.
- La pulsación que abre una capa no la cierra, aunque la abra tu código desde un botón de fuera.
- `hp-dropdown-menu`, `hp-context-menu` y `hp-menubar` se cierran al empezar la pulsación. Las demás, después de los manejadores del `click`, y solo si la pulsación empieza y termina fuera: seleccionar texto y soltar fuera no las cierra.
- Un `hp-tooltip` no se cierra por una pulsación fuera.

`stopPropagation()` no evita el cierre. Si tienes un panel propio en `<body>`, como un selector de fechas, y quieres que la capa siga abierta al usarlo, vuelve a pedir que se abra en ese `click`:

```js
datePicker.addEventListener("click", () => popover.open());
```

En una capa abierta, el método que la abre significa «sigue abierta». Con `hp-dropdown-menu`, `hp-context-menu` y `hp-menubar` no sirve: ya se cerraron al empezar la pulsación, y la llamada los abre otra vez.

## Modales

`hp-dialog`, `hp-alert-dialog` y `hp-drawer` son modales. Una pulsación fuera se queda en el modal de encima:

- Solo se cierra si la pulsación es en un backdrop. Sin backdrop, una pulsación fuera no hace nada.
- Cierra el modal y lo que tenga abierto dentro. Lo que está debajo sigue abierto: con un diálogo dentro de otro, cada clic en el backdrop cierra uno.
- `hp-alert-dialog` recibe la pulsación y sigue abierto.

`hp-popover`, `hp-select`, `hp-combobox`, `hp-dropdown-menu` y `hp-context-menu` se cierran al hacer scroll en la página o al cambiar el tamaño de la ventana. Un popover que tiene un modal abierto dentro no: el modal quedaría oculto con él.

## Una capa dentro de otra

Cuando una capa se cierra, **cierra antes las que tiene dentro**, la de encima primero. Da igual qué la cierre: una tecla, una pulsación o una llamada desde código. Cada una emite su evento, y al abrir de nuevo la de fuera, las de dentro están cerradas.

Si el foco estaba dentro de la capa, vuelve a su trigger. En un modal y en `hp-context-menu`, vuelve al elemento que lo tenía cuando se abrieron. Con `Escape`, vuelve también si no estaba en ningún elemento, salvo en `hp-hover-card` y `hp-tooltip`. Al presionar una zona vacía de la página, el foco queda en la página; solo `hp-dialog` y `hp-drawer` lo devuelven al cerrarse con el backdrop. Nunca se le quita a un elemento de fuera que ya lo tiene.

No todo puede ir dentro de todo:

- `hp-dialog`, `hp-alert-dialog`, `hp-drawer`, `hp-popover`, `hp-navigation-menu` y `hp-hover-card` pueden contener cualquier otra capa.
- Los menús solo contienen ítems, y lo que se abre desde uno de ellos. Para un panel con campos, usa [`hp-popover`](/components/popover).
- `hp-select` y `hp-combobox` solo contienen opciones, y `hp-tooltip`, una descripción.

`hp-hover-card` se cierra cuando el puntero sale, pero espera mientras tiene otra capa abierta dentro. Un tooltip u otra tarjeta no cuentan.

## Un modal propio

Un `<dialog>` abierto con `showModal()` no necesita nada: recibe el `Escape` antes que las capas que están debajo.

Si tu modal es otro elemento, **pon `inert` en el resto de la página** mientras está abierto:

```js
function openOwnModal() {
  main.inert = true; // las capas están dentro de <main>, y el modal, fuera
  modal.hidden = false;
  modal.querySelector("button").focus();
}
```

Una capa que está dentro de un elemento con `inert` no usa el `Escape`: lo recibe tu modal, y la capa sigue abierta. Tampoco lo usa la capa que la contiene, porque al cerrarse la cerraría también. Un tooltip sí se oculta, pero no usa la tecla.

- `aria-hidden` no es suficiente: una capa con `aria-hidden` y sin `inert` sigue usando el `Escape`. `hp-dialog`, `hp-alert-dialog` y `hp-drawer` son la excepción: también lo dejan a un elemento que tiene el foco y `aria-modal="true"`.
- `inert` solo cambia la tecla. Una pulsación en tu modal está fuera de las capas y las cierra igual. Si entre ellas hay un `hp-dialog`, `hp-alert-dialog` o `hp-drawer` abierto, la pulsación se queda en él: ni él ni lo que está debajo se cierran.

## El `Escape` de tu página

Si tu página también usa `Escape`, por ejemplo para cerrar un panel propio, **no hagas nada cuando la tecla ya está cancelada**:

```js
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  closeOwnPanel();
});
```

Así, cada `Escape` hace una sola cosa. Lo que recibe tu página depende de dónde está el foco:

| Foco                                         | Qué pasa con un `Escape` que cierra una capa                                                                                                                                                                   |
| :------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fuera del componente                         | La capa se cierra al momento. La tecla no llega a los elementos de tu página ni a sus listeners normales de `document` y `window`: solo a los que oyen en captura, ya cancelada o antes de que la capa la use. |
| Dentro del componente, también en su trigger | La tecla sigue su camino. Por encima del componente llega ya cancelada, y la capa se cierra cuando llega a `window`.                                                                                           |

`hp-tooltip` es la excepción: con el foco en su trigger, se cierra al momento, como si estuviera fuera. Nada de lo que sigue lo deja abierto.

En los demás, con el foco dentro, hay dos formas de dejar la capa abierta:

- **Desde un elemento del componente**, `preventDefault()`. Sirve para un campo que usa `Escape` para borrar su texto:

  ```js
  searchInput.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !searchInput.value) return;
    event.preventDefault(); // el siguiente Escape, con el campo vacío, cierra la capa
    searchInput.value = "";
  });
  ```

- **Desde un elemento que contiene el componente**, `stopPropagation()`. Ahí la tecla ya llega cancelada, así que `preventDefault()` no cambia nada.

Con el foco dentro, un listener de `document` encuentra la capa todavía abierta. Para saber que se cerró, usa [sus eventos](/guide/events#eventos-de-las-capas).

## Versiones

Actualiza juntos los paquetes de estos componentes. Las versiones anteriores a este orden compartido no están en él: se siguen pudiendo combinar con las nuevas, pero con algunas combinaciones un solo `Escape` todavía cierra dos capas.
