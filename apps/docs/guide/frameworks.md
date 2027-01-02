# Integración con Frameworks

Headless Primitives son **Web Components estándar**. Funcionan en cualquier framework que renderice HTML — sin adaptadores, sin wrappers, sin dependencias extra.

Esta guía cubre los patrones de integración para React, Vue 3 y Angular, incluyendo el manejo de eventos personalizados, bindings de propiedades y declaraciones de tipos TypeScript.

En los tres casos, importa también `base.css` una sola vez. Contiene los estilos estructurales: sin ella, los paneles y diálogos cerrados quedan visibles. Para el aspecto visual, añade [`@headless-primitives/styles`](/guide/styles-theming) o tu propio CSS.

> **Los eventos `hp-*` burbujean.** Un `hp-change` de un `hp-select` dentro de un `hp-tabs` también llega a los listeners de `hp-tabs`. Si un componente contiene a otros, comprueba que `event.target` sea el elemento que escuchas.

---

## React

### Configuración

Instala el paquete y regístralo una sola vez en tu punto de entrada:

```tsx
// main.tsx  o  App.tsx
import "@headless-primitives/utils/base.css";
import "@headless-primitives/button";
import "@headless-primitives/checkbox";
import "@headless-primitives/dialog";
// ...resto de componentes que uses
```

#### TypeScript — declarar los elementos en JSX

React no conoce las etiquetas `hp-*` por defecto. Añade un archivo de declaración:

```ts
// src/hp-elements.d.ts
import type { DetailedHTMLProps, HTMLAttributes } from "react";

type HpProps = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  [attr: string]: unknown;
};

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "hp-button": HpProps;
      "hp-checkbox": HpProps;
      "hp-switch": HpProps;
      "hp-slider": HpProps;
      "hp-dialog": HpProps;
      "hp-dialog-backdrop": HpProps;
      "hp-dialog-content": HpProps;
      "hp-dialog-title": HpProps;
      "hp-dialog-close": HpProps;
      "hp-select": HpProps;
      "hp-select-trigger": HpProps;
      "hp-select-content": HpProps;
      "hp-select-item": HpProps;
      "hp-select-value": HpProps;
      "hp-tabs": HpProps;
      "hp-tab-list": HpProps;
      "hp-tab": HpProps;
      "hp-tab-panel": HpProps;
      "hp-accordion": HpProps;
      "hp-accordion-item": HpProps;
      "hp-accordion-trigger": HpProps;
      "hp-accordion-content": HpProps;
      // Añade aquí los demás componentes según los vayas usando
    }
  }
}
```

> **Tip:** puedes ampliar `HpProps` con las props específicas de cada elemento (`value`, `checked`, `disabled`, etc.) para obtener autocompletado más preciso.

---

### Eventos personalizados

Los eventos `hp-*` son **Custom Events nativos** con prefijo propio. React 18 no permite enlazarlos desde JSX, por lo que debes usar `ref` + `addEventListener`. El mismo patrón funciona en React 19:

```tsx
import { useRef, useEffect } from "react";
import "@headless-primitives/checkbox";

export function MyCheckbox() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ checked: boolean }>).detail;
      console.log("checked:", detail.checked);
    };

    el.addEventListener("hp-change", handler);
    return () => el.removeEventListener("hp-change", handler);
  }, []);

  return <hp-checkbox ref={ref} />;
}
```

#### Hook reutilizable `useHpEvent`

Para no repetir el patrón en cada componente, extráelo a un hook:

```tsx
// hooks/useHpEvent.ts
import { useEffect, type RefObject } from "react";

export function useHpEvent<T = unknown>(
  ref: RefObject<HTMLElement | null>,
  event: string,
  handler: (detail: T) => void,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const listener = (e: Event) => {
      // Ignora los eventos que burbujean desde otros componentes hp-*
      if (e.target === el) handler((e as CustomEvent<T>).detail);
    };
    el.addEventListener(event, listener);
    return () => el.removeEventListener(event, listener);
  }, [ref, event, handler]);
}
```

Uso:

```tsx
import { useRef } from "react";
import { useHpEvent } from "../hooks/useHpEvent";
import "@headless-primitives/slider";

export function VolumeSlider() {
  const ref = useRef<HTMLElement>(null);

  useHpEvent<{ value: number }>(ref, "hp-change", ({ value }) => {
    console.log("volumen:", value);
  });

  return <hp-slider ref={ref} value="50" min="0" max="100" label="Volumen" show-value />;
}
```

---

### Ejemplo completo — formulario con Dialog de confirmación

```tsx
import { useRef, useState } from "react";
import { useHpEvent } from "../hooks/useHpEvent";
import "@headless-primitives/checkbox";
import "@headless-primitives/select";
import type { HeadlessDialog } from "@headless-primitives/dialog";
import "@headless-primitives/dialog";

export function SettingsForm() {
  const [notifications, setNotifications] = useState(false);
  const [theme, setTheme] = useState("system");

  const checkboxRef = useRef<HTMLElement>(null);
  const selectRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HeadlessDialog>(null);

  useHpEvent<{ checked: boolean }>(checkboxRef, "hp-change", ({ checked }) => {
    setNotifications(checked);
  });

  useHpEvent<{ value: string }>(selectRef, "hp-change", ({ value }) => {
    setTheme(value);
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        dialogRef.current?.open();
      }}
    >
      {/* Checkbox */}
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <hp-checkbox ref={checkboxRef} checked={notifications} class="my-checkbox" />
        Activar notificaciones
      </label>

      {/* Select */}
      <hp-select
        ref={selectRef}
        name="theme"
        value={theme}
        placeholder="Selecciona tema"
        class="my-select"
      >
        <hp-select-trigger class="my-select-trigger">
          <hp-select-value />
        </hp-select-trigger>
        <hp-select-content class="my-select-content">
          <hp-select-item value="light" class="my-select-item">
            Claro
          </hp-select-item>
          <hp-select-item value="dark" class="my-select-item">
            Oscuro
          </hp-select-item>
          <hp-select-item value="system" class="my-select-item">
            Sistema
          </hp-select-item>
        </hp-select-content>
      </hp-select>

      <button type="submit" className="btn-primary">
        Guardar cambios
      </button>

      {/* Dialog de confirmación */}
      <hp-dialog ref={dialogRef} class="my-dialog">
        <hp-dialog-backdrop class="my-backdrop" />
        <hp-dialog-content class="my-dialog-content">
          <hp-dialog-title class="my-dialog-title">¿Guardar cambios?</hp-dialog-title>
          <p>
            Tema: <strong>{theme}</strong> · Notificaciones:{" "}
            <strong>{notifications ? "Sí" : "No"}</strong>
          </p>
          <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
            <hp-dialog-close class="btn-ghost">Cancelar</hp-dialog-close>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                alert("¡Guardado!");
                dialogRef.current?.close();
              }}
            >
              Confirmar
            </button>
          </div>
        </hp-dialog-content>
      </hp-dialog>
    </form>
  );
}
```

> **`type="button"` es necesario** en los botones del diálogo: están dentro del `<form>` y, sin él, volverían a enviarlo.

> **Booleanos en React:** el ejemplo usa React 19, que asigna `checked` como propiedad y acepta `true` o `false`. React 18 lo escribe como atributo: `checked={false}` genera `checked="false"`, que `hp-checkbox` y `hp-switch` leen como `false`. Los demás atributos booleanos, como `disabled="false"`, cuentan como activos. En React 18 usa `disabled={locked ? "" : undefined}`.

---

### React 19

React 19 asigna los props como propiedades del elemento cuando existen, y permite escuchar eventos personalizados con el prefijo `on` seguido del nombre exacto del evento:

```tsx
<hp-checkbox
  checked={notifications}
  onhp-change={(e: CustomEvent<{ checked: boolean }>) => setNotifications(e.detail.checked)}
/>
```

No pases como prop el nombre de un método. En `hp-dialog`, `hp-alert-dialog` y `hp-popover`, `open` es un método: `open={true}` lo sobrescribiría.

---

## Vue 3

### Configuración

Indica a Vue que las etiquetas `hp-*` son Custom Elements para que no intente resolverlas como componentes Vue:

::: code-group

```ts [vite.config.ts]
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig({
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith("hp-"),
        },
      },
    }),
  ],
});
```

```ts [vue.config.js  (Vue CLI)]
module.exports = {
  chainWebpack(config) {
    config.module
      .rule("vue")
      .use("vue-loader")
      .tap((options) => ({
        ...options,
        compilerOptions: {
          isCustomElement: (tag) => tag.startsWith("hp-"),
        },
      }));
  },
};
```

:::

Importa los componentes en `main.ts`:

```ts
// main.ts
import { createApp } from "vue";
import App from "./App.vue";

import "@headless-primitives/utils/base.css";
import "@headless-primitives/button";
import "@headless-primitives/checkbox";
import "@headless-primitives/select";
// ...

createApp(App).mount("#app");
```

---

### Eventos y bindings

Vue trata los Custom Events nativos como eventos normales. Usa `@hp-change` directamente en la plantilla:

```vue
<template>
  <hp-checkbox @hp-change="onCheck" :checked="isChecked ? '' : undefined" />
</template>

<script setup lang="ts">
import { ref } from "vue";

const isChecked = ref(false);

function onCheck(e: CustomEvent<{ checked: boolean }>) {
  isChecked.value = e.detail.checked;
}
</script>
```

Con `:` (v-bind), Vue asigna la **propiedad** si el elemento la define; si no, escribe el **atributo**:

```vue
<hp-select :value="selectedFruit" @hp-change="(e) => (selectedFruit = e.detail.value)">
  ...
</hp-select>
```

---

### TypeScript — tipos globales para plantillas

Crea un archivo de declaración para obtener autocompletado en las plantillas Vue:

```ts
// src/hp-elements.d.ts
import type { DefineComponent } from "vue";

type HpElement = DefineComponent<Record<string, unknown>, object, unknown>;

declare module "vue" {
  interface GlobalComponents {
    HpButton: HpElement;
    HpCheckbox: HpElement;
    HpSwitch: HpElement;
    HpSelect: HpElement;
    HpSelectTrigger: HpElement;
    HpSelectContent: HpElement;
    HpSelectItem: HpElement;
    HpSelectValue: HpElement;
    HpDialog: HpElement;
    HpDialogContent: HpElement;
    HpDialogBackdrop: HpElement;
    HpDialogTitle: HpElement;
    HpDialogClose: HpElement;
    HpTabs: HpElement;
    HpTabList: HpElement;
    HpTab: HpElement;
    HpTabPanel: HpElement;
    // ...añade los demás según los necesites
  }
}
```

> Los nombres en PascalCase son solo para los tipos. En la plantilla escribe siempre `<hp-checkbox>`: con `<HpCheckbox>`, Vue buscaría un componente registrado con ese nombre.

---

### Ejemplo completo — Tabs con Accordion interno

```vue
<template>
  <!-- .self ignora los hp-change del accordion, el select y los checkboxes internos -->
  <hp-tabs :value="activeTab" @hp-change.self="activeTab = $event.detail.value" class="my-tabs">
    <hp-tab-list class="my-tab-list">
      <hp-tab value="general" class="my-tab">General</hp-tab>
      <hp-tab value="advanced" class="my-tab">Avanzado</hp-tab>
      <hp-tab value="notifications" class="my-tab">Notificaciones</hp-tab>
    </hp-tab-list>

    <!-- Pestaña General -->
    <hp-tab-panel value="general" class="my-panel">
      <hp-accordion single-panel class="my-accordion">
        <hp-accordion-item value="profile" open class="my-item">
          <hp-accordion-trigger class="my-trigger">
            Perfil <span class="icon">▾</span>
          </hp-accordion-trigger>
          <hp-accordion-content class="my-content">
            <label>
              Nombre
              <input v-model="form.name" type="text" class="my-input" />
            </label>
          </hp-accordion-content>
        </hp-accordion-item>

        <hp-accordion-item value="password" class="my-item">
          <hp-accordion-trigger class="my-trigger">
            Contraseña <span class="icon">▾</span>
          </hp-accordion-trigger>
          <hp-accordion-content class="my-content">
            <label>
              Nueva contraseña
              <input v-model="form.password" type="password" class="my-input" />
            </label>
          </hp-accordion-content>
        </hp-accordion-item>
      </hp-accordion>
    </hp-tab-panel>

    <!-- Pestaña Avanzado -->
    <hp-tab-panel value="advanced" class="my-panel">
      <hp-select
        :value="form.language"
        @hp-change="form.language = $event.detail.value"
        placeholder="Idioma"
        class="my-select"
      >
        <hp-select-trigger class="my-select-trigger">
          <hp-select-value />
        </hp-select-trigger>
        <hp-select-content class="my-select-content">
          <hp-select-item value="es" class="my-select-item">Español</hp-select-item>
          <hp-select-item value="en" class="my-select-item">English</hp-select-item>
          <hp-select-item value="fr" class="my-select-item">Français</hp-select-item>
        </hp-select-content>
      </hp-select>
    </hp-tab-panel>

    <!-- Pestaña Notificaciones -->
    <hp-tab-panel value="notifications" class="my-panel">
      <label v-for="item in notifications" :key="item.id" class="notification-row">
        <hp-checkbox
          :checked="item.enabled ? '' : undefined"
          @hp-change="item.enabled = $event.detail.checked"
          class="my-checkbox"
        />
        {{ item.label }}
      </label>
    </hp-tab-panel>
  </hp-tabs>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import "@headless-primitives/tabs";
import "@headless-primitives/accordion";
import "@headless-primitives/select";
import "@headless-primitives/checkbox";

const activeTab = ref("general");

const form = reactive({
  name: "",
  password: "",
  language: "es",
});

const notifications = reactive([
  { id: "email", label: "Correo electrónico", enabled: true },
  { id: "push", label: "Notificaciones push", enabled: false },
  { id: "weekly", label: "Resumen semanal", enabled: true },
]);
</script>
```

---

## Angular

### Configuración

Angular requiere `CUSTOM_ELEMENTS_SCHEMA` para aceptar etiquetas desconocidas como `hp-*`.

Añade `@headless-primitives/utils/base.css` al array `styles` de `angular.json`, o impórtalo desde `src/styles.css`:

```css
@import "@headless-primitives/utils/base.css";
```

::: code-group

```ts [Standalone component (Angular 16+)]
// app.component.ts
import { Component, CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";
import "@headless-primitives/button";
import "@headless-primitives/checkbox";
import "@headless-primitives/select";

@Component({
  selector: "app-root",
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: "./app.component.html",
})
export class AppComponent {}
```

```ts [NgModule (Angular 14 y anteriores)]
// app.module.ts
import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";
import { BrowserModule } from "@angular/platform-browser";
import { AppComponent } from "./app.component";
import "@headless-primitives/button";
import "@headless-primitives/checkbox";

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  bootstrap: [AppComponent],
})
export class AppModule {}
```

:::

---

### Eventos y bindings

Angular usa `(hp-change)` para eventos y `[attr.value]` para atributos:

```html
<!-- Evento personalizado -->
<hp-checkbox (hp-change)="onCheck($event)"></hp-checkbox>

<!-- Atributo dinámico -->
<hp-tabs [attr.value]="activeTab" (hp-change)="onTabChange($event)"> ... </hp-tabs>
```

```ts
// Angular tipa $event como Event en los eventos que no conoce
onCheck(event: Event) {
  this.isChecked = (event as CustomEvent<{ checked: boolean }>).detail.checked;
}

onTabChange(event: Event) {
  // Ignora los hp-change de los componentes que haya dentro de los paneles
  if (event.target !== event.currentTarget) return;
  this.activeTab = (event as CustomEvent<{ value: string }>).detail.value;
}
```

> **`[attr.value]` vs `[value]`:** usa `[attr.value]` para que Angular escriba el **atributo HTML**. `[value]` intenta asignar una **propiedad JS** del elemento — en la mayoría de los componentes `hp-*` ambos funcionan, pero `[attr.value]` es más explícito y seguro.

---

### TypeScript — tipar las referencias

Con `CUSTOM_ELEMENTS_SCHEMA`, Angular no comprueba los atributos ni las propiedades de las etiquetas `hp-*` en las plantillas. En el código TypeScript, usa las clases que exporta cada paquete:

```ts
import { ElementRef, ViewChild } from "@angular/core";
import type { HeadlessDialog } from "@headless-primitives/dialog";

// En la clase del componente, con <hp-dialog #confirmDialog> en la plantilla
@ViewChild("confirmDialog") confirmDialog!: ElementRef<HeadlessDialog>;

confirm() {
  this.confirmDialog.nativeElement.open();
}
```

---

### Ejemplo completo — formulario reactivo con validación

```ts
// settings-form.component.ts
import { Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, ViewChild, inject } from "@angular/core";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { CommonModule } from "@angular/common";
import "@headless-primitives/select";
import "@headless-primitives/checkbox";
import type { HeadlessToastContainer } from "@headless-primitives/toast";
import "@headless-primitives/toast";

@Component({
  selector: "app-settings-form",
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `
    <form [formGroup]="form" (ngSubmit)="onSubmit()">
      <!-- Select de tema -->
      <div class="field">
        <label class="field-label">Tema de la aplicación</label>
        <hp-select
          [attr.value]="form.value.theme || null"
          (hp-change)="form.patchValue({ theme: $any($event).detail.value })"
          placeholder="Selecciona un tema"
          class="my-select"
        >
          <hp-select-trigger class="my-select-trigger">
            <hp-select-value></hp-select-value>
          </hp-select-trigger>
          <hp-select-content class="my-select-content">
            <hp-select-item value="light" class="my-select-item">Claro</hp-select-item>
            <hp-select-item value="dark" class="my-select-item">Oscuro</hp-select-item>
            <hp-select-item value="system" class="my-select-item">Sistema</hp-select-item>
          </hp-select-content>
        </hp-select>
        <span *ngIf="form.get('theme')?.invalid && form.get('theme')?.touched" class="field-error">
          Selecciona un tema
        </span>
      </div>

      <!-- Checkbox de términos -->
      <div class="field-row">
        <hp-checkbox
          [attr.checked]="form.value.terms ? '' : null"
          (hp-change)="form.patchValue({ terms: $any($event).detail.checked })"
          class="my-checkbox"
        ></hp-checkbox>
        <label class="field-label">Acepto los términos y condiciones</label>
      </div>

      <!-- Botón submit -->
      <button type="submit" class="btn-primary" [disabled]="form.invalid">
        Guardar configuración
      </button>

      <!-- Toast container -->
      <hp-toast-container #toastContainer data-position="bottom-right"></hp-toast-container>
    </form>
  `,
})
export class SettingsFormComponent {
  private fb = inject(FormBuilder);

  @ViewChild("toastContainer") toastContainer!: ElementRef<HeadlessToastContainer>;

  form = this.fb.group({
    theme: ["", Validators.required],
    terms: [false, Validators.requiredTrue],
  });

  onSubmit() {
    if (this.form.valid) {
      console.log("Formulario válido:", this.form.value);
      // Mostrar toast de éxito
      this.toastContainer.nativeElement.addToast("Configuración guardada", { duration: 3000 });
    } else {
      this.form.markAllAsTouched();
    }
  }
}
```

---

## Patrones comunes entre frameworks

### Atributos booleanos

En HTML, un atributo booleano existe o no existe: `disabled="false"` cuenta como activo. La excepción es `checked="false"` en `hp-checkbox` y `hp-switch`, que significa `false`. Tampoco activan nada `single-panel="false"` en `hp-accordion` ni `multi-select="false"` en `hp-tree`, que es lo que Vue escribe para un atributo con guion: el componente quita el atributo. Estos enlaces sirven para cualquier atributo booleano:

| Framework | Enlace                             |
| --------- | ---------------------------------- |
| HTML      | `checked` presente o ausente       |
| React 19  | `checked={val}`                    |
| React 18  | `checked={val ? "" : undefined}`   |
| Vue       | `:checked="val ? '' : undefined"`  |
| Angular   | `[attr.checked]="val ? '' : null"` |

### Controlar apertura de overlays

Estos overlays se abren y cierran con métodos, no con un atributo `open`. Cada uno emite un evento al cambiar:

| Elemento          | Métodos                         | Eventos               |
| ----------------- | ------------------------------- | --------------------- |
| `hp-dialog`       | `open()`, `close()`             | `hp-open`, `hp-close` |
| `hp-alert-dialog` | `open()`, `close()`             | `hp-open`, `hp-close` |
| `hp-popover`      | `open()`, `close()`, `toggle()` | `hp-open`, `hp-close` |
| `hp-drawer`       | `show()`, `hide()`, `toggle()`  | `hp-show`, `hp-hide`  |

`hp-hover-card` es distinto: se controla con la propiedad o el atributo `open` y emite `hp-open-change` solo cuando lo abre o lo cierra el usuario, o cuando se cierra con el componente que lo contiene.

```ts
import type { HeadlessDialog } from "@headless-primitives/dialog";

const dialog = document.querySelector<HeadlessDialog>("hp-dialog");
dialog?.open();
dialog?.close();
```

### Acceder a la instancia del elemento

::: code-group

```tsx [React]
const dialogRef = useRef<HeadlessDialog>(null);

// Después del montaje, dialogRef.current es el elemento DOM
return <hp-dialog ref={dialogRef}>...</hp-dialog>;
```

```vue [Vue 3.5+]
<script setup lang="ts">
import { useTemplateRef } from "vue";
import type { HeadlessDialog } from "@headless-primitives/dialog";

// Después del montaje, dialogRef.value es el elemento DOM
const dialogRef = useTemplateRef<HeadlessDialog>("dialogRef");
</script>

<template>
  <hp-dialog ref="dialogRef">...</hp-dialog>
</template>
```

```ts [Angular]
@ViewChild("myDialog") dialogRef!: ElementRef<HeadlessDialog>;
// this.dialogRef.nativeElement es el elemento DOM
```

:::

---

## Preguntas frecuentes

**¿Necesito instalar algo especial para usar Web Components en mi framework?**
No. Al importar el paquete `@headless-primitives/...`, el Custom Element queda registrado globalmente. Vue y Angular necesitan además la configuración descrita arriba.

**¿Funciona con SSR (Next.js, Nuxt, Angular Universal)?**
Los paquetes se pueden importar en el servidor (Node), y el servidor emite el marcado `<hp-*>` tal como lo escribes. Los componentes no se renderizan allí: se activan en el navegador (ver [Renderizado en servidor](/guide/quick-start#renderizado-en-servidor-ssr)). Los entornos edge y worker no están cubiertos.

Con React, registra los elementos después de la hidratación. Si un `import` estático los registra antes, React informa en desarrollo de que los atributos que añaden los elementos no coinciden con el HTML del servidor:

```tsx
"use client";

import { useEffect } from "react";

export function SaveButton() {
  // Un efecto se ejecuta después de la hidratación, y nunca en el servidor.
  useEffect(() => {
    import("@headless-primitives/button");
  }, []);

  return <hp-button>Guardar</hp-button>;
}
```

El efecto cubre la hidratación del propio componente, no la de los límites que llegan después por streaming, como un `<Suspense>` alrededor de un componente de servidor asíncrono: cuando ese límite se hidrata, el elemento ya está registrado y React muestra el mismo aviso. Para esos casos usa `ssr: false`, o `suppressHydrationWarning` en el elemento `hp-*`, que se aplica a los atributos de ese elemento.

La otra opción es que esa parte de la página no se renderice en el servidor: el componente que se carga así puede usar un `import` estático. En Next.js:

```tsx
// next.js — `ssr: false` requiere un Client Component
"use client";

import dynamic from "next/dynamic";

const MyForm = dynamic(() => import("../components/MyForm"), { ssr: false });
```

**¿Los eventos de los componentes hp-\* son typesafe?**
El nombre del evento no determina el tipo de `detail`. Indícalo tú: `(e as CustomEvent<{ checked: boolean }>).detail.checked`.

**¿Se puede usar con React Server Components?**
No directamente. Los `hp-*` elementos son interactivos y necesitan JavaScript del cliente. Marca los componentes que los usen con `"use client"` y registra los elementos de una de las dos formas de la respuesta anterior.
