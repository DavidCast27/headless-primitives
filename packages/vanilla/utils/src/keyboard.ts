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
 * computed style: there, the nearest `dir` tells.
 */
export function isRtl(element: Element): boolean {
  const { direction } = getComputedStyle(element);
  const dir = direction || element.closest("[dir]")?.getAttribute("dir");
  return dir?.toLowerCase() === "rtl";
}
