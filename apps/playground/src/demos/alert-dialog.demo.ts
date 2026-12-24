import { ComponentDemo } from "../types";
import "../styles/alert-dialog.css";

export const alertDialogDemo: ComponentDemo = {
  title: "Alert Dialog",
  description:
    'Modal de confirmación destructiva. role="alertdialog" aplicado por el componente; ESC y click en backdrop NO cierran; el foco inicial cae en Cancelar (W3C APG).',
  html: `
    <div style="display: flex; gap: 1rem; align-items: center; padding: 2rem;">
      <hp-alert-dialog>
        <hp-alert-dialog-trigger class="btn btn-secondary">Open Alert Dialog</hp-alert-dialog-trigger>

        <hp-alert-dialog-backdrop class="alert-dialog-backdrop"></hp-alert-dialog-backdrop>

        <hp-alert-dialog-content class="alert-dialog-content">
          <hp-alert-dialog-title>Confirmar acción crítica</hp-alert-dialog-title>
          <hp-alert-dialog-description>
            Esta acción es irreversible. ¿Deseas continuar?
          </hp-alert-dialog-description>
          <div class="alert-dialog-actions">
            <hp-alert-dialog-cancel class="btn">Cancelar</hp-alert-dialog-cancel>
            <hp-alert-dialog-action class="btn btn-danger">Confirmar</hp-alert-dialog-action>
          </div>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    </div>
  `,
  init: () => {
    // Cancel y Action cierran automáticamente; aquí solo se podría reaccionar a hp-action
    // si quisieras ejecutar lógica de negocio antes del cierre. Sin lógica adicional para la demo.
  },
};
