/**
 * What the pointer and the focus do to a tooltip. The rules of `layers*.spec.ts` run on it too, but
 * the CSS of their page lets the pointer go through an open one.
 */
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { isWebKit, leavePointer, pressPage, pressTab, SETTLE } from "./lib/layer.js";
import { loadPage, PACKAGES } from "./lib/page.js";

const STYLES = ["theme.css", "tooltip.css"];

const TOOLTIP = `
  <hp-tooltip id="tooltip" show-delay="100">
    <hp-tooltip-trigger><button id="button">Save the file</button></hp-tooltip-trigger>
    <hp-tooltip-content id="content">Saves the file in the folder of the project</hp-tooltip-content>
  </hp-tooltip>`;

/** Shows `markup` with the tooltip away from the edges, and notes each `data-state` of it. */
async function show(page: Page, { styles = false, markup = TOOLTIP, packages = ["tooltip"] } = {}) {
  await loadPage(page, `<div style="padding: 200px 400px">${markup}</div>`, packages);
  for (const file of styles ? STYLES : []) {
    await page.addStyleTag({ path: join(PACKAGES, "styles/src", file) });
  }
  const states = await page.locator("#content").evaluateHandle((content) => {
    const states: (string | null)[] = [];
    new MutationObserver(() => states.push(content.getAttribute("data-state"))).observe(content, {
      attributeFilter: ["data-state"],
    });
    return states;
  });
  return { states: () => states.evaluate((all) => [...all]) };
}

const boxOf = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

/** A part of the text that is not over the button: both sheets leave it at its right end. */
async function textBesideButton(page: Page) {
  const button = await boxOf(page, "#button");
  const content = await boxOf(page, "#content");
  const place = { x: content.x + content.width - 5, y: content.y + content.height / 2 };
  expect(place.x).toBeGreaterThan(button.x + button.width);
  return place;
}

/** Waits until the entry animation ends, and the tooltip is where it stays. */
async function finishMoving(page: Page) {
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await page
    .locator("#content")
    .evaluate((content) => Promise.all(content.getAnimations().map((one) => one.finished)));
}

/** Moves the focus of the page, which nothing has yet, to the button. */
async function tabToButton(page: Page) {
  await pressTab(page);
  await expect(page.locator("#button")).toBeFocused();
}

for (const styles of [false, true]) {
  const sheet = styles ? "the optional styles" : "base.css alone";

  test(`with ${sheet}, it does not blink while the pointer moves over its trigger`, async ({
    page,
  }) => {
    const { states } = await show(page, { styles });
    const { x, y, width, height } = await boxOf(page, "#button");
    // Along its top, its middle and its bottom. Slower than the delays after which it hides and
    // shows.
    for (const row of [2, height / 2, height - 2]) {
      for (let step = 0; step <= 20; step++) {
        await page.mouse.move(x + 2 + ((width - 4) * step) / 20, y + row);
        await page.waitForTimeout(40);
      }
    }
    expect(await states()).toEqual(["open"]);
  });

  test(`with ${sheet}, a click on its trigger gets to the button`, async ({ page }) => {
    await show(page, { styles });
    await page.locator("#button").evaluate((button) => {
      button.onclick = () => (button.dataset.clicks = `${Number(button.dataset.clicks ?? 0) + 1}`);
    });
    const { x, y, width, height } = await boxOf(page, "#button");
    const places = [0.1, 0.5, 0.9];
    for (const [index, place] of places.entries()) {
      await page.mouse.move(x + width * place, y + height / 2);
      await finishMoving(page);
      await page.waitForTimeout(SETTLE);
      await page.mouse.down();
      await page.mouse.up();
      await expect(page.locator("#button")).toHaveAttribute("data-clicks", `${index + 1}`);
    }
  });

  test(`with ${sheet}, the pointer can move onto its text`, async ({ page }) => {
    const { states } = await show(page, { styles });
    await page.locator("#button").hover();
    await finishMoving(page);
    const button = await boxOf(page, "#button");
    const target = await textBesideButton(page);
    await page.mouse.move(target.x, target.y, { steps: 20 });
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual(["open"]);

    // And back to the button, and away.
    await page.mouse.move(button.x + 5, button.y + button.height / 2, { steps: 20 });
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual(["open"]);
    await page.mouse.move(target.x, target.y, { steps: 20 });
    await leavePointer(page);
    await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
    expect(await states()).toEqual(["open", "closed"]);
  });

  test(`with ${sheet}, a pointer that jumps onto its text keeps it until it leaves`, async ({
    page,
  }) => {
    const { states } = await show(page, { styles });
    for (const moveOnText of [false, true]) {
      await page.locator("#button").hover();
      await finishMoving(page);
      const { x, y } = await textBesideButton(page);
      await page.mouse.move(x, y);
      if (moveOnText) await page.mouse.move(x - 1, y);
      await page.waitForTimeout(SETTLE);
      await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
      await leavePointer(page);
      await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
    }
    expect(await states()).toEqual(["open", "closed", "open", "closed"]);
  });

  test(`with ${sheet}, a pointer that jumps onto its text and back keeps it`, async ({ page }) => {
    const { states } = await show(page, { styles });
    await page.locator("#button").hover();
    await finishMoving(page);
    const { x, y } = await textBesideButton(page);
    await page.mouse.move(x, y);
    const button = await boxOf(page, "#button");
    await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual(["open"]);
  });
}

test("in a shadow root, a pointer that jumps onto its text keeps it", async ({ page }) => {
  await loadPage(page, `<div id="host" style="padding: 200px 400px"></div>`, ["tooltip"]);
  // The sheet of the page does not get in there.
  await page.locator("#host").evaluate((host, markup) => {
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `${markup}<style>
      hp-tooltip-content { position: absolute; white-space: nowrap; transform: translateX(-50%) }
      [data-state="closed"] { visibility: hidden }
      [data-hp-covers-trigger] { pointer-events: none }
    </style>`;
  }, TOOLTIP);
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y);
  await page.waitForTimeout(SETTLE);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await leavePointer(page);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
});

const IFRAME = `<iframe style="position: absolute; left: 0; top: 0; width: 150px; height: 150px"
  srcdoc="<p>Text</p>"></iframe>`;

test("a pointer that jumps onto its text and then into an iframe closes it", async ({ page }) => {
  await show(page, { markup: TOOLTIP + IFRAME });
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y);
  await page.waitForTimeout(SETTLE);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await page.mouse.move(75, 75);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
});

/** Puts another content in the tooltip, as a render of the page does. */
const replaceContent = (page: Page, text: string) =>
  page.locator("#content").evaluate((content, text) => {
    const next = document.createElement("hp-tooltip-content");
    next.id = "content";
    next.textContent = text;
    content.replaceWith(next);
  }, text);

test("a content that is replaced under the pointer closes when the pointer is not on the new one", async ({
  page,
}) => {
  await show(page);
  for (const text of ["Saves the file in the folder of the project", "Saved"]) {
    await page.locator("#button").hover();
    await finishMoving(page);
    const { x, y } = await textBesideButton(page);
    await page.mouse.move(x, y, { steps: 20 });
    await replaceContent(page, text);
    // The same text is under the pointer again. A shorter one is not.
    const isUnderPointer = await page
      .locator("#content")
      .evaluate((content, [x, y]) => content.contains(document.elementFromPoint(x, y)), [x, y]);
    expect(isUnderPointer, "the new content is under the pointer").toBe(text !== "Saved");
    if (text !== "Saved") {
      await page.waitForTimeout(SETTLE);
      await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
      await leavePointer(page);
    }
    await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
    await leavePointer(page);
  }
});

test("a content that is removed under the pointer and added later closes", async ({ page }) => {
  await show(page);
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y, { steps: 20 });
  const content = await page.locator("#content").elementHandle();
  await content!.evaluate((content) => content.remove());
  await leavePointer(page);
  await page.waitForTimeout(SETTLE);
  await page.locator("#tooltip").evaluate((tooltip, content) => tooltip.append(content!), content);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
});

test("a content that is replaced while the pointer is back on the trigger stays", async ({
  page,
}) => {
  // Wide enough to have a part that the text does not cover.
  await show(page, { markup: TOOLTIP.replace("<button", `<button style="width: 400px"`) });
  const button = await boxOf(page, "#button");
  const middle = button.y + button.height / 2;
  await page.mouse.move(button.x + button.width - 5, middle);
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y);
  await page.mouse.move(button.x + 5, middle);
  await replaceContent(page, "Saves the file in the folder of the project");
  await page.waitForTimeout(SETTLE);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await leavePointer(page);
  await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
});

test("a label outside the shadow root of the tooltip gets no click on its text", async ({
  page,
}) => {
  await loadPage(
    page,
    `<label style="display: block; padding: 200px 400px">
      <span id="host"></span><input id="box" type="checkbox">
    </label>`,
    ["tooltip"],
  );
  await page.locator("#host").evaluate(
    (host, markup) => {
      host.attachShadow({ mode: "open" }).innerHTML = `${markup}<style>
      hp-tooltip-content { position: absolute; white-space: nowrap }
      [data-state="closed"] { visibility: hidden }
    </style>`;
    },
    TOOLTIP.replace(/<button.*<\/button>/, `<span id="button">Accept</span>`),
  );
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y, { steps: 20 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  await expect(page.locator("#box")).not.toBeChecked();
});

test("in a label, a click on its text does not reach the control, and one on a link in it does", async ({
  page,
}) => {
  await show(page, {
    markup: `<label>
      ${TOOLTIP.replace(/<button.*<\/button>/, `<span id="button">Accept</span>`).replace(
        "the project</",
        `the project <a id="link" href="#there">More</a> and more</`,
      )}
      <input id="box" type="checkbox">
    </label>`,
  });
  await page.locator("#button").hover();
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y, { steps: 20 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#box")).not.toBeChecked();
  await page.locator("#link").click();
  expect(new URL(page.url()).hash).toBe("#there");

  // Where the text covers the trigger, the click is for the label.
  const button = await boxOf(page, "#button");
  await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2, { steps: 20 });
  await finishMoving(page);
  await page.mouse.down();
  await page.mouse.up();
  await expect(page.locator("#box")).toBeChecked();
});

test("only its own delay hides it when the focus leaves or the page is pressed", async ({
  page,
}) => {
  const { states } = await show(page, {
    markup: `${TOOLTIP.replace("show-delay", `hide-delay="60000" show-delay`)}
      <button id="next">Next</button>`,
  });
  await tabToButton(page);
  await finishMoving(page);
  await pressTab(page);
  await expect(page.locator("#next")).toBeFocused();
  await pressPage(page);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(["open"]);
});

test("a pointer that only crosses the text of one that the keyboard shows does not hide it", async ({
  page,
}) => {
  const { states } = await show(page, { styles: true });
  await tabToButton(page);
  await finishMoving(page);
  const { x, y } = await textBesideButton(page);
  await page.mouse.move(x, y);
  await leavePointer(page);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(["open"]);
});

// Only the focus of the keyboard shows it. A click gives the focus to a button in Safari only if
// the button has a `tabindex`.

const SLOW = TOOLTIP.replace(`"100"`, `"60000"`).replace("<button", `<button tabindex="0"`);

/** Checks what has the focus, and whether the browser takes it for a focus of the keyboard. */
async function expectFocus(page: Page, selector: string, { ring }: { ring: boolean }) {
  await expect(page.locator(selector)).toBeFocused();
  await expect(page.locator(`${selector}:focus-visible`)).toHaveCount(ring ? 1 : 0);
}

test("a click shows it only by hover, after its delay", async ({ page }) => {
  const { states } = await show(page, { markup: SLOW });
  await page.locator("#button").click();
  await expectFocus(page, "#button", { ring: false });
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual([]);
});

test("the focus that a native dialog gives back shows it only with a focus ring", async ({
  page,
}) => {
  const { states } = await show(page, {
    markup: `${SLOW}<dialog id="dialog"><button id="close">Close</button></dialog>`,
  });
  await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>("#dialog")!;
    document.querySelector<HTMLElement>("#button")!.onclick = () => dialog.showModal();
    document.querySelector<HTMLElement>("#close")!.onclick = () => dialog.close();
  });
  await page.locator("#button").click();
  await page.locator("#close").click();
  const button = page.locator("#button");
  await expect(button).toBeFocused();
  // WebKit draws the ring for the focus that a native dialog moves, also after a click. Its bug for
  // `showModal()` is https://bugs.webkit.org/show_bug.cgi?id=247416, and `close()` does the same.
  // The tooltip agrees with what the user sees: open with the ring, closed without it.
  const hasRing = await button.evaluate((button) => button.matches(":focus-visible"));
  if (!isWebKit(page)) expect(hasRing).toBe(false);
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual(hasRing ? ["open"] : []);

  await button.blur();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#close")).toBeFocused();
  await expect(page.locator("#content")).toHaveAttribute("data-state", "closed");
  await page.keyboard.press("Enter");
  await expectFocus(page, "#button", { ring: true });
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
});

/** Each one has the tooltip on its trigger, and closes with a click on `#close`. */
const OPENERS = {
  dialog: (tooltip: string) => `
    <hp-dialog>${tooltip}
      <hp-dialog-content><hp-dialog-close id="close">Close</hp-dialog-close></hp-dialog-content>
    </hp-dialog>`,
  popover: (tooltip: string) => `
    <hp-popover>${tooltip}
      <hp-popover-content>
        <button id="close" tabindex="0" onclick="this.closest('hp-popover').close()">Close</button>
      </hp-popover-content>
    </hp-popover>`,
  "dropdown-menu": (tooltip: string) => `
    <hp-dropdown-menu>${tooltip}
      <hp-dropdown-menu-content>
        <hp-dropdown-menu-item id="close">Rename</hp-dropdown-menu-item>
      </hp-dropdown-menu-content>
    </hp-dropdown-menu>`,
};

for (const [name, markup] of Object.entries(OPENERS)) {
  test(`the focus that hp-${name} gives back shows it only for the keyboard`, async ({ page }) => {
    const trigger = `<hp-${name}-trigger id="button">Open</hp-${name}-trigger>`;
    const { states } = await show(page, {
      markup: markup(SLOW.replace(/<button.*<\/button>/, trigger)),
      packages: ["tooltip", name],
    });
    await page.locator("#button").click();
    await page.locator("#close").click();
    await expect(page.locator("#close")).toBeHidden();
    await expectFocus(page, "#button", { ring: false });
    await page.waitForTimeout(SETTLE);
    expect(await states()).toEqual([]);

    await page.keyboard.press("Enter");
    // Only the popover leaves the focus on its trigger. Firefox draws the ring for the focus that
    // comes back only if a key moved it here.
    if (name === "popover") await pressTab(page);
    await expect(page.locator("#close")).toBeFocused();
    await page.keyboard.press("Escape");
    await expectFocus(page, "#button", { ring: true });
    await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
  });
}

test("the keyboard shows it on a control in a shadow root, and a click does not", async ({
  page,
}) => {
  const { states } = await show(page, {
    markup: `<button id="before" tabindex="0">Before</button>
      ${SLOW.replace(/<button.*<\/button>/, `<x-button id="button"></x-button>`)}`,
  });
  await page.evaluate(() => {
    customElements.define(
      "x-button",
      class extends HTMLElement {
        constructor() {
          super();
          this.attachShadow({ mode: "open" }).innerHTML = `<button tabindex="0">Save</button>`;
        }
      },
    );
    // The trigger does not see the button, so without this it is a tab stop too.
    document.querySelector("hp-tooltip-trigger")!.setAttribute("tabindex", "-1");
  });
  await page.locator("#button button").click();
  await expectFocus(page, "#button button", { ring: false });
  await page.waitForTimeout(SETTLE);
  expect(await states()).toEqual([]);

  await page.locator("#button button").blur();
  await page.locator("#before").focus();
  await pressTab(page);
  await expectFocus(page, "#button button", { ring: true });
  await expect(page.locator("#content")).toHaveAttribute("data-state", "open");
});

test("content that arrives after show() is visible, and Escape closes it", async ({ page }) => {
  await show(page);
  const states = await page.locator("#tooltip").evaluate((tooltip) => {
    const read = () => {
      const content = tooltip.querySelector("hp-tooltip-content")!;
      const button = tooltip.querySelector("button")!;
      const isDescribed = button.getAttribute("aria-describedby") === content.id;
      return [content.getAttribute("data-state"), content.getAttribute("aria-hidden"), isDescribed];
    };
    tooltip.querySelector("hp-tooltip-content")!.remove();
    (tooltip as HTMLElement & { show(): void }).show();
    tooltip.append(document.createElement("hp-tooltip-content"));
    const arrived = read();
    tooltip
      .querySelector("hp-tooltip-content")!
      .replaceWith(document.createElement("hp-tooltip-content"));
    return { arrived, replaced: read() };
  });
  expect(states).toEqual({ arrived: ["open", "false", true], replaced: ["open", "false", true] });

  await page.keyboard.press("Escape");
  await expect(page.locator("hp-tooltip-content")).toHaveAttribute("data-state", "closed");
});
