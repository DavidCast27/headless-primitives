import { ComponentDemo } from "../types";
import "../styles/callout.css";

export const calloutDemo: ComponentDemo = {
  title: "Callout",
  description: "Inline message region that stays in the document flow.",
  html: `
    <div class="callout-demo">
      <hp-callout>
        <hp-callout-title>Heads up</hp-callout-title>
        A new version is available.
      </hp-callout>
      <hp-callout severity="success" dismissible>Your changes have been saved.</hp-callout>
      <hp-callout severity="warning" dismissible>
        Your trial ends in three days.
        <hp-callout-dismiss>Got it</hp-callout-dismiss>
      </hp-callout>
      <button class="btn btn-secondary" id="callout-add-error">Show urgent error</button>
      <div id="callout-slot"></div>
    </div>
  `,
  init: () => {
    const button = document.getElementById("callout-add-error");
    const slot = document.getElementById("callout-slot");

    button?.addEventListener("click", () => {
      const callout = document.createElement("hp-callout");
      callout.setAttribute("severity", "error");
      callout.setAttribute("live", "assertive");
      callout.setAttribute("dismissible", "");
      callout.textContent = "The connection was lost.";
      slot?.replaceChildren(callout);
    });
  },
};
