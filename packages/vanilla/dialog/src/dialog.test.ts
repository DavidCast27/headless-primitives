import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type {
  HeadlessDialog,
  HeadlessDialogTrigger,
  HeadlessDialogContent,
  HeadlessDialogBackdrop,
  HeadlessDialogClose,
} from "./dialog.js";

describe("HpDialog", () => {
  let dialog: HeadlessDialog;
  let trigger: HeadlessDialogTrigger;
  let content: HeadlessDialogContent;
  let backdrop: HeadlessDialogBackdrop;

  beforeEach(() => {
    dialog = document.createElement("hp-dialog") as HeadlessDialog;
    trigger = document.createElement("hp-dialog-trigger") as HeadlessDialogTrigger;
    content = document.createElement("hp-dialog-content") as HeadlessDialogContent;
    backdrop = document.createElement("hp-dialog-backdrop") as HeadlessDialogBackdrop;
    dialog.appendChild(trigger);
    dialog.appendChild(content);
    dialog.appendChild(backdrop);
    document.body.appendChild(dialog);
  });

  afterEach(() => {
    dialog.remove();
  });

  it("inicializa el trigger como focusable con role button", () => {
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.getAttribute("role")).toBe("button");
  });

  it("inicializa el content con role dialog, aria-modal y data-state closed", () => {
    expect(content.getAttribute("role")).toBe("dialog");
    expect(content.getAttribute("aria-modal")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("abre el dialog al hacer click en el trigger", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.hasAttribute("aria-hidden")).toBe(false);
    expect(backdrop.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("cierra el dialog al hacer click en el backdrop", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    backdrop.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(backdrop.getAttribute("data-state")).toBe("closed");
  });

  it("cierra el dialog al presionar Escape", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  // A click on text focuses the nearest focusable element around it. Without one inside
  // the dialog, the focus goes to the body and Escape does not reach the content.
  it("makes the content focusable while open, so a click on its text keeps the focus inside", () => {
    expect(content.hasAttribute("tabindex")).toBe(false);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("tabindex")).toBe("-1");

    content.focus();
    expect(document.activeElement).toBe(content);
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.hasAttribute("tabindex")).toBe(false);
  });

  it("emite hp-open y hp-close en cada transición", () => {
    let openCount = 0;
    let closeCount = 0;
    dialog.addEventListener("hp-open", () => openCount++);
    dialog.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(openCount).toBe(1);

    backdrop.dispatchEvent(new MouseEvent("click"));
    expect(closeCount).toBe(1);
  });

  it("open()/close() API pública funciona correctamente", () => {
    dialog.open();
    expect(content.getAttribute("data-state")).toBe("open");
    dialog.close();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("no emite eventos duplicados en llamadas repetidas", () => {
    let openCount = 0;
    dialog.addEventListener("hp-open", () => openCount++);
    dialog.open();
    dialog.open(); // no-op
    expect(openCount).toBe(1);
  });
});

describe("HpDialogClose", () => {
  it("cierra el dialog al hacer click en hp-dialog-close", () => {
    const dialog = document.createElement("hp-dialog") as HeadlessDialog;
    const trigger = document.createElement("hp-dialog-trigger") as HeadlessDialogTrigger;
    const content = document.createElement("hp-dialog-content") as HeadlessDialogContent;
    const close = document.createElement("hp-dialog-close") as HeadlessDialogClose;
    content.appendChild(close);
    dialog.appendChild(trigger);
    dialog.appendChild(content);
    document.body.appendChild(dialog);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");

    close.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("closed");

    dialog.remove();
  });
});

describe("HpDialog close requests", () => {
  // The event that HeadlessElement.emit("close") dispatches.
  const closeEvent = () =>
    new CustomEvent("hp-close", { bubbles: true, composed: true, cancelable: true });

  // A real key press bubbles and can be cancelled.
  const escapeKey = () =>
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

  const state = (id: string) => document.getElementById(id)!.getAttribute("data-state");

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-dialog id="outer">
        <hp-dialog-trigger>Open</hp-dialog-trigger>
        <hp-dialog-backdrop></hp-dialog-backdrop>
        <hp-dialog-content id="outer-content">
          <hp-select id="select"></hp-select>
          <hp-dialog id="inner">
            <hp-dialog-trigger>Open inner</hp-dialog-trigger>
            <hp-dialog-backdrop></hp-dialog-backdrop>
            <hp-dialog-content id="inner-content">
              <hp-dialog-close id="inner-close">Close inner</hp-dialog-close>
            </hp-dialog-content>
          </hp-dialog>
          <hp-dialog-close id="outer-close">Close</hp-dialog-close>
        </hp-dialog-content>
      </hp-dialog>
    `;
    (document.getElementById("outer") as HeadlessDialog).open();
    (document.getElementById("inner") as HeadlessDialog).open();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("stays open when a nested select closes", () => {
    // hp-select is not registered here: this is the event it emits when it closes.
    document.getElementById("select")!.dispatchEvent(closeEvent());
    expect(state("outer-content")).toBe("open");
  });

  it("stays open when a nested dialog closes from its close button", () => {
    document.getElementById("inner-close")!.click();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("stays open when a nested dialog closes with close()", () => {
    (document.getElementById("inner") as HeadlessDialog).close();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("closes from its own close button and leaves a nested dialog as it was", () => {
    document.getElementById("outer-close")!.click();
    expect(state("outer-content")).toBe("closed");
    expect(state("inner-content")).toBe("open");
  });

  it("closes when hp-close is dispatched on the dialog itself", () => {
    document.getElementById("outer")!.dispatchEvent(closeEvent());
    expect(state("outer-content")).toBe("closed");
  });

  it("closes from a close button in the shadow root of a wrapper", () => {
    const wrapper = document.createElement("div");
    const close = document.createElement("hp-dialog-close");
    wrapper.attachShadow({ mode: "open" }).appendChild(close);
    document.getElementById("outer-content")!.appendChild(wrapper);

    close.click();
    expect(state("outer-content")).toBe("closed");
  });

  it("stays open when a close button in a shadow root closes the nested dialog around it", () => {
    const wrapper = document.createElement("div");
    const close = document.createElement("hp-dialog-close");
    wrapper.attachShadow({ mode: "open" }).appendChild(close);
    document.getElementById("inner-content")!.appendChild(wrapper);

    close.click();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("stays open when a nested select uses Escape to close", () => {
    // An open hp-select cancels the Escape that closes it.
    const select = document.getElementById("select")!;
    select.addEventListener("keydown", (event) => event.preventDefault());
    select.dispatchEvent(escapeKey());
    expect(state("outer-content")).toBe("open");
  });

  it("stays open when Escape closes a nested dialog", () => {
    document.getElementById("inner-close")!.dispatchEvent(escapeKey());
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("closes on an Escape that no nested component used", () => {
    document.getElementById("select")!.dispatchEvent(escapeKey());
    expect(state("outer-content")).toBe("closed");
  });
});

describe("HpDialog scroll lock and the overflow of body", () => {
  const dialog = (id: string) => document.getElementById(id) as HeadlessDialog;
  // The style attribute is what the page keeps after the dialog closes.
  const bodyStyle = () => document.body.getAttribute("style");

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-dialog id="outer">
        <hp-dialog-content>
          <hp-dialog id="inner"><hp-dialog-content></hp-dialog-content></hp-dialog>
        </hp-dialog-content>
      </hp-dialog>
      <hp-dialog id="sibling"><hp-dialog-content></hp-dialog-content></hp-dialog>
    `;
    document.body.style.overflow = "clip";
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.removeAttribute("style");
  });

  it("gives body its overflow back when the dialog closes", () => {
    dialog("outer").open();
    expect(bodyStyle()).toBe("overflow: hidden;");
    dialog("outer").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  // Checked on the attribute, several times: happy-dom can keep returning an empty
  // `style.overflow` once the attribute was emptied, whatever the attribute says.
  it("leaves no inline overflow each time the dialog closes when body had none", () => {
    document.body.removeAttribute("style");
    for (let cycle = 0; cycle < 3; cycle++) {
      dialog("outer").open();
      expect(bodyStyle()).toBe("overflow: hidden;");
      dialog("outer").close();
      expect(bodyStyle()).toBeNull();
    }
  });

  it("gives it back when nested dialogs close from the inside out", () => {
    dialog("outer").open();
    dialog("inner").open();
    dialog("inner").close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    dialog("outer").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("gives it back when nested dialogs close from the outside in", () => {
    dialog("outer").open();
    dialog("inner").open();
    dialog("outer").close();
    dialog("inner").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["first", ["outer", "sibling"]],
    ["last", ["sibling", "outer"]],
  ])("gives it back when the dialog opened %s closes first", (_, [first, second]) => {
    dialog("outer").open();
    dialog("sibling").open();
    dialog(first).close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    dialog(second).close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("gives body its overflow back when the open dialog is removed", () => {
    dialog("outer").open();
    dialog("outer").remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["clip", "overflow: clip;"],
    ["", null],
  ])(
    "releases the lock when a dialog removed while open comes back after another one was used (overflow: '%s')",
    (overflow, style) => {
      document.body.style.overflow = overflow;
      const removed = dialog("outer");
      removed.open();
      removed.remove();
      dialog("sibling").open();
      dialog("sibling").close();
      document.body.appendChild(removed);
      expect(bodyStyle()).toBe("overflow: hidden;");
      removed.close();
      expect(bodyStyle()).toBe(style);
    },
  );

  it("releases the lock when a dialog left open inside a closed one is moved and then closed", () => {
    const moved = dialog("inner");
    dialog("outer").open();
    moved.open();
    dialog("outer").close();
    // In two steps: happy-dom runs no callbacks when a connected element is appended.
    moved.remove();
    document.body.appendChild(moved);
    expect(bodyStyle()).toBe("overflow: hidden;");
    moved.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps an overflow that the page sets while the dialog is open", () => {
    dialog("outer").open();
    document.body.style.overflow = "scroll";
    dialog("outer").close();
    expect(bodyStyle()).toBe("overflow: scroll;");
  });
});

describe("HpDialog scroll lock", () => {
  const dialog = (id: string) => document.getElementById(id) as HeadlessDialog;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-dialog id="outer">
        <hp-dialog-content>
          <hp-dialog id="inner"><hp-dialog-content></hp-dialog-content></hp-dialog>
        </hp-dialog-content>
      </hp-dialog>
    `;
    dialog("outer").open();
    dialog("inner").open();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("keeps the page locked until the last open dialog closes", () => {
    dialog("inner").close();
    expect(document.body.style.overflow).toBe("hidden");
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("unlocks the page when a dialog closes with a nested one still open", () => {
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("unlocks the page when the last dialog closes after another was removed while open", () => {
    dialog("inner").remove();
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the page locked while an alert dialog is open", () => {
    // hp-alert-dialog is not registered here: this is its content while it is open.
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-alert-dialog-content data-state="open"></hp-alert-dialog-content>`,
    );
    dialog("inner").close();
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("hidden");
  });
});

describe("HpDialog removed or moved while open", () => {
  const dialog = () => document.getElementById("dialog") as HeadlessDialog;
  const content = () => document.getElementById("content")!;
  const outside = () => document.getElementById("outside")!;

  // A real Tab press reaches the document, where an active focus trap cancels it.
  const isTabTrapped = () => {
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    outside().dispatchEvent(tab);
    return tab.defaultPrevented;
  };

  // The attribute and not `style.overflow`: once the lock was released, happy-dom
  // keeps returning an empty value from the property.
  const isPageLocked = () => document.body.getAttribute("style") === "overflow: hidden;";

  // happy-dom runs no callbacks when a connected element is appended somewhere else,
  // so the move is done in two steps. A browser runs them in both cases.
  const move = (element: HTMLElement) => {
    element.remove();
    document.getElementById("target")!.appendChild(element);
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="outside">Outside</button>
      <div id="target"></div>
      <hp-dialog id="dialog">
        <hp-dialog-trigger>Open</hp-dialog-trigger>
        <hp-dialog-backdrop id="backdrop"></hp-dialog-backdrop>
        <hp-dialog-content id="content"><button>OK</button></hp-dialog-content>
      </hp-dialog>
    `;
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("releases the focus trap when it is removed", () => {
    const removedContent = content();
    dialog().open();
    dialog().remove();
    expect(removedContent.hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
  });

  it("gives the focus back to the element that had it when it is removed", () => {
    outside().focus();
    dialog().open();
    dialog().remove();
    expect(document.activeElement).toBe(outside());
  });

  it("unlocks the page when it is removed", () => {
    dialog().open();
    dialog().remove();
    expect(isPageLocked()).toBe(false);
  });

  it("keeps the page locked when it is removed while another dialog is open", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-dialog id="other"><hp-dialog-content></hp-dialog-content></hp-dialog>`,
    );
    (document.getElementById("other") as HeadlessDialog).open();
    dialog().open();
    dialog().remove();
    expect(isPageLocked()).toBe(true);
  });

  // hp-alert-dialog and hp-drawer are not registered here: these are their contents
  // while they are open.
  it.each(["hp-alert-dialog-content", "hp-drawer-content"])(
    "keeps the page locked when it is removed while a %s is open",
    (tag) => {
      document.body.insertAdjacentHTML("beforeend", `<${tag} data-state="open"></${tag}>`);
      dialog().open();
      dialog().remove();
      expect(isPageLocked()).toBe(true);
    },
  );

  it("changes nothing on the page when it is removed while closed", () => {
    dialog().open();
    dialog().close();
    // Something else locks the page and has the focus.
    document.body.style.overflow = "hidden";
    outside().focus();
    dialog().remove();
    expect(isPageLocked()).toBe(true);
    expect(document.activeElement).toBe(outside());
  });

  it("stays open, trapped and locked when it is moved", () => {
    dialog().open();
    move(dialog());
    expect(content().getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("aria-hidden")).toBe(false);
    expect(document.getElementById("backdrop")!.getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(true);
    expect(isTabTrapped()).toBe(true);
    expect(isPageLocked()).toBe(true);
  });

  it("closes after it was moved, and leaves no focus trap and no lock", () => {
    dialog().open();
    move(dialog());
    content().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content().getAttribute("data-state")).toBe("closed");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(isPageLocked()).toBe(false);
  });
});

describe("HpDialog ARIA labelling", () => {
  it("dialog content has aria-labelledby pointing to title id and aria-describedby to description id", () => {
    document.body.innerHTML = `
      <hp-dialog>
        <hp-dialog-trigger>Open</hp-dialog-trigger>
        <hp-dialog-content>
          <hp-dialog-title>Hello</hp-dialog-title>
          <hp-dialog-description>World</hp-dialog-description>
        </hp-dialog-content>
      </hp-dialog>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const content = document.querySelector("hp-dialog-content") as HTMLElement;
          const title = document.querySelector("hp-dialog-title") as HTMLElement;
          const description = document.querySelector("hp-dialog-description") as HTMLElement;
          expect(title.id).toBeTruthy();
          expect(description.id).toBeTruthy();
          expect(content.getAttribute("aria-labelledby")).toBe(title.id);
          expect(content.getAttribute("aria-describedby")).toBe(description.id);
          document.body.innerHTML = "";
          resolve();
        }),
      );
    });
  });
});

describe("HpDialogTrigger disabled", () => {
  it("disabled agrega aria-disabled y quita tabindex", () => {
    const trigger = document.createElement("hp-dialog-trigger") as HeadlessDialogTrigger;
    document.body.appendChild(trigger);

    trigger.setAttribute("disabled", "");
    expect(trigger.getAttribute("aria-disabled")).toBe("true");
    expect(trigger.hasAttribute("tabindex")).toBe(false);

    trigger.removeAttribute("disabled");
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.hasAttribute("aria-disabled")).toBe(false);

    trigger.remove();
  });
});
