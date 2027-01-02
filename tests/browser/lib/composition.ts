import type { Locator } from "@playwright/test";

/**
 * Writes `text` with an input method in `field`, which has the focus, and does not confirm it.
 *
 * Playwright has no input method. Chromium turns this into real events. In the others they are
 * events from code, which change nothing by themselves.
 */
export async function compose(field: Locator, browserName: string, text: string) {
  if (browserName !== "chromium") {
    await field.evaluate((element: HTMLInputElement, text) => {
      element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      element.value = text;
      const init = { bubbles: true, data: text, inputType: "insertCompositionText" };
      element.dispatchEvent(new CompositionEvent("compositionupdate", init));
      element.dispatchEvent(new InputEvent("input", { ...init, isComposing: true }));
    }, text);
    return;
  }
  const devtools = await field.page().context().newCDPSession(field.page());
  const { length } = text;
  await devtools.send("Input.imeSetComposition", {
    text,
    selectionStart: length,
    selectionEnd: length,
  });
}

/**
 * A key that the input method uses while what compose() wrote is not confirmed. Escape cancels it,
 * and the others choose one of the words that it offers.
 */
export async function pressInComposition(
  field: Locator,
  browserName: string,
  key: "Escape" | "ArrowDown" | "ArrowUp",
) {
  if (browserName !== "chromium") {
    // Only an event from code can be part of a composition here. Safari ends the composition
    // first, so its key says it only with the code.
    const ends = key === "Escape";
    const endsFirst = ends && browserName === "webkit";
    await field.evaluate(
      (element, { key, ends, endsFirst }) => {
        const end = () =>
          element.dispatchEvent(
            new CompositionEvent("compositionend", { bubbles: true, data: "" }),
          );
        if (endsFirst) end();
        element.dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            code: key,
            keyCode: 229,
            isComposing: !endsFirst,
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
        if (ends && !endsFirst) end();
      },
      { key, ends, endsFirst },
    );
    return;
  }
  const devtools = await field.page().context().newCDPSession(field.page());
  await devtools.send("Input.dispatchKeyEvent", {
    type: "rawKeyDown",
    key,
    code: key,
    windowsVirtualKeyCode: 229,
  });
}
