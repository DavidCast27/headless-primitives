import { ComponentDemo } from "../types";
import "../styles/resizable.css";
import type { HeadlessResizable } from "@headless-primitives/resizable";

export const resizableDemo: ComponentDemo = {
  title: "Resizable primitive",
  description:
    "Paneles redimensionables con el puntero o el teclado: flechas, Shift + flechas, Inicio, Fin y Enter para colapsar.",
  html: `
    <div class="rsz-demo">

      <div class="rsz-demo-section">
        <span class="rsz-demo-label">Horizontal con barra lateral colapsable</span>
        <div class="rsz-demo-frame">
          <hp-resizable id="rsz-basic">
            <hp-resizable-panel default-size="25" min-size="15" max-size="40" collapsible>
              <nav class="rsz-demo-content" aria-label="Archivos de ejemplo">
                <button type="button" class="rsz-demo-button">Inicio</button>
                <button type="button" class="rsz-demo-button">Ajustes</button>
              </nav>
            </hp-resizable-panel>
            <hp-resizable-handle aria-label="Redimensionar la barra lateral">
              <span class="rsz-demo-grip" aria-hidden="true"></span>
            </hp-resizable-handle>
            <hp-resizable-panel min-size="30">
              <iframe
                class="rsz-demo-iframe"
                title="Vista previa"
                srcdoc="<body style='margin:0;padding:12px;font:14px system-ui;color:#94a3b8'>Contenido dentro de un iframe: el arrastre continúa por encima.</body>"
              ></iframe>
            </hp-resizable-panel>
          </hp-resizable>
        </div>
        <span class="rsz-demo-meta">Tamaños: <code id="rsz-basic-sizes"></code></span>
      </div>

      <div class="rsz-demo-section">
        <span class="rsz-demo-label">Vertical con altura fija</span>
        <div class="rsz-demo-frame">
          <hp-resizable orientation="vertical">
            <hp-resizable-panel default-size="60" min-size="20">
              <div class="rsz-demo-content">Editor</div>
            </hp-resizable-panel>
            <hp-resizable-handle aria-label="Redimensionar la consola"></hp-resizable-handle>
            <hp-resizable-panel min-size="20" collapsible>
              <div class="rsz-demo-content">Consola</div>
            </hp-resizable-panel>
          </hp-resizable>
        </div>
      </div>

      <div class="rsz-demo-section">
        <span class="rsz-demo-label">Grupos anidados</span>
        <div class="rsz-demo-frame rsz-demo-frame-tall">
          <hp-resizable>
            <hp-resizable-panel default-size="30" min-size="20">
              <div class="rsz-demo-content">Explorador</div>
            </hp-resizable-panel>
            <hp-resizable-handle aria-label="Redimensionar el explorador"></hp-resizable-handle>
            <hp-resizable-panel min-size="30">
              <hp-resizable orientation="vertical">
                <hp-resizable-panel min-size="20">
                  <div class="rsz-demo-content">Código</div>
                </hp-resizable-panel>
                <hp-resizable-handle aria-label="Redimensionar la terminal"></hp-resizable-handle>
                <hp-resizable-panel min-size="20">
                  <div class="rsz-demo-content">Terminal</div>
                </hp-resizable-panel>
              </hp-resizable>
            </hp-resizable-panel>
          </hp-resizable>
        </div>
      </div>

      <div class="rsz-demo-section">
        <span class="rsz-demo-label">Separador deshabilitado</span>
        <div class="rsz-demo-frame rsz-demo-frame-short">
          <hp-resizable>
            <hp-resizable-panel default-size="40">
              <div class="rsz-demo-content">Fijo</div>
            </hp-resizable-panel>
            <hp-resizable-handle aria-label="Separador fijo" disabled></hp-resizable-handle>
            <hp-resizable-panel>
              <div class="rsz-demo-content">Fijo</div>
            </hp-resizable-panel>
          </hp-resizable>
        </div>
      </div>

      <div class="rsz-demo-section" dir="rtl">
        <span class="rsz-demo-label" dir="ltr">De derecha a izquierda</span>
        <div class="rsz-demo-frame rsz-demo-frame-short">
          <hp-resizable>
            <hp-resizable-panel default-size="30" min-size="20" collapsible>
              <div class="rsz-demo-content">الشريط الجانبي</div>
            </hp-resizable-panel>
            <hp-resizable-handle aria-label="Redimensionar el panel derecho"></hp-resizable-handle>
            <hp-resizable-panel min-size="30">
              <div class="rsz-demo-content">المحتوى</div>
            </hp-resizable-panel>
          </hp-resizable>
        </div>
      </div>

    </div>
  `,
  init: () => {
    const root = document.getElementById("rsz-basic") as HeadlessResizable | null;
    const output = document.getElementById("rsz-basic-sizes");
    if (!root || !output) return;

    const show = () => {
      output.textContent = root.sizes.map((size) => `${size.toFixed(1)}%`).join(" · ");
    };
    root.addEventListener("hp-resize", show);
    show();
  },
};
