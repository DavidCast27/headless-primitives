# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Headless Primitives is a monorepo of accessible, unstyled Web Components built on **Lit 3 + Light DOM**. Components are framework-agnostic (`hp-*` custom elements) with zero visual styles — consumers style via `data-state`, `data-hp-*`, and ARIA attribute selectors.

## Commands

| Task                | Command                                    |
| ------------------- | ------------------------------------------ |
| Install             | `pnpm install`                             |
| Dev playground      | `pnpm run dev` (localhost:5173)            |
| Dev docs            | `pnpm run docs:dev` (localhost:5175)       |
| Build all           | `pnpm build`                               |
| Test all            | `pnpm test`                                |
| Test single package | `pnpm -C packages/vanilla/button run test` |
| Test with coverage  | `pnpm test:coverage`                       |
| Test in a browser   | `pnpm test:browser` (after a build)        |
| Lint                | `pnpm lint`                                |
| Format              | `pnpm format`                              |
| Typecheck           | `pnpm typecheck` (builds utils first)      |
| Check packages      | `pnpm check:packages` (after a build)      |

Requires **Node >= 24** and **pnpm** (no npm/yarn). Linting uses **Oxlint**, formatting uses **Oxfmt**. Commits follow **Conventional Commits** enforced by commitlint.

## Architecture

**Monorepo layout:** pnpm workspaces — `packages/vanilla/*` (components), `apps/playground` (visual dev), `apps/docs` (VitePress), `tests/browser` (Playwright tests on the built packages).

**Every component** extends `HeadlessElement` from `@headless-primitives/utils`, which extends `LitElement` with Light DOM (`createRenderRoot` returns `this`). Key utilities: `HeadlessElement.emit()` (auto-prefixes `hp-`), `HeadlessElement.hpId` (UUID-based), `FocusTrap`, `RovingTabindex`, `customElement()` decorator (SSR-safe).

**Component structure** — each package under `packages/vanilla/{name}/`:

- `src/{name}.ts` — implementation extending `HeadlessElement`
- `src/{name}.test.ts` — Vitest + happy-dom tests
- `src/types.ts` — event interfaces (optional)
- `src/index.ts` — re-exports only (no `customElements.define`)

**Styles** live in `packages/vanilla/styles/` (optional consumer CSS) and `packages/vanilla/utils/src/base.css` (structural only).

**Build output:** every package's `vite.config.ts` calls `libraryConfig()` from `scripts/vite-library.mjs`, and its `build` script runs Vite twice. `dist/index.js` (ES module) imports `lit` and the other `@headless-primitives/*` packages instead of containing them, so an app can have one copy of each and Node can import the package without a DOM. `dist/index.umd.cjs` contains everything, for a `<script>` tag. Whatever the ES module imports must be in `dependencies`. Importing is all that is supported on the server: the components do not render there.

## Critical Patterns

**Property reactivity:** happy-dom doesn't run Lit's async cycle. Use getter/setter + `_sync()` for properties that update DOM:

```typescript
@property({ type: Number })
get value() { return this._value; }
set value(v) { this._value = v; this._sync(); }
```

Never use `updated()` or `willUpdate()` for ARIA/state sync.

**Class fields:** Declare a reactive property as a class field (`@property() showDelay = 300`) only if it does not touch the DOM. The field goes through the Lit accessor, but Lit reflects the attribute later and nothing calls `_sync()`: if the value affects ARIA, `data-state` or another element, use getter/setter. Never change `useDefineForClassFields: false` in `tsconfig.base.json`: with `true`, every field hides its accessor, and a value set as a property (what React 19 and Vue do) updates and reflects nothing ([#82](https://github.com/DavidCast27/headless-primitives/issues/82)). With `reflect: true`, add `useDefault: true` if the default is not `false` or `null`.

**Registration:** Use `@customElement("hp-name")` decorator from utils. Never call `customElements.define()` manually.

**Attribute order:** Write `data-hp-component` before the component's default `tabindex`, and do not write the `tabindex` of a part before it connects. `hp-toolbar` tells a component's own `tabindex` from one the author chose by that order; `utils/src/tabindex-order.test.ts` checks every component.

**Events:** Use `this.emit("name", detail)` — it auto-adds the `hp-` prefix. Never use `new CustomEvent(...)` directly. `hp-*` events bubble, so containers must ignore the ones from nested components.

**Forms:** A component that holds a value a form can send extends `FormAssociatedElement` from utils (`ElementInternals`). Never create an `<input type="hidden">` for it. `hp-select` and `hp-color-picker` still do: do not copy them ([ADR 0016](docs/adr/0016-form-participation-element-internals.md)).

**Visibility:** Always use `data-state="open|closed"` + CSS. Never use inline `style.display`, `style.visibility`, or `style.opacity`.

**VitePress compatibility:** Call `_sync()` in `connectedCallback()` AND inside `requestAnimationFrame(() => this._sync())`. Never use `Promise.resolve().then()`.

**Demo styles:** Docs CSS goes in `apps/docs/.vitepress/theme/component-styles/{name}.css` (imported from its `index.css`). If the playground demo uses the same CSS, do not copy it: import that file in the demo with `import "@demo-styles/{name}.css"`. Only when the playground needs different CSS does it go in `apps/playground/src/styles/{name}.css`. A file whose header says it is shared is used by both apps: check both demos when you change it, and use `--hp-*` tokens or give every `--vp-*` variable a fallback. Never add `<style>` blocks to docs pages. Scope selectors to a demo class: the docs files load on every page.

**Tests:** Import `"./index.js"` (triggers decorator registration), use type-only imports for the class.

**Closing rules:** `tests/browser/layers*.spec.ts` check in a real browser how every component that opens over the page closes. Register a new package in `subjects/layers.ts` (`layers`, or `notLayers` with the reason). `known-failures.ts` lists what fails today: remove the line when a change fixes it, and never add one for something that worked.

**Parts rules:** `tests/browser/parts.spec.ts` checks that every component with parts works when they arrive late or are replaced, and after it is moved, copied, nested in another of its kind, or removed and added again. Register a new package in `subjects/parts.ts` (`parts`, or `noParts` with the reason). What fails today is in `known-failures-parts.ts`, with the same rule as above.

## Key References

- `AGENTS.md` — comprehensive rules for AI agents (Spanish)
- `docs/adr/` — Architecture Decision Records (ADR 0012: Premium doc template v2, ADR 0010: Lit migration, ADR 0011: property+sync pattern, ADR 0002: Light DOM, ADR 0016: forms with ElementInternals)
- `CONTRIBUTING.md` — contributor setup and workflow
