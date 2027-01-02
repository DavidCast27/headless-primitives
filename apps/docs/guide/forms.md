# Formularios

Estos componentes envían su valor con el formulario que los contiene cuando tienen `name`: `hp-checkbox`, `hp-radio-group`, `hp-switch`, `hp-select`, `hp-slider` y `hp-color-picker`. La página de cada componente dice qué envía y cuándo.

`hp-checkbox`, `hp-radio-group`, `hp-select`, `hp-slider` y `hp-switch` lo hacen con [`ElementInternals`](https://developer.mozilla.org/es/docs/Web/API/ElementInternals), la API del navegador para que un elemento propio participe en formularios. No añaden ningún `<input>` a la página. `hp-color-picker` usa un `<input type="hidden">`, así que lo que sigue no lo afecta.

## Navegadores

La API está disponible desde estas versiones:

| Navegador | Desde |
| --------- | ----- |
| Chrome    | 77    |
| Firefox   | 98    |
| Safari    | 16.4  |

En un navegador sin la API, como Safari 16.3, el componente funciona, pero no envía nada con el formulario. La librería usa además sintaxis de JavaScript (ES2021) que necesita Chrome 85: en uno anterior no carga.

## Polyfill opcional

La librería no incluye ningún polyfill, porque un componente modificaría así objetos globales de toda la página, como `customElements` y `HTMLFormElement`. Si necesitas el envío en Safari anterior a 16.4, instala [`element-internals-polyfill`](https://www.npmjs.com/package/element-internals-polyfill) e impórtalo **antes** que los componentes:

```js
import "element-internals-polyfill";
import "@headless-primitives/radio-group";
```

En los navegadores que ya tienen la API, el polyfill no la reemplaza.

Se comprobó la versión 3.0.2 con `hp-radio-group` en Chromium sin la API, no en Safari. El valor llega a `FormData` y al envío real, sigue los cambios y no se envía si el grupo está deshabilitado. `form.reset()` y los fieldsets también funcionan. Estas son las diferencias:

- El polyfill añade un `<input type="hidden">` justo después del componente. Tenlo en cuenta en selectores como `:last-child` o `+`.
- El atributo `form="id"` no funciona: el componente tiene que estar dentro del formulario.
- Un `<label>` nativo no activa `hp-checkbox` ni `hp-switch`. Usa `hp-label` con `for`.
- Un cambio de `name` por código se aplica un momento después, no en la misma tarea.
- **Con renderizado en el servidor, importa el polyfill y los componentes después de la hidratación.** Si los importas antes, el input añadido no coincide con el HTML del servidor. Cuando el componente es el último hijo de su contenedor, React vuelve a crear el árbol en el cliente, y Vue elimina el input y no se envía nada hasta el siguiente cambio.
