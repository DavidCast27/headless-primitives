/**
 * Whether an input method uses the key, for example to choose or cancel what the user is
 * composing. WebKit sends the last key of a composition after its end, with the code 229.
 */
export function isComposing(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === 229;
}
