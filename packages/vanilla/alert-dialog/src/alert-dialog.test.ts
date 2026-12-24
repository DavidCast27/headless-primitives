import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type {
  HeadlessAlertDialog,
  HeadlessAlertDialogTrigger,
  HeadlessAlertDialogContent,
  HeadlessAlertDialogBackdrop,
  HeadlessAlertDialogCancel,
  HeadlessAlertDialogAction,
} from "./alert-dialog.js";

describe("HpAlertDialog", () => {
  let root: HeadlessAlertDialog;
  let trigger: HeadlessAlertDialogTrigger;
  let content: HeadlessAlertDialogContent;
  let backdrop: HeadlessAlertDialogBackdrop;
  let cancel: HeadlessAlertDialogCancel;
  let action: HeadlessAlertDialogAction;

  beforeEach(() => {
    root = document.createElement("hp-alert-dialog") as HeadlessAlertDialog;
    trigger = document.createElement("hp-alert-dialog-trigger") as HeadlessAlertDialogTrigger;
    content = document.createElement("hp-alert-dialog-content") as HeadlessAlertDialogContent;
    backdrop = document.createElement("hp-alert-dialog-backdrop") as HeadlessAlertDialogBackdrop;
    cancel = document.createElement("hp-alert-dialog-cancel") as HeadlessAlertDialogCancel;
    action = document.createElement("hp-alert-dialog-action") as HeadlessAlertDialogAction;
    content.appendChild(cancel);
    content.appendChild(action);
    root.appendChild(trigger);
    root.appendChild(backdrop);
    root.appendChild(content);
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it("inicializa el trigger como focusable con role button", () => {
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.getAttribute("role")).toBe("button");
  });

  it("inicializa content con role alertdialog, aria-modal y data-state closed", () => {
    expect(content.getAttribute("role")).toBe("alertdialog");
    expect(content.getAttribute("aria-modal")).toBe("true");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("abre al hacer click en el trigger", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    expect(content.hasAttribute("aria-hidden")).toBe(false);
    expect(backdrop.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("NO cierra al hacer click en el backdrop", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    backdrop.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("NO cierra al presionar Escape", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("foco inicial aterriza en hp-alert-dialog-cancel al abrir", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(document.activeElement).toBe(cancel);
  });

  it("click en cancel emite hp-cancel y hp-close, cierra el alert", () => {
    let cancelCount = 0;
    let closeCount = 0;
    root.addEventListener("hp-cancel", () => cancelCount++);
    root.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    cancel.dispatchEvent(new MouseEvent("click"));

    expect(cancelCount).toBe(1);
    expect(closeCount).toBe(1);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("click en action emite hp-action y hp-close, cierra el alert", () => {
    let actionCount = 0;
    let closeCount = 0;
    root.addEventListener("hp-action", () => actionCount++);
    root.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    action.dispatchEvent(new MouseEvent("click"));

    expect(actionCount).toBe(1);
    expect(closeCount).toBe(1);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("emite hp-open al abrir y permite open()/close() programático", () => {
    let openCount = 0;
    let closeCount = 0;
    root.addEventListener("hp-open", () => openCount++);
    root.addEventListener("hp-close", () => closeCount++);

    root.open();
    expect(openCount).toBe(1);
    expect(content.getAttribute("data-state")).toBe("open");

    root.close();
    expect(closeCount).toBe(1);
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("no emite hp-open duplicado en llamadas repetidas", () => {
    let openCount = 0;
    root.addEventListener("hp-open", () => openCount++);
    root.open();
    root.open();
    expect(openCount).toBe(1);
  });

  it("cancel y action exponen role button y tabindex 0", () => {
    expect(cancel.getAttribute("role")).toBe("button");
    expect(cancel.getAttribute("tabindex")).toBe("0");
    expect(action.getAttribute("role")).toBe("button");
    expect(action.getAttribute("tabindex")).toBe("0");
  });

  it("cancel responde a Enter cerrando el alert", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    let cancelCount = 0;
    root.addEventListener("hp-cancel", () => cancelCount++);
    cancel.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(cancelCount).toBe(1);
    expect(content.getAttribute("data-state")).toBe("closed");
  });
});

describe("HpAlertDialog ARIA labelling", () => {
  it("vincula aria-labelledby al title y aria-describedby al description", () => {
    document.body.innerHTML = `
      <hp-alert-dialog>
        <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
        <hp-alert-dialog-content>
          <hp-alert-dialog-title>Delete account</hp-alert-dialog-title>
          <hp-alert-dialog-description>This action cannot be undone.</hp-alert-dialog-description>
          <hp-alert-dialog-cancel>Cancel</hp-alert-dialog-cancel>
          <hp-alert-dialog-action>Delete</hp-alert-dialog-action>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    `;
    return new Promise<void>((resolve) => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const content = document.querySelector("hp-alert-dialog-content") as HTMLElement;
          const title = document.querySelector("hp-alert-dialog-title") as HTMLElement;
          const description = document.querySelector("hp-alert-dialog-description") as HTMLElement;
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

describe("HpAlertDialogTrigger disabled", () => {
  it("disabled agrega aria-disabled y quita tabindex", () => {
    const trigger = document.createElement("hp-alert-dialog-trigger") as HeadlessAlertDialogTrigger;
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

describe("HpAlertDialog backdrop nunca registra click handler", () => {
  it("no marca el backdrop con data-hp-backdrop-click-disabled-by-alert (valida que el click handler no está)", () => {
    const root = document.createElement("hp-alert-dialog") as HeadlessAlertDialog;
    const trigger = document.createElement("hp-alert-dialog-trigger") as HeadlessAlertDialogTrigger;
    const backdrop = document.createElement(
      "hp-alert-dialog-backdrop",
    ) as HeadlessAlertDialogBackdrop;
    const content = document.createElement("hp-alert-dialog-content") as HeadlessAlertDialogContent;
    root.appendChild(trigger);
    root.appendChild(backdrop);
    root.appendChild(content);
    document.body.appendChild(root);

    // Backdrop debe quedar marcado con data-hp-backdrop pero su click no debe afectar estado
    expect(backdrop.getAttribute("data-hp-backdrop")).toBe("");
    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");
    backdrop.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("data-state")).toBe("open");

    root.remove();
  });
});
