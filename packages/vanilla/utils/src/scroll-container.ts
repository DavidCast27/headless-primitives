/** Whether the user can scroll it. One with `overflow: hidden` only scrolls from code. */
export function isScrollContainer(element: Element): boolean {
  const { overflow, overflowY, overflowX } = getComputedStyle(element);
  return /auto|scroll|overlay/.test(overflow + overflowY + overflowX);
}
