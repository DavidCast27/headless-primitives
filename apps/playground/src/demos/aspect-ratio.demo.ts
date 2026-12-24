import { ComponentDemo } from "../types";
import "../styles/aspect-ratio.css";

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
      <figure>
        <hp-aspect-ratio class="aspect-ratio" ratio="16/9"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1200' height='800'%3E%3Crect width='1200' height='800' fill='%23fdba74'/%3E%3Ccircle cx='820' cy='300' r='110' fill='%23fff7ed'/%3E%3Cpath d='M0 800 400 260l250 330 180-210 370 420z' fill='%23475569'/%3E%3C/svg%3E" alt="Montañas al amanecer" /></hp-aspect-ratio>
        <figcaption>Imagen de 1200×800 en 16/9</figcaption>
      </figure>
    </div>
  `,
};
