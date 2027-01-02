# Contribuir a Headless Primitives

¡Gracias por tu interés en contribuir! 🎉

## Requisitos Previos

- **Node.js** 24+ (requerido por Vite 8 / Rolldown)
- **pnpm** como gestor de paquetes (no uses npm ni yarn)

## Configuración Local

```bash
# 1. Clona el repositorio
git clone https://github.com/DavidCast27/headless-primitives.git
cd headless-primitives

# 2. Instala dependencias
pnpm install

# 3. Ejecuta los tests
pnpm run test

# 4. Levanta el playground visual
pnpm run dev

# 5. Levanta la documentación
pnpm run docs:dev
```

## Flujo de Desarrollo

1. Crea una rama desde `main`: `git checkout -b feat/mi-feature`.
2. Realiza tus cambios siguiendo las reglas de `AGENTS.md`.
3. Asegúrate de que pasen los checks: `pnpm run lint && pnpm run typecheck && pnpm run test`.
4. Haz commit usando **Conventional Commits**:
   - `feat: add new dialog primitive`
   - `fix: resolve focus trap in button`
   - `docs: update quick start guide`
   - `chore: update dependencies`
5. Abre un Pull Request contra `main`.

## Tests en un Navegador

`pnpm run test` usa happy-dom, que no tiene layout, transiciones ni foco real. Lo que depende de eso se prueba en `tests/browser`, con [Playwright](https://playwright.dev) y Chromium. Estos tests cargan los archivos de `dist/`, así que construye los paquetes antes, y otra vez después de cada cambio:

```bash
pnpm run build
HP_CHROMIUM="/ruta/al/ejecutable/de/chromium" pnpm run test:browser
```

`HP_CHROMIUM` es la ruta del ejecutable de un Chromium o Chrome que ya tengas instalado: no hace falta descargar otro. Sin esa variable, Playwright busca el navegador que descarga `playwright install`, que es lo que hace la CI. No escribas tu ruta en un archivo del repositorio.

Las reglas de cierre (Escape, clic fuera, `Tab`, devolución del foco...) son las mismas para todos los componentes que se abren sobre la página, y están en `layers.spec.ts`. `layers-nested.spec.ts` tiene las de un componente abierto dentro de otro. `layers-learned.spec.ts` tiene las que otras bibliotecas aprendieron de sus errores.

Las reglas de posición de los paneles que se colocan con código (si no cabe se abre por el otro lado, no sale de la ventana, sigue a su trigger, respeta la dirección del texto...) están en `placement.spec.ts`. Comprueban con `elementFromPoint()` lo que se ve, no solo los rectángulos.

Las reglas del teclado de las listas (las flechas saltan lo que no se puede usar y siguen la dirección del texto, hay un solo tab stop, el foco no se pierde cuando se quita su item...) están en `navigation.spec.ts`. Una lista es cualquier grupo de items que se recorre con las flechas, tenga el foco el item o lo nombre `aria-activedescendant`.

Los tests no nombran ningún componente:

- **`subjects/layers.ts`** describe cada uno: su HTML, cómo se abre y las diferencias que son una decisión de diseño. Un paquete nuevo se añade ahí, a `layers` o a `notLayers` con el motivo. Si no está, falla `coverage.spec.ts`. `expects.contains` dice si dentro puede ir cualquier otro; si no, `holds` nombra los pocos que sí y el motivo.
- **`subjects/panels.ts`** describe cada panel: junto a qué se coloca, hacia dónde se abre y si puede tener scroll. Un paquete nuevo que se abre sobre la página se añade también ahí, a `panels` o a `notPanels` con el motivo. Los que están en `notLayers` porque son parte de la página ya cuentan.
- **`subjects/lists.ts`** describe cada lista: su HTML, sus flechas y las diferencias que son una decisión de diseño, como no dar la vuelta al llegar al final. Todo paquete nuevo se añade ahí, a `lists` o a `notLists` con el motivo.
- **`known-failures.ts`** lista lo que falla hoy, con su issue o su motivo. Un test de la lista tiene que fallar: si tu cambio lo arregla, la CI falla hasta que borres su línea. No añadas una línea para algo que antes funcionaba.

Las reglas de las partes están en `parts.spec.ts`, para todos los componentes que tienen alguna: funcionan si sus partes llegan tarde o se reemplazan, y después de moverlos, copiarlos, anidarlos en otro igual o quitarlos y volver a añadirlos. Cada regla compara el componente con uno al que no le ha pasado nada: sus atributos ARIA, su estado, a qué partes apuntan sus ids y sus eventos, después de cada paso del usuario.

- **`subjects/parts.ts`** tiene el HTML de cada uno y los pasos de su usuario. Un paquete nuevo se añade ahí, a `parts` o a `noParts` con el motivo.
- **`known-failures-parts.ts`** lista lo que falla hoy, igual que `known-failures.ts`.

Si un test falla en la CI, el job `Browser Tests` guarda el informe en el artefacto `playwright-report`.

### Firefox y WebKit

`pnpm run test:browser` y los Pull Requests usan solo Chromium. El workflow **Firefox and WebKit** ejecuta los mismos tests en los otros dos una vez a la semana. No bloquea ningún Pull Request, y guarda el informe de cada navegador como artefacto. Una vez que está en `main`, también se puede iniciar a mano sobre cualquier rama:

```bash
gh workflow run browsers.yml --ref mi-rama
```

No hace falta instalar esos navegadores: Playwright usa versiones propias, así que un Firefox o un Safari que ya tengas no sirve. WebKit se ejecuta en macOS porque solo allí un clic y `Tab` mueven el foco como en Safari.

Lo que falla en Chromium suele fallar también en los otros, así que los tres comparten `known-failures.ts`. **`known-failures-by-browser.ts`** tiene solo las diferencias de cada uno:

- Un caso con su issue o su motivo falla solo en ese navegador.
- Un caso con `null` está en `known-failures.ts`, pero en ese navegador funciona.

Si tu cambio arregla un componente, borra sus líneas de `known-failures.ts` como siempre: con eso cambian los tres navegadores, y no tienes que ejecutar los otros. Borra también las líneas de ese componente en `known-failures-by-browser.ts` que tu cambio arregla, y las que tienen `null` si has borrado su caso de `known-failures.ts`. Los Pull Requests no comprueban si las primeras todavía fallan: si dudas, inicia el workflow sobre tu rama.

Si el workflow falla después, el informe dice cuál de estos casos es:

- **Un test que tenía que fallar ha pasado**: borra su línea de `known-failures-by-browser.ts`. Si el caso está en `known-failures.ts` y solo se ha arreglado en ese navegador, añádelo con `null`.
- **Un test falla y su línea ya no está en `known-failures.ts`**: el arreglo no funciona en ese navegador. Corrígelo, o añade el caso a `known-failures-by-browser.ts` con su motivo.
- **Un test falla y nunca ha estado en una lista**: es algo nuevo que solo pasa en ese navegador, por un cambio de un componente, del test o de la versión del navegador. Corrígelo. Si no se puede ahora, abre un issue y añade el caso a `known-failures-by-browser.ts` con su número. Si el fallo es del test o de Playwright, adapta el test o sáltalo allí con el motivo en el código.

## Reglas para Agentes de IA

Si estás usando un agente de IA (Copilot, Cursor, etc.) para contribuir, lee obligatoriamente el archivo `AGENTS.md` en la raíz del proyecto.

## Estructura del Proyecto

```
headless-primitives/
├── apps/
│   ├── docs/          # Portal de documentación (VitePress)
│   └── playground/    # Entorno visual de pruebas (Vite)
├── packages/
│   └── vanilla/
│       └── button/    # Primitivo: hp-button
├── tests/
│   └── browser/       # Tests en un navegador real (Playwright)
├── docs/
│   └── adr/           # Architecture Decision Records
└── AGENTS.md          # Reglas para agentes de IA
```
