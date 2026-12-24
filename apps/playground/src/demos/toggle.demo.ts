import { ComponentDemo } from "../types";
import "../styles/toggle.css";

export const toggleDemo: ComponentDemo = {
  title: "Toggle primitive",
  description:
    'Botón presionable con estado on/off — role="button" + aria-pressed. Para grupos, usa toggle-group.',
  html: `
    <div class="toggle-demo">
      <h3>Standalone toggles</h3>
      <div class="toggle-row">
        <hp-toggle class="toggle">
          <span>Notify</span>
        </hp-toggle>
        <hp-toggle class="toggle" pressed>
          <span>Pinned</span>
        </hp-toggle>
        <hp-toggle class="toggle" disabled>
          <span>Disabled</span>
        </hp-toggle>
      </div>

      <h3>Formatting toolbar</h3>
      <hp-toolbar class="toggle-toolbar" label="Text formatting">
        <hp-toggle class="toggle toggle-icon" aria-label="Bold">
          <strong>B</strong>
        </hp-toggle>
        <hp-toggle class="toggle toggle-icon" aria-label="Italic">
          <em>I</em>
        </hp-toggle>
        <hp-toggle class="toggle toggle-icon" aria-label="Underline">
          <u>U</u>
        </hp-toggle>
      </hp-toolbar>

      <h3>Show password (icon toggle)</h3>
      <div class="toggle-row">
        <input class="toggle-password-input" type="password" value="hunter2" placeholder="Password" />
        <hp-toggle class="toggle toggle-eye" aria-label="Show password" id="pw-toggle">
          <span class="eye-closed">●●</span>
          <span class="eye-open">○○</span>
        </hp-toggle>
      </div>
    </div>
  `,
  init: () => {
    const eyeBtn = document.getElementById("pw-toggle");
    const input = document.querySelector(".toggle-password-input") as HTMLInputElement | null;
    if (!eyeBtn || !input) return;
    eyeBtn.addEventListener("hp-change", (e: Event) => {
      const detail = (e as CustomEvent<{ pressed: boolean }>).detail;
      input.type = detail.pressed ? "text" : "password";
    });
  },
};
