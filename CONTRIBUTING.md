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

Las reglas de cierre (Escape, clic fuera, `Tab`, devolución del foco...) son las mismas para todos los componentes que se abren sobre la página, y están en `layers.spec.ts`. `layers-nested.spec.ts` tiene las de un componente abierto dentro de otro. `layers-learned.spec.ts` tiene las que otras bibliotecas aprendieron de sus errores. Los tests no nombran ningún componente:

- **`subjects/layers.ts`** describe cada uno: su HTML, cómo se abre y las diferencias que son una decisión de diseño. Un paquete nuevo se añade ahí, a `layers` o a `notLayers` con el motivo. Si no está, falla `coverage.spec.ts`. `expects.contains` dice si dentro puede ir cualquier otro; si no, `holds` nombra los pocos que sí y el motivo.
- **`known-failures.ts`** lista lo que falla hoy, con su issue o su motivo. Un test de la lista tiene que fallar: si tu cambio lo arregla, la CI falla hasta que borres su línea. No añadas una línea para algo que antes funcionaba.

Si un test falla en la CI, el job `Browser Tests` guarda el informe en el artefacto `playwright-report`.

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
