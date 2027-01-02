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

/** What starts a press or comes from one. The page can need to know about any release. */
const PRESS_EVENTS = ["pointerdown", "mousedown", "click", "auxclick"] as const;

export interface CoveredTriggerOptions {
  panel(): Element | null;
  trigger(): Element | null;
  /** When the panel opened, as `performance.now()` says it. */
  openedAt(): number;
}

/**
 * Until the signal ends, nothing in the panel gets a press that was for the trigger under it, nor
 * the click of that press. For a panel with content of the page, such as links and fields.
 *
 * @param root Holds the panel, which can be replaced.
 */
export function ignorePressesForTrigger(
  root: HTMLElement,
  { panel, trigger, openedAt }: CoveredTriggerOptions,
  signal: AbortSignal,
): void {
  /** The click of a slow press comes later than the user saw the panel. */
  let isPressIgnored = false;

  const handlePress = (event: MouseEvent) => {
    const covered = trigger();
    const isInPanel = event.composedPath().includes(panel() as Element);
    const isIgnored =
      isInPanel && covered !== null && isForCoveredTrigger(event, covered, openedAt());
    if (event.type === "pointerdown") isPressIgnored = isIgnored;
    const isOfPress = isPressIgnored && isInPanel && (event.type !== "click" || event.detail > 0);
    if (!isIgnored && !isOfPress) return;
    event.preventDefault();
    event.stopPropagation();
  };
  for (const type of PRESS_EVENTS) {
    root.addEventListener(type, handlePress, { capture: true, signal });
  }
}
