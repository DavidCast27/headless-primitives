/** What the user operates by itself. `hp-label` passes its clicks on to another element. */
const CONTROLS =
  'a[href], button, input, select, textarea, label, hp-label, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]';

/**
 * Whether the event comes from a control inside `host`, such as a checkbox, its label or a link,
 * and not from `host` itself, its text or an icon. For a disabled host: its own clicks run no
 * listener, and the ones of the control run at least the listeners on that control.
 *
 * @internal
 */
export function isFromInnerControl(event: Event, host: Element): boolean {
  const path = event.composedPath();
  return path
    .slice(0, path.indexOf(host))
    .some((node) => node instanceof Element && node.matches(CONTROLS));
}
