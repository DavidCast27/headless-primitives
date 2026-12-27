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
