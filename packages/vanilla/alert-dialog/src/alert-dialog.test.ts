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

  // A click on text focuses the nearest focusable element around it. Without one inside
  // the alert dialog, the focus goes to the body.
  it("makes the content focusable while open, so a click on its text keeps the focus inside", () => {
    expect(content.hasAttribute("tabindex")).toBe(false);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(content.getAttribute("tabindex")).toBe("-1");

    content.focus();
    expect(document.activeElement).toBe(content);
    root.close();
    expect(content.hasAttribute("tabindex")).toBe(false);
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

describe("HpAlertDialog close requests", () => {
  // The event that HeadlessElement.emit(name) dispatches.
  const hpEvent = (name: string) =>
    new CustomEvent(`hp-${name}`, { bubbles: true, composed: true, cancelable: true });

  const state = (id: string) => document.getElementById(id)!.getAttribute("data-state");

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-alert-dialog id="outer">
        <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
        <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
        <hp-alert-dialog-content id="outer-content">
          <hp-select id="select"></hp-select>
          <hp-alert-dialog id="inner">
            <hp-alert-dialog-trigger>Open inner</hp-alert-dialog-trigger>
            <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
            <hp-alert-dialog-content id="inner-content">
              <hp-alert-dialog-cancel id="inner-cancel">Cancel inner</hp-alert-dialog-cancel>
              <hp-alert-dialog-action id="inner-action">Confirm inner</hp-alert-dialog-action>
            </hp-alert-dialog-content>
          </hp-alert-dialog>
          <hp-alert-dialog-cancel id="outer-cancel">Cancel</hp-alert-dialog-cancel>
          <hp-alert-dialog-action id="outer-action">Confirm</hp-alert-dialog-action>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    `;
    (document.getElementById("outer") as HeadlessAlertDialog).open();
    (document.getElementById("inner") as HeadlessAlertDialog).open();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("stays open when a nested select closes", () => {
    // hp-select is not registered here: this is the event it emits when it closes.
    document.getElementById("select")!.dispatchEvent(hpEvent("close"));
    expect(state("outer-content")).toBe("open");
  });

  it.each(["inner-cancel", "inner-action"])(
    "stays open when a nested alert dialog closes from %s",
    (id) => {
      document.getElementById(id)!.click();
      expect(state("inner-content")).toBe("closed");
      expect(state("outer-content")).toBe("open");
    },
  );

  it("stays open when a nested alert dialog closes with close()", () => {
    (document.getElementById("inner") as HeadlessAlertDialog).close();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it.each(["outer-cancel", "outer-action"])(
    "closes from its own %s, and the nested alert dialog with it",
    (id) => {
      document.getElementById(id)!.click();
      expect(state("outer-content")).toBe("closed");
      expect(state("inner-content")).toBe("closed");
    },
  );

  it.each(["close", "cancel", "action"])(
    "closes when hp-%s is dispatched on the alert dialog itself",
    (name) => {
      document.getElementById("outer")!.dispatchEvent(hpEvent(name));
      expect(state("outer-content")).toBe("closed");
    },
  );

  it("closes from a cancel button in the shadow root of a wrapper", () => {
    const wrapper = document.createElement("div");
    const cancel = document.createElement("hp-alert-dialog-cancel");
    wrapper.attachShadow({ mode: "open" }).appendChild(cancel);
    document.getElementById("outer-content")!.appendChild(wrapper);

    cancel.click();
    expect(state("outer-content")).toBe("closed");
  });

  it("stays open when a cancel button in a shadow root closes the nested alert dialog around it", () => {
    const wrapper = document.createElement("div");
    const cancel = document.createElement("hp-alert-dialog-cancel");
    wrapper.attachShadow({ mode: "open" }).appendChild(cancel);
    document.getElementById("inner-content")!.appendChild(wrapper);

    cancel.click();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("closes the alert dialog open inside it first when it closes with close()", () => {
    const closed: string[] = [];
    const outer = document.getElementById("outer") as HeadlessAlertDialog;
    outer.addEventListener("hp-close", (event) => closed.push((event.target as Element).id));

    outer.close();
    expect(closed).toEqual(["inner", "outer"]);
    expect(state("inner-content")).toBe("closed");
    expect(document.querySelector("[data-hp-focus-trap]")).toBeNull();
  });

  it("closes a dialog and hides a drawer open inside it when it closes", () => {
    // hp-dialog and hp-drawer are not registered here: this is one of them, open in the
    // content of the outer alert dialog, with the method that closes it.
    const calls: string[] = [];
    for (const [tag, method] of [
      ["hp-dialog", "close"],
      ["hp-drawer", "hide"],
    ]) {
      const overlay = document.createElement(tag);
      overlay.innerHTML = `<${tag}-content data-state="open"></${tag}-content>`;
      Object.assign(overlay, { [method]: () => calls.push(`${tag}.${method}`) });
      document.getElementById("outer-content")!.appendChild(overlay);
    }

    (document.getElementById("outer") as HeadlessAlertDialog).close();
    expect(calls).toEqual(["hp-drawer.hide", "hp-dialog.close"]);
  });
});

describe("HpAlertDialog scroll lock and the overflow of body", () => {
  const alertDialog = (id: string) => document.getElementById(id) as HeadlessAlertDialog;
  // The style attribute is what the page keeps after the alert dialog closes.
  const bodyStyle = () => document.body.getAttribute("style");

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-alert-dialog id="outer">
        <hp-alert-dialog-content>
          <hp-alert-dialog id="inner"><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
      <hp-alert-dialog id="sibling"><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>
    `;
    document.body.style.overflow = "clip";
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.removeAttribute("style");
  });

  it("gives body its overflow back when the alert dialog closes", () => {
    alertDialog("outer").open();
    expect(bodyStyle()).toBe("overflow: hidden;");
    alertDialog("outer").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  // Checked on the attribute, several times: happy-dom can keep returning an empty
  // `style.overflow` once the attribute was emptied, whatever the attribute says.
  it("leaves no inline overflow each time the alert dialog closes when body had none", () => {
    document.body.removeAttribute("style");
    for (let cycle = 0; cycle < 3; cycle++) {
      alertDialog("outer").open();
      expect(bodyStyle()).toBe("overflow: hidden;");
      alertDialog("outer").close();
      expect(bodyStyle()).toBeNull();
    }
  });

  it("gives it back when nested alert dialogs close from the inside out", () => {
    alertDialog("outer").open();
    alertDialog("inner").open();
    alertDialog("inner").close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    alertDialog("outer").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("gives it back when nested alert dialogs close from the outside in", () => {
    alertDialog("outer").open();
    alertDialog("inner").open();
    alertDialog("outer").close();
    alertDialog("inner").close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["first", ["outer", "sibling"]],
    ["last", ["sibling", "outer"]],
  ])("gives it back when the alert dialog opened %s closes first", (_, [first, second]) => {
    alertDialog("outer").open();
    alertDialog("sibling").open();
    alertDialog(first).close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    alertDialog(second).close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("gives body its overflow back when the open alert dialog is removed", () => {
    alertDialog("outer").open();
    alertDialog("outer").remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["clip", "overflow: clip;"],
    ["", null],
  ])(
    "releases the lock when an alert dialog removed while open comes back after another one was used (overflow: '%s')",
    (overflow, style) => {
      document.body.style.overflow = overflow;
      const removed = alertDialog("outer");
      removed.open();
      removed.remove();
      alertDialog("sibling").open();
      alertDialog("sibling").close();
      document.body.appendChild(removed);
      expect(bodyStyle()).toBe("overflow: hidden;");
      removed.close();
      expect(bodyStyle()).toBe(style);
    },
  );

  it("releases the lock when an alert dialog open inside a closed one is moved out and then closed", () => {
    const moved = alertDialog("inner");
    moved.open();
    // In two steps: happy-dom runs no callbacks when a connected element is appended.
    moved.remove();
    document.body.appendChild(moved);
    expect(bodyStyle()).toBe("overflow: hidden;");
    moved.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps an overflow that the page sets while the alert dialog is open", () => {
    alertDialog("outer").open();
    document.body.style.overflow = "scroll";
    alertDialog("outer").close();
    expect(bodyStyle()).toBe("overflow: scroll;");
  });
});

describe("HpAlertDialog scroll lock", () => {
  const alertDialog = (id: string) => document.getElementById(id) as HeadlessAlertDialog;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-alert-dialog id="outer">
        <hp-alert-dialog-content>
          <hp-alert-dialog id="inner">
            <hp-alert-dialog-content></hp-alert-dialog-content>
          </hp-alert-dialog>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    `;
    alertDialog("outer").open();
    alertDialog("inner").open();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("keeps the page locked until the last open alert dialog closes", () => {
    alertDialog("inner").close();
    expect(document.body.style.overflow).toBe("hidden");
    alertDialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("unlocks the page when an alert dialog closes and the nested one closes with it", () => {
    alertDialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("unlocks the page when the last alert dialog closes after another was removed while open", () => {
    alertDialog("inner").remove();
    alertDialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the page locked while a drawer is open", () => {
    // hp-drawer is not registered here: this is its content while it is open.
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-drawer-content data-state="open"></hp-drawer-content>`,
    );
    alertDialog("inner").close();
    alertDialog("outer").close();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("keeps the page locked while a dialog is open", () => {
    // hp-dialog is not registered here: this is its content while it is open.
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-dialog-content data-state="open"></hp-dialog-content>`,
    );
    alertDialog("inner").close();
    alertDialog("outer").close();
    expect(document.body.style.overflow).toBe("hidden");
  });
});

// A query from the document does not find an alert dialog in a shadow root, and a closed root
// cannot be searched at all: the page stays locked because the open one holds the lock.
describe.each(["open", "closed"] as const)(
  "HpAlertDialog scroll lock in %s shadow roots",
  (mode) => {
    const bodyStyle = () => document.body.getAttribute("style");
    const single = `<hp-alert-dialog><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>`;
    // The first alert dialog of the markup, in a new shadow root. A closed root gives no way to it
    // from the document.
    const inShadowRoot = (html = single, parent: Element = document.body) => {
      const host = parent.appendChild(document.createElement("div"));
      const root = host.attachShadow({ mode });
      root.innerHTML = html;
      return root.firstElementChild as HeadlessAlertDialog;
    };
    const inLightDom = () => {
      document.body.insertAdjacentHTML("beforeend", single);
      return document.body.lastElementChild as HeadlessAlertDialog;
    };

    beforeEach(() => {
      document.body.style.overflow = "clip";
    });

    afterEach(() => {
      document.body.innerHTML = "";
      document.body.removeAttribute("style");
    });

    const nested = `
    <hp-alert-dialog>
      <hp-alert-dialog-content>
        <hp-alert-dialog><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>
      </hp-alert-dialog-content>
    </hp-alert-dialog>
  `;

    it("keeps the page locked when a nested alert dialog closes, until the outer one closes", () => {
      const outer = inShadowRoot(nested);
      const inner = outer.querySelector<HeadlessAlertDialog>("hp-alert-dialog")!;
      outer.open();
      inner.open();
      expect(bodyStyle()).toBe("overflow: hidden;");
      inner.close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      outer.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("unlocks the page when the outer alert dialog closes while the nested one is open", () => {
      const outer = inShadowRoot(nested);
      outer.open();
      outer.querySelector<HeadlessAlertDialog>("hp-alert-dialog")!.open();
      outer.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it.each([
      ["first", [0, 1]],
      ["last", [1, 0]],
    ])(
      "keeps the page locked when the alert dialog opened %s closes, with two shadow roots",
      (_, order) => {
        const alertDialogs = [inShadowRoot(), inShadowRoot()];
        for (const each of alertDialogs) each.open();
        alertDialogs[order[0]].close();
        expect(bodyStyle()).toBe("overflow: hidden;");
        alertDialogs[order[1]].close();
        expect(bodyStyle()).toBe("overflow: clip;");
      },
    );

    it.each([
      ["the light DOM", [0, 1]],
      ["the shadow root", [1, 0]],
    ])("keeps the page locked when the alert dialog in %s closes first", (_, order) => {
      const alertDialogs = [inLightDom(), inShadowRoot()];
      for (const each of alertDialogs) each.open();
      alertDialogs[order[0]].close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      alertDialogs[order[1]].close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("keeps the page locked until the last of three closes", () => {
      const alertDialogs = [inShadowRoot(), inLightDom(), inShadowRoot()];
      for (const each of alertDialogs) each.open();
      alertDialogs[2].close();
      alertDialogs[1].close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      alertDialogs[0].close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("keeps the page locked when another one closes twice, or closes before it opens", () => {
      const [stays, other] = [inShadowRoot(), inShadowRoot()];
      stays.open();
      other.close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      other.open();
      other.close();
      other.close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      stays.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });
    // The wrapper pattern: each alert dialog is in the shadow root of a wrapper element, and the
    // inner wrapper is slotted into the content of the outer alert dialog. The slotted one cannot
    // find out that the content around it closed, so the one that closes lets it go.
    const slotted = () => {
      const outer = inShadowRoot(
        `<hp-alert-dialog><hp-alert-dialog-content><slot></slot></hp-alert-dialog-content></hp-alert-dialog>`,
      );
      return [outer, inShadowRoot(single, (outer.getRootNode() as ShadowRoot).host)];
    };

    it("unlocks the page when the outer alert dialog closes with a slotted one still open", () => {
      const [outer, inner] = slotted();
      outer.open();
      inner.open();
      outer.close();
      expect(bodyStyle()).toBe("overflow: clip;");
      inner.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("locks and unlocks the page when the outer alert dialog opens and closes again with the slotted one still open", () => {
      const [outer, inner] = slotted();
      outer.open();
      inner.open();
      outer.close();
      outer.open();
      expect(bodyStyle()).toBe("overflow: hidden;");
      outer.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("keeps the page locked when the slotted alert dialog closes, also after the outer one opened again", () => {
      const [outer, inner] = slotted();
      outer.open();
      inner.open();
      inner.close();
      expect(bodyStyle()).toBe("overflow: hidden;");

      inner.open();
      outer.close();
      outer.open();
      inner.close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      outer.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    // A wrapper that renders its alert dialog only while it is open takes it out of its shadow root
    // with the slotted one still open. happy-dom has no checkVisibility(), so the test answers
    // for the browser: what was in the slot is no longer rendered.
    it("unlocks the page when the outer alert dialog is removed and the slotted one is no longer rendered", () => {
      const [outer, inner] = slotted();
      outer.open();
      inner.open();
      inner.checkVisibility = () => false;
      outer.remove();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("unlocks the page when the host of the open alert dialog is removed", () => {
      const removed = inShadowRoot();
      removed.open();
      (removed.getRootNode() as ShadowRoot).host.remove();
      expect(bodyStyle()).toBe("overflow: clip;");
    });

    it("keeps the page locked when the host of another open alert dialog is removed", () => {
      const [stays, removed] = [inShadowRoot(), inShadowRoot()];
      stays.open();
      removed.open();
      (removed.getRootNode() as ShadowRoot).host.remove();
      expect(bodyStyle()).toBe("overflow: hidden;");
      stays.close();
      expect(bodyStyle()).toBe("overflow: clip;");
    });
  },
);

describe("HpAlertDialog removed or moved while open", () => {
  const alertDialog = () => document.getElementById("alertDialog") as HeadlessAlertDialog;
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
      <hp-alert-dialog id="alertDialog">
        <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
        <hp-alert-dialog-backdrop id="backdrop"></hp-alert-dialog-backdrop>
        <hp-alert-dialog-content id="content">
          <hp-alert-dialog-cancel id="cancel">Cancel</hp-alert-dialog-cancel>
          <hp-alert-dialog-action>Delete</hp-alert-dialog-action>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    `;
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it("releases the focus trap when it is removed", () => {
    const removedContent = content();
    alertDialog().open();
    alertDialog().remove();
    expect(removedContent.hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
  });

  it("gives the focus back to the element that had it when it is removed", () => {
    outside().focus();
    alertDialog().open();
    alertDialog().remove();
    expect(document.activeElement).toBe(outside());
  });

  it("unlocks the page when it is removed", () => {
    alertDialog().open();
    alertDialog().remove();
    expect(isPageLocked()).toBe(false);
  });

  it("keeps the page locked when it is removed while another alert dialog is open", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-alert-dialog id="other"><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>`,
    );
    (document.getElementById("other") as HeadlessAlertDialog).open();
    alertDialog().open();
    alertDialog().remove();
    expect(isPageLocked()).toBe(true);
  });

  // hp-dialog and hp-drawer are not registered here: these are their contents
  // while they are open.
  it.each(["hp-dialog-content", "hp-drawer-content"])(
    "keeps the page locked when it is removed while a %s is open",
    (tag) => {
      document.body.insertAdjacentHTML("beforeend", `<${tag} data-state="open"></${tag}>`);
      alertDialog().open();
      alertDialog().remove();
      expect(isPageLocked()).toBe(true);
    },
  );

  it("changes nothing on the page when it is removed while closed", () => {
    alertDialog().open();
    alertDialog().close();
    // Something else locks the page and has the focus.
    document.body.style.overflow = "hidden";
    outside().focus();
    alertDialog().remove();
    expect(isPageLocked()).toBe(true);
    expect(document.activeElement).toBe(outside());
  });

  it("stays open, trapped and locked when it is moved", () => {
    alertDialog().open();
    move(alertDialog());
    expect(content().getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("aria-hidden")).toBe(false);
    expect(document.getElementById("backdrop")!.getAttribute("data-state")).toBe("open");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(true);
    expect(isTabTrapped()).toBe(true);
    expect(isPageLocked()).toBe(true);
  });

  it("closes after it was moved, and leaves no focus trap and no lock", () => {
    alertDialog().open();
    move(alertDialog());
    document.getElementById("cancel")!.click();
    expect(content().getAttribute("data-state")).toBe("closed");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(isPageLocked()).toBe(false);
  });
});

describe("HpAlertDialog moved or cloned", () => {
  const MARKUP = `
    <hp-alert-dialog>
      <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
      <hp-alert-dialog-backdrop></hp-alert-dialog-backdrop>
      <hp-alert-dialog-content>
        <hp-alert-dialog-title>Title</hp-alert-dialog-title>
        <hp-alert-dialog-description id="mine">Description</hp-alert-dialog-description>
        <hp-alert-dialog-cancel>Cancel</hp-alert-dialog-cancel>
        <hp-alert-dialog-action>Delete</hp-alert-dialog-action>
      </hp-alert-dialog-content>
    </hp-alert-dialog>
  `;

  const alertDialog = () => document.querySelector("hp-alert-dialog") as HeadlessAlertDialog;
  const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`hp-alert-dialog-${name}`)!;
  const isOpen = (root: Element) => part(root, "content").getAttribute("data-state") === "open";
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  // How many times `root` emitted each event.
  const record = (root: Element) => {
    const counts = { open: 0, close: 0 };
    root.addEventListener("hp-open", (event) => event.target === root && counts.open++);
    root.addEventListener("hp-close", (event) => event.target === root && counts.close++);
    return counts;
  };

  // A real Tab press reaches the document, where an active focus trap cancels it.
  const isTabTrapped = () => {
    const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
    document.getElementById("outside")!.dispatchEvent(tab);
    return tab.defaultPrevented;
  };

  // happy-dom runs no callbacks when a connected element is appended somewhere else,
  // so the move is done in two steps. A browser runs them in both cases.
  const move = (element: HTMLElement, target = document.getElementById("target")!) => {
    element.remove();
    target.appendChild(element);
  };

  const clone = async (original: HTMLElement) => {
    const copy = original.cloneNode(true) as HeadlessAlertDialog;
    original.after(copy);
    await frame();
    return copy;
  };

  // happy-dom connects the alert dialog before its children exist, so the trigger and
  // the backdrop are bound in the next frame. A browser has them bound by then too.
  beforeEach(async () => {
    document.body.innerHTML = `
      <button id="outside">Outside</button>
      <div id="target"></div>
      ${MARKUP}
    `;
    await frame();
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.style.overflow = "";
  });

  it.each([
    ["moved in the document", () => move(alertDialog())],
    ["moved twice", () => (move(alertDialog()), move(alertDialog(), document.body))],
    [
      "removed and inserted again later",
      async () => {
        const removed = alertDialog();
        removed.remove();
        await frame();
        document.getElementById("target")!.appendChild(removed);
        await frame();
      },
    ],
  ])(
    "opens from its trigger and closes from its cancel button after it was %s",
    async (_, change) => {
      const counts = record(alertDialog());
      await change();

      part(alertDialog(), "trigger").click();
      expect(isOpen(alertDialog())).toBe(true);
      expect(part(alertDialog(), "backdrop").getAttribute("data-state")).toBe("open");
      expect(document.activeElement).toBe(part(alertDialog(), "cancel"));
      expect(isTabTrapped()).toBe(true);

      part(alertDialog(), "cancel").click();
      expect(isOpen(alertDialog())).toBe(false);
      expect(part(alertDialog(), "backdrop").getAttribute("data-state")).toBe("closed");
      expect(isTabTrapped()).toBe(false);
      expect(counts).toEqual({ open: 1, close: 1 });
    },
  );

  it("opens from the keyboard and stays open on Escape after it was moved", () => {
    const counts = record(alertDialog());
    move(alertDialog());

    part(alertDialog(), "trigger").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    expect(isOpen(alertDialog())).toBe(true);

    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    part(alertDialog(), "content").dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(isOpen(alertDialog())).toBe(true);
    expect(counts).toEqual({ open: 1, close: 0 });
  });

  it("closes from its action button and opens again from its trigger after it was moved while open", () => {
    const counts = record(alertDialog());
    part(alertDialog(), "trigger").click();
    move(alertDialog());

    part(alertDialog(), "action").click();
    expect(isOpen(alertDialog())).toBe(false);
    expect(part(alertDialog(), "backdrop").getAttribute("data-state")).toBe("closed");
    expect(isTabTrapped()).toBe(false);

    part(alertDialog(), "trigger").click();
    expect(isOpen(alertDialog())).toBe(true);
    expect(counts).toEqual({ open: 2, close: 1 });
  });

  it("opens the copy and not the original from the trigger of a copy", async () => {
    const original = alertDialog();
    const copy = await clone(original);
    const counts = { original: record(original), copy: record(copy) };

    part(copy, "trigger").click();
    expect(isOpen(copy)).toBe(true);
    expect(isOpen(original)).toBe(false);
    expect(part(copy, "backdrop").getAttribute("data-state")).toBe("open");
    expect(part(original, "backdrop").getAttribute("data-state")).toBe("closed");
    expect(document.activeElement).toBe(part(copy, "cancel"));

    part(copy, "cancel").click();
    expect(isOpen(copy)).toBe(false);

    part(original, "trigger").click();
    expect(isOpen(original)).toBe(true);
    expect(isOpen(copy)).toBe(false);

    part(original, "action").click();
    expect(counts).toEqual({ original: { open: 1, close: 1 }, copy: { open: 1, close: 1 } });
    expect(isTabTrapped()).toBe(false);
  });

  it("gives a copy its own generated ids and keeps the ids of the consumer", async () => {
    const original = alertDialog();
    const copy = await clone(original);
    const ids = (root: Element) => [...root.querySelectorAll("[id]")].map((element) => element.id);

    expect(ids(copy).length).toBe(ids(original).length);
    expect(ids(copy).filter((id) => ids(original).includes(id))).toEqual(["mine"]);

    const content = part(copy, "content");
    expect(content.getAttribute("aria-labelledby")).toBe(part(copy, "title").id);
    expect(document.getElementById(content.getAttribute("aria-labelledby")!)).toBe(
      part(copy, "title"),
    );

    copy.open();
    expect(part(copy, "trigger").getAttribute("aria-controls")).toBe(content.id);
    expect(document.getElementById(content.id)).toBe(content);
  });

  it("keeps its ids when it is moved", () => {
    const ids = () => [...alertDialog().querySelectorAll("[id]")].map((element) => element.id);
    const before = ids();
    move(alertDialog());
    expect(ids()).toEqual(before);
  });

  it("starts a copy of an open alert dialog closed", async () => {
    const original = alertDialog();
    original.open();
    const copy = await clone(original);

    expect(isOpen(copy)).toBe(false);
    expect(part(copy, "content").getAttribute("aria-hidden")).toBe("true");
    expect(part(copy, "backdrop").getAttribute("data-state")).toBe("closed");
    expect(part(copy, "trigger").getAttribute("aria-expanded")).toBe("false");
    expect(part(copy, "trigger").hasAttribute("aria-controls")).toBe(false);
    expect(isOpen(original)).toBe(true);
    expect(part(original, "backdrop").getAttribute("data-state")).toBe("open");

    part(copy, "trigger").click();
    expect(isOpen(copy)).toBe(true);
    expect(part(copy, "trigger").getAttribute("aria-controls")).toBe(part(copy, "content").id);

    part(copy, "cancel").click();
    expect(isOpen(copy)).toBe(false);
    expect(isOpen(original)).toBe(true);

    original.close();
    expect(isTabTrapped()).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the aria-controls that the author gave a trigger that is not expanded", () => {
    // Built and then connected, so the trigger has its attributes when it is bound,
    // as in a browser. Mounted with innerHTML, happy-dom did not show the bug.
    const root = document.createElement("hp-alert-dialog");
    const trigger = document.createElement("hp-alert-dialog-trigger");
    const content = document.createElement("hp-alert-dialog-content");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "mine");
    content.id = "mine";
    root.append(trigger, content);
    document.body.append(root);

    expect(trigger.getAttribute("aria-controls")).toBe("mine");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    move(root);
    expect(trigger.getAttribute("aria-controls")).toBe("mine");
  });

  it("opens from a trigger that was moved inside it", () => {
    const counts = record(alertDialog());
    move(part(alertDialog(), "trigger"), alertDialog());

    part(alertDialog(), "trigger").click();
    expect(isOpen(alertDialog())).toBe(true);
    expect(counts.open).toBe(1);
  });

  it("is not opened by a trigger that left it", () => {
    const trigger = part(alertDialog(), "trigger");
    move(trigger);

    trigger.click();
    expect(isOpen(alertDialog())).toBe(false);
  });

  it("is not opened by a trigger that left it while it was out of the document", () => {
    const original = alertDialog();
    const trigger = part(original, "trigger");
    original.remove();
    trigger.remove();
    document.body.append(trigger, original);

    trigger.click();
    expect(isOpen(original)).toBe(false);
  });

  it("opens only the alert dialog that its trigger was moved to", () => {
    const first = alertDialog();
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-alert-dialog id="second"><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>`,
    );
    const second = document.getElementById("second") as HeadlessAlertDialog;
    const trigger = part(first, "trigger");
    move(trigger, second);

    trigger.click();
    expect(isOpen(second)).toBe(true);
    expect(isOpen(first)).toBe(false);
    expect(trigger.getAttribute("aria-controls")).toBe(part(second, "content").id);
  });

  it("opens from a trigger that replaces the first one", () => {
    part(alertDialog(), "trigger").remove();
    const trigger = document.createElement("hp-alert-dialog-trigger");
    alertDialog().prepend(trigger);

    trigger.click();
    expect(isOpen(alertDialog())).toBe(true);
  });

  it("opens from a trigger that arrives after the alert dialog", async () => {
    document.body.innerHTML = `<hp-alert-dialog><hp-alert-dialog-content></hp-alert-dialog-content></hp-alert-dialog>`;
    await frame();
    const trigger = document.createElement("hp-alert-dialog-trigger");
    alertDialog().prepend(trigger);

    trigger.click();
    expect(isOpen(alertDialog())).toBe(true);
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

describe("HpAlertDialog parts with an alert dialog nested in its content", () => {
  const state = (id: string) => document.getElementById(id)!.getAttribute("data-state");

  // Each backdrop and trigger comes after the content, so the ones of the nested alert
  // dialog are the first in the markup.
  beforeEach(() => {
    const markup = (id: string, inside = "") => `
      <hp-alert-dialog id="${id}">
        <hp-alert-dialog-content id="${id}-content">${inside}</hp-alert-dialog-content>
        <hp-alert-dialog-backdrop id="${id}-backdrop"></hp-alert-dialog-backdrop>
        <hp-alert-dialog-trigger id="${id}-trigger">Open</hp-alert-dialog-trigger>
      </hp-alert-dialog>`;
    document.body.innerHTML = markup("outer", markup("inner"));
    // The alert dialogs find their parts when they connect and again in the next frame,
    // which is the one that counts here: their children are not there yet when they connect.
    return new Promise(requestAnimationFrame);
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("opens its own content and backdrop from its own trigger", () => {
    document.getElementById("outer-trigger")!.click();
    expect(state("outer-content")).toBe("open");
    expect(state("outer-backdrop")).toBe("open");
    expect(document.getElementById("outer-trigger")!.getAttribute("aria-expanded")).toBe("true");
    expect(state("inner-content")).toBe("closed");
    expect(state("inner-backdrop")).toBe("closed");
  });

  it("leaves the trigger of the nested alert dialog to the nested alert dialog", () => {
    (document.getElementById("outer") as HeadlessAlertDialog).open();
    document.getElementById("inner-trigger")!.click();
    expect(state("inner-content")).toBe("open");
    expect(state("inner-backdrop")).toBe("open");
    expect(state("outer-content")).toBe("open");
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

describe("HpAlertDialog focus when a nested one closes", () => {
  const overlay = (id: string) => document.getElementById(id) as HeadlessAlertDialog;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-alert-dialog id="outer">
        <hp-alert-dialog-trigger>Open</hp-alert-dialog-trigger>
        <hp-alert-dialog-content id="outer-content">
          <button id="first">First</button>
          <hp-alert-dialog id="inner">
            <hp-alert-dialog-trigger id="inner-trigger">Delete</hp-alert-dialog-trigger>
            <hp-alert-dialog-content><button id="confirm">Confirm</button></hp-alert-dialog-content>
          </hp-alert-dialog>
        </hp-alert-dialog-content>
      </hp-alert-dialog>
    `;
    overlay("outer").open();
    // In a browser, the click that opens the nested one focuses its trigger.
    document.getElementById("inner-trigger")!.focus();
    overlay("inner").open();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("returns the focus to the trigger of the nested one", () => {
    overlay("inner").close();

    expect(document.activeElement?.id).toBe("inner-trigger");
  });

  it("moves the focus into the outer one when that trigger was removed", () => {
    document.getElementById("inner-trigger")!.remove();

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("first");
  });

  it("moves the focus into the outer one when that trigger is disabled", () => {
    const trigger = document.getElementById("inner-trigger")!;
    trigger.setAttribute("disabled", "");
    // Browsers do not focus a disabled trigger, which has no tabindex, but happy-dom does.
    trigger.focus = () => {};

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("first");
  });

  it("moves the focus into the outer one when that trigger is disabled as the nested one closes", () => {
    // The trigger reflects the property later: until then it still takes the focus.
    (document.getElementById("inner-trigger") as HeadlessAlertDialogTrigger).disabled = true;

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("first");
  });

  it("returns the focus to that trigger when it is enabled again before the nested one closes", () => {
    const trigger = document.getElementById("inner-trigger") as HeadlessAlertDialogTrigger;
    trigger.disabled = true;
    trigger.disabled = false;

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("inner-trigger");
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
