import type { ResizableOrientation } from "./types.js";

export type HandleAction =
  | { type: "step"; delta: number } // signed change of the previous panel
  | { type: "edge"; edge: "min" | "max" }
  | { type: "toggle" };

export interface ResizeHost extends HTMLElement {
  orientation: ResizableOrientation;
  refresh(): void; // a child connected or its configuration changed
}

/** The group an element is a direct child of. It may not be upgraded yet. */
export function parentHost(element: Element): ResizeHost | null {
  const parent = element.parentElement;
  return parent?.localName === "hp-resizable" ? (parent as ResizeHost) : null;
}
