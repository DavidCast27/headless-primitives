import { composedPathOf } from "./composed-tree.js";

/**
 * Whether an input method uses the key, for example to choose or cancel what the user is
 * composing. WebKit sends the last key of a composition after its end, with the code 229.
 */
export function isComposing(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}

/**
 * Whether the text around the element goes from right to left, from its `dir` or its CSS. Read it
 * each time that you need it, because it can change. An element that is out of the document has no
 * computed style: there, the nearest valid `dir` tells, and `auto` counts as left to right.
 */
export function isRtl(element: Element): boolean {
  const { direction } = getComputedStyle(element);
  if (direction) return direction === "rtl";
  const dirs = composedPathOf(element).map((node) => (node as Element).getAttribute?.("dir") ?? "");
  return dirs.find((dir) => /^(rtl|ltr|auto)$/i.test(dir))?.toLowerCase() === "rtl";
}
