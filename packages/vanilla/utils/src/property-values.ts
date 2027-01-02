// A setter receives whatever the framework assigns. React clears a property with `null` or
// `undefined`, and passes `length="6"` as text. Vue clears a text with `""` and a number with
// `0`. These turn that into a value that the component can store.

/**
 * `true` or `false`, as a native boolean property reads it: `null`, `undefined`, `""` and `0`
 * are `false`. Any other text is `true`, `"false"` included.
 *
 * @internal
 */
export function toBoolean(value: unknown): boolean {
  return Boolean(value);
}

/**
 * The finite number in `value`, which can be a text, or `fallback` when there is none. An empty
 * text is not a number. `0` is, so a property that Vue clears needs its own rule for it.
 *
 * @internal
 */
export function toNumber<T extends number | null | undefined>(
  value: unknown,
  fallback: T,
): number | T {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof number === "number" && Number.isFinite(number) ? number : fallback;
}

/**
 * `value` if it is one of `values`, or `fallback`.
 *
 * @internal
 */
export function oneOf<const T extends string | null | undefined>(
  value: unknown,
  values: readonly T[],
  fallback: T,
): T {
  return values.includes(value as T) ? (value as T) : fallback;
}

/**
 * Writes `text` in the attribute, or removes it for `null`, unless it is already so. For a setter
 * whose property Lit cannot reflect: with a value that the element generates, or with one that
 * Vue clears by assigning `""` or `0` and then removing the attribute. Only that removal tells the
 * clear from the real value, so it has to find an attribute.
 *
 * Writing it assigns the text to the property, so the setter stores its own value after this.
 *
 * @internal
 */
export function mirrorAttribute(element: Element, name: string, text: string | null) {
  if (element.getAttribute(name) === text) return;
  if (text === null) element.removeAttribute(name);
  else element.setAttribute(name, text);
}

/**
 * Removes the attribute when its text is `"false"`, and returns whether it did. For the
 * `attributeChangedCallback()` of a boolean whose attribute has a dash: no property has that
 * name, so Vue writes the text of `false` in it. HTML has no such boolean to agree with.
 *
 * @internal
 */
export function removeFalse(element: Element, name: string): boolean {
  if (element.getAttribute(name) !== "false") return false;
  element.removeAttribute(name);
  return true;
}
