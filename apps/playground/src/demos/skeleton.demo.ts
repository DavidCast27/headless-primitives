import { ComponentDemo } from "../types";
import "./skeleton.css";
import type { HeadlessSkeleton } from "@headless-primitives/skeleton";
import "@headless-primitives/skeleton";

export const skeletonDemo: ComponentDemo = {
  title: "Skeleton primitive",
  description: "Loading placeholder that exposes state and leaves the visuals to you.",
  html: `
    <div style="width: 100%; max-width: 360px; display: flex; flex-direction: column; gap: 1rem;">
      <div style="display: flex; gap: 1rem; align-items: center;">
        <hp-skeleton as="circle" class="skeleton">
          <div style="width: 48px; height: 48px; border-radius: 50%; background: var(--primary-color);"></div>
        </hp-skeleton>
        <hp-skeleton as="text" class="skeleton"><strong>Ada Lovelace</strong></hp-skeleton>
      </div>
      <hp-skeleton as="rect" class="skeleton">
        <p style="margin-bottom: 0.5rem;">The first algorithm intended for a machine.</p>
        <button class="btn btn-secondary">Read more</button>
      </hp-skeleton>
      <button id="btn-skeleton-toggle" class="btn btn-primary">Toggle loading</button>
      <span id="skeleton-status" role="status" style="font-size: 0.75rem; color: var(--text-secondary);">Loading profile</span>
    </div>
  `,
  init: () => {
    const button = document.getElementById("btn-skeleton-toggle");
    const status = document.getElementById("skeleton-status");
    const skeletons = document.querySelectorAll<HeadlessSkeleton>("hp-skeleton");

    button?.addEventListener("click", () => {
      const loading = !skeletons[0]?.loading;
      skeletons.forEach((skeleton) => (skeleton.loading = loading));
      if (status) status.textContent = loading ? "Loading profile" : "Profile loaded";
    });
  },
};
