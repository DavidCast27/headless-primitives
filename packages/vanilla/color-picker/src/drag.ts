export interface DragHandlers {
  /** Position on the surface as 0-1 ratios from its top left corner, clamped. */
  onMove(x: number, y: number): void;
  /** The pointer was released or canceled by the browser. */
  onEnd(): void;
}

const clampRatio = (value: number): number => Math.min(Math.max(value, 0), 1);

/**
 * Follows the pointer of a `pointerdown` event until it is released, wherever it goes. Reports
 * the initial position before returning. The returned function stops without calling `onEnd`.
 */
export function startDrag(
  surface: HTMLElement,
  event: PointerEvent,
  handlers: DragHandlers,
): () => void {
  const { pointerId } = event;

  const move = (moveEvent: PointerEvent) => {
    if (moveEvent.pointerId !== pointerId) return;
    const { left, top, width, height } = surface.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    handlers.onMove(
      clampRatio((moveEvent.clientX - left) / width),
      clampRatio((moveEvent.clientY - top) / height),
    );
  };

  const end = (endEvent: PointerEvent) => {
    if (endEvent.pointerId !== pointerId) return;
    stop();
    if (endEvent.type === "pointerup") suppressOutsideClick(surface);
    handlers.onEnd();
  };

  const stop = () => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", end);
    document.removeEventListener("pointercancel", end);
  };

  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);
  move(event);
  return stop;
}

/**
 * Releasing a drag outside the surface makes the browser click the common ancestor of both
 * points, which popovers would take as a click outside them. That click comes right after
 * `pointerup`, so the listener lives only until the next task.
 */
function suppressOutsideClick(surface: HTMLElement): void {
  const onClick = (event: MouseEvent) => {
    if (!event.composedPath().includes(surface)) event.stopPropagation();
  };
  window.addEventListener("click", onClick, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", onClick, { capture: true }), 0);
}
