/** For this long after a panel opens over its trigger, a press there is still for the trigger. */
const COVERED_TRIGGER_MS = 500;

/**
 * Whether the user pressed where the trigger is, before seeing that the panel covers it: with a
 * double click, or after the hover opened the panel. A click of the keyboard has no `detail`.
 */
export function isForCoveredTrigger(
  { type, detail, timeStamp, clientX: x, clientY: y }: MouseEvent,
  trigger: Element,
  openedAt: number,
): boolean {
  if (type === "click" && !detail) return false;
  if (timeStamp - openedAt > COVERED_TRIGGER_MS) return false;
  // What is inside an inline trigger, such as an image, can be larger than the trigger.
  return [trigger, ...trigger.querySelectorAll("*")].some((element) =>
    Array.from(element.getClientRects()).some(
      ({ left, top, right, bottom }) => x >= left && x <= right && y >= top && y <= bottom,
    ),
  );
}

/**
 * What starts a press or comes from one. The page can need to know about any release. The browser
 * moves a slider with `touchstart`, whatever happens to the other events.
 */
const PRESS_EVENTS = ["pointerdown", "touchstart", "mousedown", "click", "auxclick"] as const;

/**
 * Call it when a panel opens, if it can cover its trigger. Nothing in the panel gets a press that
 * was for the trigger under it, nor the click of that press. For a panel with content of the page,
 * such as links and fields.
 *
 * @param root Holds the panel, which can be replaced.
 */
export function ignorePressesForTrigger(
  root: HTMLElement,
  { panel, trigger }: { panel(): Element | null; trigger(): Element | null },
): void {
  const openedAt = performance.now();
  const listening = new AbortController();
  /** The click of a slow press comes later than the user saw the panel. */
  let isPressIgnored = false;

  const isInPanel = (event: Event) => event.composedPath().includes(panel() as Element);
  const isForTrigger = (event: MouseEvent) => {
    const covered = trigger();
    return covered !== null && isForCoveredTrigger(event, covered, openedAt);
  };
  const handlePress = (event: Event) => {
    if (event.type === "pointerdown") {
      isPressIgnored = isInPanel(event) && isForTrigger(event as PointerEvent);
      if (performance.now() - openedAt > COVERED_TRIGGER_MS) listening.abort();
    }
    // Enter on a button, or `click()`.
    if (event.type === "click" && !(event as MouseEvent).detail) return;
    if (!isInPanel(event)) return;
    // The `touchstart` of a press comes after its `pointerdown`.
    const isIgnored =
      isPressIgnored || (event.type !== "touchstart" && isForTrigger(event as MouseEvent));
    if (!isIgnored) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  };
  const touch = new AbortController();
  for (const type of PRESS_EVENTS) {
    const { signal } = type === "touchstart" ? touch : listening;
    root.addEventListener(type, handlePress, { capture: true, passive: false, signal });
  }
  setTimeout(() => {
    // While it listens, the browser waits for it before it scrolls.
    touch.abort();
    if (!isPressIgnored) listening.abort();
  }, COVERED_TRIGGER_MS + 1);
}
