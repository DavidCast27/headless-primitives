import type { ResizableOrientation } from "./types.js";

export type HandleAction =
  | { type: "step"; delta: number } // signed change of the previous panel
  | { type: "edge"; edge: "min" | "max" }
  | { type: "toggle" };

export interface ResizeHost extends HTMLElement {
  orientation: ResizableOrientation;
  refresh(): void; // a panel connected or its configuration changed
  sync(): void; // a handle connected or changed: sizes stay unless the panels did
  act(handle: HTMLElement, action: HandleAction): void; // user input on a handle
  startDrag(handle: HTMLElement, event: PointerEvent): boolean; // false: the drag did not start
  moveDrag(event: PointerEvent): void;
  endDrag(): void;
}

/** Right-to-left flexbox mirrors a horizontal group, so input follows the visual direction. */
export function isMirrored(host: ResizeHost): boolean {
  return host.orientation === "horizontal" && getComputedStyle(host).direction === "rtl";
}

/** The group an element is a direct child of. It may not be upgraded yet. */
export function parentHost(element: Element): ResizeHost | null {
  const parent = element.parentElement;
  return parent?.localName === "hp-resizable" ? (parent as ResizeHost) : null;
}
