import { ComponentDemo } from "../types";
import "../styles/visually-hidden.css";

export const visuallyHiddenDemo: ComponentDemo = {
  title: "Visually Hidden primitive",
  description: "Visually hidden content that stays available to screen readers.",
  html: `
    <div class="visually-hidden-demo-box">
      <button type="button" class="visually-hidden-demo-button">
        <span aria-hidden="true">✕</span>
        <hp-visually-hidden>Close</hp-visually-hidden>
      </button>
      <p class="visually-hidden-demo-note">
        The button shows only an icon; its accessible name is "Close".
      </p>
    </div>
  `,
};
