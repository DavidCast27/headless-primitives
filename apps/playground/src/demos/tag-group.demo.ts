import { ComponentDemo } from "../types";
import "../styles/tag-group.css";

export const tagGroupDemo: ComponentDemo = {
  title: "Tag Group",
  description: "Tags with a single tab stop and optional removal.",
  html: `
    <div class="tag-group-demo">
      <p>Arrows, Home and End move between tags. Delete or Backspace removes one.</p>
      <hp-tag-group id="tag-group-filters" aria-label="Active filters">
        ${["React", "Vue", "Svelte", "Angular"]
          .map(
            (name) => `
        <hp-tag value="${name.toLowerCase()}" removable>
          <hp-tag-content>${name}<hp-tag-dismiss aria-label="Remove ${name}">×</hp-tag-dismiss></hp-tag-content>
        </hp-tag>`,
          )
          .join("")}
        <hp-tag value="lit" disabled><hp-tag-content>Lit (disabled)</hp-tag-content></hp-tag>
      </hp-tag-group>
      <button class="btn btn-secondary" id="tag-group-reset">Reset filters</button>
    </div>
  `,
  init: () => {
    const group = document.getElementById("tag-group-filters");
    if (!group) return;
    const initial = group.innerHTML;

    // The component only asks: removing the tag is up to the consumer
    group.addEventListener("hp-remove", (event) => (event.target as Element).remove());
    document.getElementById("tag-group-reset")?.addEventListener("click", () => {
      group.innerHTML = initial;
    });
  },
};
