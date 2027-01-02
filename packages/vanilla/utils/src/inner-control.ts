/** What the user operates by itself. `hp-label` passes its clicks on to another element. */
const CONTROLS =
  'a[href], button, input, select, textarea, label, hp-label, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]';

/**
 * Whether the event comes from a control inside `host`, such as a checkbox, its label or a link,
 * and not from `host` itself, its text or an icon. A disabled button must not stop those events:
 * only the button is disabled, and not what is in it.
 *
 * @internal
 */
export function isFromInnerControl(event: Event, host: Element): boolean {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(host))
    .some((node) => node instanceof Element && node.matches(CONTROLS));
}
