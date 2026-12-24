import { ComponentDemo } from "../types";
import "./aspect-ratio.css";

export const aspectRatioDemo: ComponentDemo = {
  title: "Aspect Ratio primitive",
  description: "Contenedor que mantiene una proporción fija para imágenes, videos o iframes.",
  html: `
    <div class="aspect-ratio-demo">
      <figure>
        <hp-aspect-ratio class="aspect-ratio" ratio="16/9"><div>16/9</div></hp-aspect-ratio>
        <figcaption>Video</figcaption>
      </figure>
      <figure>
        <hp-aspect-ratio class="aspect-ratio" ratio="4/3"><div>4/3</div></hp-aspect-ratio>
        <figcaption>Foto</figcaption>
      </figure>
      <figure>
        <hp-aspect-ratio class="aspect-ratio"><div>1/1</div></hp-aspect-ratio>
        <figcaption>Por defecto</figcaption>
      </figure>
    </div>
  `,
};
