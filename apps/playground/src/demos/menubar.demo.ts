import { ComponentDemo } from "../types";
import "../styles/menubar.css";

const spanish = {
  label: "Aplicación",
  file: "Archivo",
  new: "Nuevo",
  open: "Abrir…",
  restore: "Restaurar versión",
  share: "Compartir",
  email: "Correo electrónico",
  link: "Copiar enlace",
  export: "Exportar como",
  image: "Imagen PNG",
  print: "Imprimir",
  edit: "Editar",
  undo: "Deshacer",
  redo: "Rehacer",
  cut: "Cortar",
  copy: "Copiar",
  paste: "Pegar",
  view: "Ver",
  ruler: "Regla",
  grid: "Cuadrícula",
  zoom: "Nivel de zoom",
  fullscreen: "Pantalla completa",
};

const arabic: typeof spanish = {
  label: "التطبيق",
  file: "ملف",
  new: "جديد",
  open: "فتح…",
  restore: "استعادة الإصدار",
  share: "مشاركة",
  email: "البريد الإلكتروني",
  link: "نسخ الرابط",
  export: "تصدير بصيغة",
  image: "صورة PNG",
  print: "طباعة",
  edit: "تحرير",
  undo: "تراجع",
  redo: "إعادة",
  cut: "قص",
  copy: "نسخ",
  paste: "لصق",
  view: "عرض",
  ruler: "المسطرة",
  grid: "الشبكة",
  zoom: "مستوى التكبير",
  fullscreen: "ملء الشاشة",
};

const menubar = (id: string, text: typeof spanish) => `
        <hp-menubar id="${id}" aria-label="${text.label}">
          <hp-menubar-menu value="file">
            <hp-menubar-trigger>${text.file}</hp-menubar-trigger>
            <hp-menubar-content>
              <hp-menubar-item value="new">${text.new}</hp-menubar-item>
              <hp-menubar-item value="open">${text.open}</hp-menubar-item>
              <hp-menubar-item value="restore" disabled>${text.restore}</hp-menubar-item>
              <hp-separator></hp-separator>
              <hp-menubar-sub>
                <hp-menubar-sub-trigger>${text.share}</hp-menubar-sub-trigger>
                <hp-menubar-sub-content>
                  <hp-menubar-item value="email">${text.email}</hp-menubar-item>
                  <hp-menubar-item value="link">${text.link}</hp-menubar-item>
                  <hp-menubar-sub>
                    <hp-menubar-sub-trigger>${text.export}</hp-menubar-sub-trigger>
                    <hp-menubar-sub-content>
                      <hp-menubar-item value="pdf">PDF</hp-menubar-item>
                      <hp-menubar-item value="image">${text.image}</hp-menubar-item>
                    </hp-menubar-sub-content>
                  </hp-menubar-sub>
                </hp-menubar-sub-content>
              </hp-menubar-sub>
              <hp-separator></hp-separator>
              <hp-menubar-item value="print">${text.print}</hp-menubar-item>
            </hp-menubar-content>
          </hp-menubar-menu>
          <hp-menubar-menu value="edit">
            <hp-menubar-trigger>${text.edit}</hp-menubar-trigger>
            <hp-menubar-content>
              <hp-menubar-item value="undo">${text.undo}</hp-menubar-item>
              <hp-menubar-item value="redo" disabled>${text.redo}</hp-menubar-item>
              <hp-separator></hp-separator>
              <hp-menubar-item value="cut">${text.cut}</hp-menubar-item>
              <hp-menubar-item value="copy">${text.copy}</hp-menubar-item>
              <hp-menubar-item value="paste">${text.paste}</hp-menubar-item>
            </hp-menubar-content>
          </hp-menubar-menu>
          <hp-menubar-menu value="view">
            <hp-menubar-trigger>${text.view}</hp-menubar-trigger>
            <hp-menubar-content>
              <hp-menubar-checkbox-item value="ruler" checked>${text.ruler}</hp-menubar-checkbox-item>
              <hp-menubar-checkbox-item value="grid">${text.grid}</hp-menubar-checkbox-item>
              <hp-separator></hp-separator>
              <hp-menubar-radio-group value="100" aria-label="${text.zoom}">
                <hp-menubar-radio-item value="50">50 %</hp-menubar-radio-item>
                <hp-menubar-radio-item value="100">100 %</hp-menubar-radio-item>
                <hp-menubar-radio-item value="200">200 %</hp-menubar-radio-item>
              </hp-menubar-radio-group>
              <hp-separator></hp-separator>
              <hp-menubar-item value="fullscreen">${text.fullscreen}</hp-menubar-item>
            </hp-menubar-content>
          </hp-menubar-menu>
        </hp-menubar>`;

export const menubarDemo: ComponentDemo = {
  title: "Menubar primitive",
  description:
    "Barra de menús de escritorio con submenús, casillas y opciones exclusivas. Se maneja con flechas, Inicio, Fin, Escape o escribiendo las primeras letras de una opción.",
  html: `
    <div class="mbr-demo">

      <div class="mbr-demo-section">
        <span class="mbr-demo-label">Archivo, Editar y Ver</span>${menubar("mbr-main", spanish)}
        <span class="mbr-demo-meta">Último evento: <code id="mbr-event">ninguno</code></span>
        <input id="mbr-input" aria-label="Nombre del documento" value="Documento sin título" />
      </div>

      <div class="mbr-demo-section">
        <span class="mbr-demo-label">De derecha a izquierda</span>
        <div dir="rtl" lang="ar">${menubar("mbr-rtl", arabic)}
        </div>
      </div>

      <div class="mbr-demo-section">
        <span class="mbr-demo-label">Dentro de un diálogo</span>
        <hp-dialog id="mbr-dialog">
          <hp-dialog-trigger class="mbr-demo-button">Abrir el editor</hp-dialog-trigger>
          <hp-dialog-backdrop class="mbr-demo-backdrop"></hp-dialog-backdrop>
          <hp-dialog-content class="mbr-demo-dialog">
            <hp-dialog-title>Editor</hp-dialog-title>${menubar("mbr-in-dialog", spanish)}
            <p>Escape cierra primero el menú abierto y después el diálogo.</p>
            <hp-dialog-close class="mbr-demo-button">Cerrar</hp-dialog-close>
          </hp-dialog-content>
        </hp-dialog>
      </div>

      <div class="mbr-demo-section">
        <span class="mbr-demo-label">Junto al borde derecho</span>
        <span class="mbr-demo-meta">El menú «Cuenta» está en la esquina inferior derecha de la ventana.</span>
        <hp-menubar id="mbr-edge" class="mbr-demo-edge" aria-label="Cuenta">
          <hp-menubar-menu value="account">
            <hp-menubar-trigger>Cuenta</hp-menubar-trigger>
            <hp-menubar-content>
              <hp-menubar-item value="profile">Perfil</hp-menubar-item>
              <hp-menubar-sub>
                <hp-menubar-sub-trigger>Idioma</hp-menubar-sub-trigger>
                <hp-menubar-sub-content>
                  <hp-menubar-item value="es">Español</hp-menubar-item>
                  <hp-menubar-item value="en">Inglés</hp-menubar-item>
                </hp-menubar-sub-content>
              </hp-menubar-sub>
              <hp-menubar-item value="logout">Cerrar sesión</hp-menubar-item>
            </hp-menubar-content>
          </hp-menubar-menu>
        </hp-menubar>
      </div>

    </div>
  `,
  init: () => {
    const root = document.getElementById("mbr-main");
    const output = document.getElementById("mbr-event");
    if (!root || !output) return;

    for (const type of ["hp-value-change", "hp-select", "hp-change"]) {
      root.addEventListener(type, (event) => {
        output.textContent = `${type} ${JSON.stringify((event as CustomEvent).detail, ["value", "label", "checked"])}`;
      });
    }
  },
};
