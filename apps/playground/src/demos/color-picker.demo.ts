import { ComponentDemo } from "../types";
import "../styles/color-picker.css";
import type { ColorChangeDetail } from "@headless-primitives/color-picker";

export const colorPickerDemo: ComponentDemo = {
  title: "Color Picker primitive",
  description: "Composable, stylable equivalent of the native color input.",
  html: `
    <div class="color-demo">
      <section class="color-demo-section">
        <h3 id="color-demo-inline">Inline panel</h3>
        <hp-color-picker value="#3b82f6" role="group" aria-labelledby="color-demo-inline">
          <hp-color-area></hp-color-area>
          <hp-color-slider channel="hue"></hp-color-slider>
          <hp-color-slider channel="alpha"></hp-color-slider>
          <div class="color-demo-row">
            <hp-color-swatch></hp-color-swatch>
            <hp-color-input label="Color value"></hp-color-input>
          </div>
        </hp-color-picker>
      </section>

      <section class="color-demo-section">
        <h3>Inside a popover</h3>
        <hp-color-picker value="#db2777">
          <hp-popover>
            <hp-popover-trigger role="button" class="color-demo-trigger">
              Accent color
              <hp-color-swatch></hp-color-swatch>
            </hp-popover-trigger>
            <hp-popover-content class="color-demo-popover">
              <hp-popover-title>Accent color</hp-popover-title>
              <hp-color-area></hp-color-area>
              <hp-color-slider channel="hue"></hp-color-slider>
              <hp-color-slider channel="alpha"></hp-color-slider>
              <hp-color-input label="Color value"></hp-color-input>
              <div class="color-demo-row" role="group" aria-label="Presets">
                <hp-color-swatch selectable value="#dc2626" aria-label="Red"></hp-color-swatch>
                <hp-color-swatch selectable value="#16a34a" aria-label="Green"></hp-color-swatch>
                <hp-color-swatch selectable value="#db2777" aria-label="Pink"></hp-color-swatch>
              </div>
            </hp-popover-content>
          </hp-popover>
        </hp-color-picker>
      </section>

      <p>Last hp-change: <output id="color-demo-output">none</output></p>
    </div>
  `,
  init: () => {
    const output = document.getElementById("color-demo-output");

    document.querySelectorAll(".color-demo hp-color-picker").forEach((picker) => {
      picker.addEventListener("hp-change", (event) => {
        const { value } = (event as CustomEvent<ColorChangeDetail>).detail;
        if (output) output.textContent = value;
      });
    });

    // hp-popover does not return focus, which would be lost with the hidden content
    const trigger = document.querySelector<HTMLElement>(".color-demo-trigger");
    const content = document.querySelector(".color-demo-popover");
    document.querySelector(".color-demo hp-popover")?.addEventListener("hp-close", () => {
      if (content?.contains(document.activeElement)) trigger?.focus();
    });
  },
};
