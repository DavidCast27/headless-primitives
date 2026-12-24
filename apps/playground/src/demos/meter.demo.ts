import { ComponentDemo } from "../types";
import "@headless-primitives/meter";
import "./meter.css";

export const meterDemo: ComponentDemo = {
  title: "Meter primitive",
  description: "A value within a known range, with optimum and sub-optimum zones.",
  html: `
    <div class="meter-demo">
      <div class="meter-demo-header">
        <span id="meter-label">Disk usage</span>
        <span id="meter-output">40% (optimum)</span>
      </div>
      <hp-meter id="meter-dyn" class="meter" value="40" low="50" high="80" optimum="0" aria-labelledby="meter-label">
        <hp-meter-track>
          <hp-meter-fill></hp-meter-fill>
        </hp-meter-track>
      </hp-meter>
      <input id="meter-input" type="range" min="0" max="100" value="40" aria-label="Set disk usage" />
    </div>
  `,
  init: () => {
    const meter = document.getElementById("meter-dyn") as any;
    const input = document.getElementById("meter-input") as HTMLInputElement | null;
    const output = document.getElementById("meter-output");

    input?.addEventListener("input", () => {
      if (!meter) return;
      meter.value = Number(input.value);
      if (output) output.textContent = `${input.value}% (${meter.getAttribute("data-range")})`;
    });
  },
};
