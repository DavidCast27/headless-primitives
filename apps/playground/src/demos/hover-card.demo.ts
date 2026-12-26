import { ComponentDemo } from "../types";
import "../styles/hover-card.css";

const card = (handle: string, name: string, bio: string, attributes = "") =>
  `<hp-hover-card ${attributes}><hp-hover-card-trigger><a href="#${handle}">@${handle}</a></hp-hover-card-trigger><hp-hover-card-content class="hover-card-panel"><span class="hover-card-name">${name}</span><span class="hover-card-bio">${bio}</span><a href="#${handle}-profile">View profile</a></hp-hover-card-content></hp-hover-card>`;

const ada = "Wrote the first algorithm meant for a machine.";

export const hoverCardDemo: ComponentDemo = {
  title: "Hover Card",
  description: "Rich preview that opens on hover or keyboard focus.",
  html: `
    <div class="hover-card-demo">
      <p>Hover a link or Tab to it. Escape closes the card. Touch cannot open it.</p>
      <p>Written by ${card("ada", "Ada Lovelace", ada)}, with notes by ${card("charles", "Charles Babbage", "Designed the Analytical Engine.", 'align="end" open-delay="200"')}.</p>
      <p class="hover-card-narrow">A link that wraps over two lines: ${card("augusta-ada-king-countess-of-lovelace-first-programmer", "Augusta Ada King", ada)}.</p>
      <p class="hover-card-right">${card("edge", "Right edge", "The card stays inside the viewport.")}</p>
      <p><button class="btn" id="hover-card-toggle" type="button">Toggle from code</button> ${card("code", "Controlled", "Opened with the open property.", 'id="hover-card-controlled"')} <span id="hover-card-log" role="status"></span></p>
    </div>
  `,
  init: () => {
    const controlled = document.getElementById("hover-card-controlled") as
      | (HTMLElement & { open: boolean })
      | null;
    const log = document.getElementById("hover-card-log");
    if (!controlled || !log) return;

    document.getElementById("hover-card-toggle")?.addEventListener("click", () => {
      controlled.open = !controlled.open;
    });
    controlled.addEventListener("hp-open-change", (event) => {
      log.textContent = `hp-open-change: ${(event as CustomEvent).detail.open}`;
    });
  },
};
