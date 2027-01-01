import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "./index.js"; // triggers @customElement decorator registration
import type {
  HeadlessDialog,
  HeadlessDialogTrigger,
  HeadlessDialogContent,
  HeadlessDialogBackdrop,
  HeadlessDialogClose,
} from "./dialog.js";

/** A press closes a layer in the task after its click. */
const afterClick = () => new Promise((resolve) => setTimeout(resolve));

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

  it("cierra el dialog al hacer click en el backdrop", async () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    backdrop.dispatchEvent(new MouseEvent("click"));
    await afterClick();
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(backdrop.getAttribute("data-state")).toBe("closed");
  });

  it("cierra el dialog al presionar Escape", () => {
    trigger.dispatchEvent(new MouseEvent("click"));
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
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
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.hasAttribute("tabindex")).toBe(false);
  });

  it("emite hp-open y hp-close en cada transición", async () => {
    let openCount = 0;
    let closeCount = 0;
    dialog.addEventListener("hp-open", () => openCount++);
    dialog.addEventListener("hp-close", () => closeCount++);

    trigger.dispatchEvent(new MouseEvent("click"));
    expect(openCount).toBe(1);

    backdrop.dispatchEvent(new MouseEvent("click"));
    await afterClick();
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

describe("HpDialog focus when a nested one closes", () => {
  const overlay = (id: string) => document.getElementById(id) as HeadlessDialog;

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-dialog id="outer">
        <hp-dialog-trigger>Open</hp-dialog-trigger>
        <hp-dialog-content id="outer-content">
          <button id="first">First</button>
          <hp-dialog id="inner">
            <hp-dialog-trigger id="inner-trigger">Delete</hp-dialog-trigger>
            <hp-dialog-content><button id="confirm">Confirm</button></hp-dialog-content>
          </hp-dialog>
        </hp-dialog-content>
      </hp-dialog>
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
    (document.getElementById("inner-trigger") as HeadlessDialogTrigger).disabled = true;

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("first");
  });

  it("returns the focus to that trigger when it is enabled again before the nested one closes", () => {
    const trigger = document.getElementById("inner-trigger") as HeadlessDialogTrigger;
    trigger.disabled = true;
    trigger.disabled = false;

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("inner-trigger");
  });

  it("closes the outer dialog on Escape after that", () => {
    document.getElementById("inner-trigger")!.remove();
    overlay("inner").close();

    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );

    expect(document.getElementById("outer-content")!.getAttribute("data-state")).toBe("closed");
  });

  it("moves the focus to the content of the outer one when nothing in it takes focus", () => {
    document.getElementById("first")!.remove();
    document.getElementById("inner-trigger")!.remove();

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("outer-content");
  });

  it("moves the focus into the outer one when the nested one and one inside it close in a row", () => {
    document.querySelector("#inner hp-dialog-content")!.insertAdjacentHTML(
      "beforeend",
      `<hp-dialog id="innermost">
        <hp-dialog-trigger id="innermost-trigger">More</hp-dialog-trigger>
        <hp-dialog-content><button id="deep">Deep</button></hp-dialog-content>
      </hp-dialog>`,
    );
    document.getElementById("innermost-trigger")!.focus();
    overlay("innermost").open();

    // The trigger of the innermost one is in the content of the nested one, which a
    // browser still focuses until its closing transition ends.
    overlay("inner").close();
    overlay("innermost").close();

    const focused = document.activeElement;
    expect(document.getElementById("outer-content")!.contains(focused)).toBe(true);
    expect(document.querySelector("#inner hp-dialog-content")!.contains(focused)).toBe(false);
  });

  it("leaves the focus in a dialog that the nested one opened, which Escape then closes", () => {
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-dialog id="third">
        <hp-dialog-content id="third-content"><button id="third-button">Third</button></hp-dialog-content>
      </hp-dialog>`,
    );
    overlay("third").open();
    document.getElementById("inner-trigger")!.remove();

    overlay("inner").close();

    expect(document.activeElement?.id).toBe("third-button");
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );
    expect(document.getElementById("third-content")!.getAttribute("data-state")).toBe("closed");
    expect(document.getElementById("outer-content")!.getAttribute("data-state")).toBe("open");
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

describe("HpDialog close events", () => {
  let dialog: HeadlessDialog;
  let content: HTMLElement;
  let close: HTMLElement;
  let onDialog: Event[];
  let onClose: Event[];
  let onDocument: Event[];

  const record = (list: Event[]) => (event: Event) => list.push(event);
  const recordOnDocument = (event: Event) => onDocument.push(event);

  // A real key press bubbles and can be cancelled.
  const press = (key: string, target: HTMLElement = close) =>
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

  const state = () => content.getAttribute("data-state");

  // One hp-close, from the dialog, for its listeners and for the ones up the tree.
  const expectOneClose = () => {
    expect(state()).toBe("closed");
    expect(onDialog.map((event) => event.target)).toEqual([dialog]);
    expect(onDocument.map((event) => event.target)).toEqual([dialog]);
  };

  const expectOpen = () => {
    expect(state()).toBe("open");
    expect(onDialog).toEqual([]);
    expect(onDocument).toEqual([]);
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <hp-dialog id="dialog">
        <hp-dialog-trigger>Open</hp-dialog-trigger>
        <hp-dialog-backdrop id="backdrop"></hp-dialog-backdrop>
        <hp-dialog-content id="content">
          <hp-dialog-close id="close"><span id="icon">x</span></hp-dialog-close>
        </hp-dialog-content>
      </hp-dialog>
    `;
    dialog = document.getElementById("dialog") as HeadlessDialog;
    content = document.getElementById("content")!;
    close = document.getElementById("close")!;
    onDialog = [];
    onClose = [];
    onDocument = [];
    dialog.addEventListener("hp-close", record(onDialog));
    close.addEventListener("hp-close", record(onClose));
    document.addEventListener("hp-close", recordOnDocument);
    dialog.open();
  });

  afterEach(() => {
    document.removeEventListener("hp-close", recordOnDocument);
    document.body.innerHTML = "";
  });

  it("emits hp-close once when the close button is clicked", () => {
    close.click();
    expectOneClose();
  });

  it("emits hp-close once when the click is on a child of the close button", () => {
    document.getElementById("icon")!.click();
    expectOneClose();
  });

  it.each(["Enter", " "])("emits hp-close once when %j is pressed on the close button", (key) => {
    press(key);
    expectOneClose();
  });

  it("emits hp-close once when Escape is pressed", () => {
    press("Escape");
    expectOneClose();
  });

  it("emits hp-close once when the backdrop is clicked", async () => {
    document.getElementById("backdrop")!.click();
    await afterClick();
    expectOneClose();
  });

  it("emits hp-close once when close() is called", () => {
    dialog.close();
    expectOneClose();
  });

  it("emits no hp-close from the close button", () => {
    close.click();
    press("Enter");
    expect(onClose).toEqual([]);
  });

  it("stays open on a click or a key press in the content that is not on the close button", () => {
    content.click();
    press("Enter", content);
    expectOpen();
  });

  it("closes from a close button in a closed shadow root", () => {
    const wrapper = document.createElement("div");
    const inner = document.createElement("hp-dialog-close");
    wrapper.attachShadow({ mode: "closed" }).appendChild(inner);
    content.appendChild(wrapper);

    inner.click();
    expectOneClose();
  });

  // Only the listener of the close button closes: the dialog does not react to the
  // click on its own. So a click stopped before that listener runs does not close, and
  // one stopped after it does.
  describe("when the click is stopped", () => {
    const stop = (event: Event) => event.stopPropagation();

    it("stays open when a listener of the close button stops the ones after it", () => {
      // Listeners run in the order they were added: this one goes first.
      const button = document.createElement("hp-dialog-close");
      button.addEventListener("click", (event) => event.stopImmediatePropagation());
      content.appendChild(button);

      button.click();
      expectOpen();
    });

    it("stays open when the content stops it on its way to the close button", () => {
      content.addEventListener("click", stop, true);
      close.click();
      expectOpen();
    });

    it("closes when the close button stops it from bubbling", () => {
      close.addEventListener("click", stop);
      close.click();
      expectOneClose();
    });

    it("closes when the content stops it from bubbling", () => {
      content.addEventListener("click", stop);
      close.click();
      expectOneClose();
    });

    it.each(["Enter", " "])("closes on %j: the keys do not go through a click", (key) => {
      const clicks: Event[] = [];
      close.addEventListener("click", record(clicks));
      content.addEventListener("click", stop, true);

      press(key);
      expectOneClose();
      expect(clicks).toEqual([]);
    });
  });

  describe("when an hp-close listener opens the dialog again", () => {
    beforeEach(() => {
      dialog.addEventListener("hp-close", () => dialog.open());
    });

    it("closes once on a click on the close button", () => {
      close.click();
      expect(onDialog).toHaveLength(1);
      expect(state()).toBe("open");
    });

    it("closes once on Enter on the close button", () => {
      press("Enter");
      expect(onDialog).toHaveLength(1);
      expect(state()).toBe("open");
    });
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

  it("gets one hp-close, from the nested dialog, when the nested close button is clicked", () => {
    const targets: (EventTarget | null)[] = [];
    document
      .getElementById("outer")!
      .addEventListener("hp-close", (event) => targets.push(event.target));

    document.getElementById("inner-close")!.click();
    expect(targets).toEqual([document.getElementById("inner")]);
  });

  it("stays open when a nested dialog closes with close()", () => {
    (document.getElementById("inner") as HeadlessDialog).close();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("closes from its own close button, and the nested dialog with it", () => {
    document.getElementById("outer-close")!.click();
    expect(state("outer-content")).toBe("closed");
    expect(state("inner-content")).toBe("closed");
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

  it("emits hp-close once when a close button in the shadow root of a wrapper is clicked", () => {
    const outer = document.getElementById("outer")!;
    const targets: Element[] = [];
    outer.addEventListener("hp-close", (event) => targets.push(event.target as Element));
    const wrapper = document.createElement("div");
    const close = document.createElement("hp-dialog-close");
    wrapper.attachShadow({ mode: "open" }).appendChild(close);
    document.getElementById("outer-content")!.appendChild(wrapper);

    close.click();
    // Only dialogs emit hp-close, each one once. Whether the nested dialog closes with
    // the outer one, and so emits too, is not the point here.
    expect(targets.filter((target) => target === outer)).toHaveLength(1);
    expect(targets.filter((target) => target.localName !== "hp-dialog")).toEqual([]);
    expect(new Set(targets).size).toBe(targets.length);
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

  // With it open, an Escape or a press is for it.
  const closeInner = () => (document.getElementById("inner") as HeadlessDialog).close();

  it("stays open when a nested select uses Escape to close", () => {
    closeInner();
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
    closeInner();
    document.getElementById("select")!.dispatchEvent(escapeKey());
    expect(state("outer-content")).toBe("closed");
  });

  // The backdrop of a nested dialog is only as big as the content around it, so a click
  // outside both contents lands on the backdrop of the outer dialog.
  const outerBackdrop = () => document.querySelector<HTMLElement>("#outer > hp-dialog-backdrop")!;

  // hp-alert-dialog and hp-drawer are not registered here: this is one of them, open in
  // the content of the outer dialog, with the method that closes it.
  function openInOuter(tag: string, method: string) {
    const calls: string[] = [];
    const overlay = document.createElement(tag);
    overlay.innerHTML = `<${tag}-content data-state="open"></${tag}-content>`;
    Object.assign(overlay, { [method]: () => calls.push(method) });
    document.getElementById("outer-content")!.appendChild(overlay);
    return calls;
  }

  it("closes only the nested dialog on a click on its backdrop while that one is open", async () => {
    outerBackdrop().click();
    await afterClick();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
  });

  it("closes on a click on its backdrop once the nested dialog is closed", async () => {
    outerBackdrop().click();
    await afterClick();
    outerBackdrop().click();
    await afterClick();
    expect(state("outer-content")).toBe("closed");
  });

  it("hides a drawer open inside it on a click on its backdrop, and stays open", async () => {
    closeInner();
    const calls = openInOuter("hp-drawer", "hide");
    outerBackdrop().click();
    await afterClick();
    expect(calls).toEqual(["hide"]);
    expect(state("outer-content")).toBe("open");
  });

  it("closes nothing on a click on its backdrop while an alert dialog is open inside it", async () => {
    closeInner();
    const calls = openInOuter("hp-alert-dialog", "close");
    outerBackdrop().click();
    await afterClick();
    expect(calls).toEqual([]);
    expect(state("outer-content")).toBe("open");
  });

  it("closes the dialog open inside it first when it closes with close()", () => {
    const closed: string[] = [];
    const outer = document.getElementById("outer") as HeadlessDialog;
    outer.addEventListener("hp-close", (event) => closed.push((event.target as Element).id));

    outer.close();
    expect(closed).toEqual(["inner", "outer"]);
    expect(state("inner-content")).toBe("closed");
    expect(document.querySelector("[data-hp-focus-trap]")).toBeNull();
  });

  it("closes an alert dialog and hides a drawer open inside it when it closes", () => {
    const alertDialog = openInOuter("hp-alert-dialog", "close");
    const drawer = openInOuter("hp-drawer", "hide");

    (document.getElementById("outer") as HeadlessDialog).close();
    expect(alertDialog).toEqual(["close"]);
    expect(drawer).toEqual(["hide"]);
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

  it("releases the lock when a dialog open inside a closed one is moved out and then closed", () => {
    const moved = dialog("inner");
    moved.open();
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

  it("unlocks the page when a dialog closes and the nested one closes with it", () => {
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("unlocks the page when the last dialog closes after another was removed while open", () => {
    dialog("inner").remove();
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the page locked while a drawer is open", () => {
    // hp-drawer is not registered here: this is its content while it is open.
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-drawer-content data-state="open"></hp-drawer-content>`,
    );
    dialog("inner").close();
    dialog("outer").close();
    expect(document.body.style.overflow).toBe("hidden");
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

// A query from the document does not find a dialog in a shadow root, and a closed root
// cannot be searched at all: the page stays locked because the open one holds the lock.
describe.each(["open", "closed"] as const)("HpDialog scroll lock in %s shadow roots", (mode) => {
  const bodyStyle = () => document.body.getAttribute("style");
  const single = `<hp-dialog><hp-dialog-content></hp-dialog-content></hp-dialog>`;
  // The first dialog of the markup, in a new shadow root. A closed root gives no way to it
  // from the document.
  const inShadowRoot = (html = single, parent: Element = document.body) => {
    const host = parent.appendChild(document.createElement("div"));
    const root = host.attachShadow({ mode });
    root.innerHTML = html;
    return root.firstElementChild as HeadlessDialog;
  };
  const inLightDom = () => {
    document.body.insertAdjacentHTML("beforeend", single);
    return document.body.lastElementChild as HeadlessDialog;
  };

  beforeEach(() => {
    document.body.style.overflow = "clip";
  });

  afterEach(() => {
    document.body.innerHTML = "";
    document.body.removeAttribute("style");
  });

  const nested = `
    <hp-dialog>
      <hp-dialog-content>
        <hp-dialog><hp-dialog-content></hp-dialog-content></hp-dialog>
      </hp-dialog-content>
    </hp-dialog>
  `;

  it("keeps the page locked when a nested dialog closes, until the outer one closes", () => {
    const outer = inShadowRoot(nested);
    const inner = outer.querySelector<HeadlessDialog>("hp-dialog")!;
    outer.open();
    inner.open();
    expect(bodyStyle()).toBe("overflow: hidden;");
    inner.close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when Escape closes the nested dialog", () => {
    const outer = inShadowRoot(nested);
    const inner = outer.querySelector<HeadlessDialog>("hp-dialog")!;
    outer.open();
    inner.open();
    inner
      .querySelector("hp-dialog-content")!
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }),
      );
    expect(outer.querySelector("hp-dialog-content")!.getAttribute("data-state")).toBe("open");
    expect(inner.querySelector("hp-dialog-content")!.getAttribute("data-state")).toBe("closed");
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("unlocks the page when the outer dialog closes while the nested one is open", () => {
    const outer = inShadowRoot(nested);
    outer.open();
    outer.querySelector<HeadlessDialog>("hp-dialog")!.open();
    outer.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it.each([
    ["first", [0, 1]],
    ["last", [1, 0]],
  ])(
    "keeps the page locked when the dialog opened %s closes, with two shadow roots",
    (_, order) => {
      const dialogs = [inShadowRoot(), inShadowRoot()];
      for (const each of dialogs) each.open();
      dialogs[order[0]].close();
      expect(bodyStyle()).toBe("overflow: hidden;");
      dialogs[order[1]].close();
      expect(bodyStyle()).toBe("overflow: clip;");
    },
  );

  it.each([
    ["the light DOM", [0, 1]],
    ["the shadow root", [1, 0]],
  ])("keeps the page locked when the dialog in %s closes first", (_, order) => {
    const dialogs = [inLightDom(), inShadowRoot()];
    for (const each of dialogs) each.open();
    dialogs[order[0]].close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    dialogs[order[1]].close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked until the last of three closes", () => {
    const dialogs = [inShadowRoot(), inLightDom(), inShadowRoot()];
    for (const each of dialogs) each.open();
    dialogs[2].close();
    dialogs[1].close();
    expect(bodyStyle()).toBe("overflow: hidden;");
    dialogs[0].close();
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

  // The wrapper pattern: each dialog is in the shadow root of a wrapper element, and the
  // inner wrapper is slotted into the content of the outer dialog. The slotted one cannot
  // find out that the content around it closed, so the one that closes lets it go.
  const slotted = () => {
    const outer = inShadowRoot(
      `<hp-dialog><hp-dialog-content><slot></slot></hp-dialog-content></hp-dialog>`,
    );
    return [outer, inShadowRoot(single, (outer.getRootNode() as ShadowRoot).host)];
  };

  it("unlocks the page when the outer dialog closes with a slotted one still open", () => {
    const [outer, inner] = slotted();
    outer.open();
    inner.open();
    outer.close();
    expect(bodyStyle()).toBe("overflow: clip;");
    inner.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("closes the slotted dialog with the first Escape, and unlocks the page with the next one", () => {
    const [outer, inner] = slotted();
    outer.open();
    inner.open();
    const state = (root: Element) =>
      root.querySelector("hp-dialog-content")!.getAttribute("data-state");
    const pressEscape = (root: Element) =>
      root
        .querySelector("hp-dialog-content")!
        .dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }),
        );
    pressEscape(inner);
    expect([outer, inner].map(state)).toEqual(["open", "closed"]);
    expect(bodyStyle()).toBe("overflow: hidden;");
    pressEscape(outer);
    expect(state(outer)).toBe("closed");
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("locks and unlocks the page when the outer dialog opens and closes again with the slotted one still open", () => {
    const [outer, inner] = slotted();
    outer.open();
    inner.open();
    outer.close();
    outer.open();
    expect(bodyStyle()).toBe("overflow: hidden;");
    outer.close();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when the slotted dialog closes, also after the outer one opened again", () => {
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

  // A wrapper that renders its dialog only while it is open takes it out of its shadow root
  // with the slotted one still open. happy-dom does not know what a slot
  // renders, so the test answers for the browser: nothing in the slotted one is shown.
  it("unlocks the page when the outer dialog is removed and the slotted one is no longer rendered", () => {
    const [outer, inner] = slotted();
    outer.open();
    inner.open();
    for (const each of [inner, ...inner.querySelectorAll("*")]) each.checkVisibility = () => false;
    outer.remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("unlocks the page when the host of the open dialog is removed", () => {
    const removed = inShadowRoot();
    removed.open();
    (removed.getRootNode() as ShadowRoot).host.remove();
    expect(bodyStyle()).toBe("overflow: clip;");
  });

  it("keeps the page locked when the host of another open dialog is removed", () => {
    const [stays, removed] = [inShadowRoot(), inShadowRoot()];
    stays.open();
    removed.open();
    (removed.getRootNode() as ShadowRoot).host.remove();
    expect(bodyStyle()).toBe("overflow: hidden;");
    stays.close();
    expect(bodyStyle()).toBe("overflow: clip;");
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

  const isPageLocked = () => document.body.style.overflow === "hidden";

  const move = (element: HTMLElement) => {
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
    content().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(content().getAttribute("data-state")).toBe("closed");
    expect(content().hasAttribute("data-hp-focus-trap")).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(isPageLocked()).toBe(false);
  });
});

describe("HpDialog moved or cloned", () => {
  const MARKUP = `
    <hp-dialog>
      <hp-dialog-trigger>Open</hp-dialog-trigger>
      <hp-dialog-backdrop></hp-dialog-backdrop>
      <hp-dialog-content>
        <hp-dialog-title>Title</hp-dialog-title>
        <hp-dialog-description id="mine">Description</hp-dialog-description>
        <button>OK</button>
      </hp-dialog-content>
    </hp-dialog>
  `;

  const dialog = () => document.querySelector("hp-dialog") as HeadlessDialog;
  const part = (root: Element, name: string) =>
    root.querySelector<HTMLElement>(`hp-dialog-${name}`)!;
  const isOpen = (root: Element) => part(root, "content").getAttribute("data-state") === "open";
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  const pressEscape = (root: Element) =>
    part(root, "content").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );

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

  const move = (element: HTMLElement, target = document.getElementById("target")!) => {
    target.appendChild(element);
  };

  // While the first trigger of a root connects, happy-dom still answers querySelectorAll()
  // on the root from its cache, without that trigger. A browser has no such cache. Any
  // change to the root empties it.
  const emptyQueryCache = (root: HTMLElement) => root.append("");

  const clone = async (original: HTMLElement) => {
    const copy = original.cloneNode(true) as HeadlessDialog;
    original.after(copy);
    await frame();
    return copy;
  };

  // happy-dom connects the dialog before its children exist, so the trigger and the
  // backdrop are bound in the next frame. A browser has them bound by then too.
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
    ["moved in the document", () => move(dialog())],
    ["moved twice", () => (move(dialog()), move(dialog(), document.body))],
    [
      "removed and inserted again later",
      async () => {
        const removed = dialog();
        removed.remove();
        await frame();
        document.getElementById("target")!.appendChild(removed);
        await frame();
      },
    ],
  ])("opens from its trigger and closes from its backdrop after it was %s", async (_, change) => {
    const counts = record(dialog());
    await change();

    part(dialog(), "trigger").click();
    expect(isOpen(dialog())).toBe(true);
    expect(isTabTrapped()).toBe(true);

    part(dialog(), "backdrop").click();
    await afterClick();
    expect(isOpen(dialog())).toBe(false);
    expect(isTabTrapped()).toBe(false);
    expect(counts).toEqual({ open: 1, close: 1 });
  });

  it("opens from the keyboard and closes with Escape after it was moved", () => {
    const counts = record(dialog());
    move(dialog());

    part(dialog(), "trigger").dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
    );
    expect(isOpen(dialog())).toBe(true);

    pressEscape(dialog());
    expect(isOpen(dialog())).toBe(false);
    expect(counts).toEqual({ open: 1, close: 1 });
  });

  it("closes from its backdrop and opens again from its trigger after it was moved while open", async () => {
    const counts = record(dialog());
    part(dialog(), "trigger").click();
    move(dialog());

    part(dialog(), "backdrop").click();
    await afterClick();
    expect(isOpen(dialog())).toBe(false);
    expect(part(dialog(), "backdrop").getAttribute("data-state")).toBe("closed");
    expect(isTabTrapped()).toBe(false);

    part(dialog(), "trigger").click();
    expect(isOpen(dialog())).toBe(true);
    expect(counts).toEqual({ open: 2, close: 1 });
  });

  it("opens the copy and not the original from the trigger of a copy", async () => {
    const original = dialog();
    const copy = await clone(original);
    const counts = { original: record(original), copy: record(copy) };

    part(copy, "trigger").click();
    expect(isOpen(copy)).toBe(true);
    expect(isOpen(original)).toBe(false);
    expect(part(copy, "backdrop").getAttribute("data-state")).toBe("open");
    expect(part(original, "backdrop").getAttribute("data-state")).toBe("closed");

    part(copy, "backdrop").click();
    await afterClick();
    expect(isOpen(copy)).toBe(false);

    part(original, "trigger").click();
    expect(isOpen(original)).toBe(true);
    expect(isOpen(copy)).toBe(false);

    pressEscape(original);
    expect(counts).toEqual({ original: { open: 1, close: 1 }, copy: { open: 1, close: 1 } });
    expect(isTabTrapped()).toBe(false);
  });

  it("closes a copy with Escape", async () => {
    const copy = await clone(dialog());
    copy.open();
    pressEscape(copy);
    expect(isOpen(copy)).toBe(false);
  });

  it("gives a copy its own generated ids and keeps the ids of the consumer", async () => {
    const original = dialog();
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
    const ids = () => [...dialog().querySelectorAll("[id]")].map((element) => element.id);
    const before = ids();
    move(dialog());
    expect(ids()).toEqual(before);
  });

  it("starts a copy of an open dialog closed", async () => {
    const original = dialog();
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

    part(copy, "backdrop").click();
    await afterClick();
    expect(isOpen(copy)).toBe(false);
    expect(isOpen(original)).toBe(true);

    original.close();
    expect(isTabTrapped()).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps the aria-controls that the author gave a trigger that is not expanded", () => {
    // Built and then connected, so the trigger has its attributes when it is bound,
    // as in a browser.
    const root = document.createElement("hp-dialog");
    const trigger = document.createElement("hp-dialog-trigger");
    const content = document.createElement("hp-dialog-content");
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
    const counts = record(dialog());
    move(part(dialog(), "trigger"), dialog());

    part(dialog(), "trigger").click();
    expect(isOpen(dialog())).toBe(true);
    expect(counts.open).toBe(1);
  });

  it("is not opened by a trigger that left it", () => {
    const trigger = part(dialog(), "trigger");
    move(trigger);

    trigger.click();
    expect(isOpen(dialog())).toBe(false);
  });

  it("is not opened by a trigger that left it while it was out of the document", () => {
    const original = dialog();
    const trigger = part(original, "trigger");
    original.remove();
    trigger.remove();
    document.body.append(trigger, original);

    trigger.click();
    expect(isOpen(original)).toBe(false);
  });

  it("opens only the dialog that its trigger was moved to", () => {
    const first = dialog();
    document.body.insertAdjacentHTML(
      "beforeend",
      `<hp-dialog id="second"><hp-dialog-content></hp-dialog-content></hp-dialog>`,
    );
    const second = document.getElementById("second") as HeadlessDialog;
    const trigger = part(first, "trigger");
    emptyQueryCache(second);
    move(trigger, second);

    trigger.click();
    expect(isOpen(second)).toBe(true);
    expect(isOpen(first)).toBe(false);
    expect(trigger.getAttribute("aria-controls")).toBe(part(second, "content").id);
  });

  it("opens from a trigger that replaces the first one", () => {
    part(dialog(), "trigger").remove();
    const trigger = document.createElement("hp-dialog-trigger");
    dialog().prepend(trigger);

    trigger.click();
    expect(isOpen(dialog())).toBe(true);
  });

  it("opens from a trigger that arrives after the dialog", async () => {
    document.body.innerHTML = `<hp-dialog><hp-dialog-content></hp-dialog-content></hp-dialog>`;
    await frame();
    const trigger = document.createElement("hp-dialog-trigger");
    emptyQueryCache(dialog());
    dialog().prepend(trigger);

    trigger.click();
    expect(isOpen(dialog())).toBe(true);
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

describe("HpDialog parts with a dialog nested in its content", () => {
  const dialog = (id: string) => document.getElementById(id) as HeadlessDialog;
  const state = (id: string) => document.getElementById(id)!.getAttribute("data-state");

  // Each backdrop and trigger comes after the content, so the ones of the nested dialog
  // are the first in the markup.
  beforeEach(() => {
    const markup = (id: string, inside = "") => `
      <hp-dialog id="${id}">
        <hp-dialog-content id="${id}-content">${inside}</hp-dialog-content>
        <hp-dialog-backdrop id="${id}-backdrop"></hp-dialog-backdrop>
        <hp-dialog-trigger id="${id}-trigger">Open</hp-dialog-trigger>
      </hp-dialog>`;
    document.body.innerHTML = markup("outer", markup("inner"));
    // The dialogs find their parts when they connect and again in the next frame, which
    // is the one that counts here: their children are not there yet when they connect.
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

  it("leaves the trigger of the nested dialog to the nested dialog", () => {
    dialog("outer").open();
    document.getElementById("inner-trigger")!.click();
    expect(state("inner-content")).toBe("open");
    expect(state("inner-backdrop")).toBe("open");
    expect(state("outer-content")).toBe("open");
  });

  it("closes from its own backdrop", async () => {
    dialog("outer").open();
    document.getElementById("outer-backdrop")!.click();
    await afterClick();
    expect(state("outer-content")).toBe("closed");
    expect(state("outer-backdrop")).toBe("closed");
  });

  it("closes only the nested dialog from the backdrop of the nested dialog", async () => {
    dialog("outer").open();
    dialog("inner").open();
    document.getElementById("inner-backdrop")!.click();
    await afterClick();
    expect(state("inner-content")).toBe("closed");
    expect(state("outer-content")).toBe("open");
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
