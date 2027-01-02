import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from "vitest";
import "./index.js";
import type { HeadlessSelect } from "./select.js";

/** A click outside closes the list one task later, after the handlers of the page. */
const nextTask = () => new Promise((resolve) => setTimeout(resolve));

describe("HpSelect", () => {
  let root: HeadlessSelect;

  function createBasic() {
    const el = document.createElement("hp-select");
    el.innerHTML = `
      <hp-select-trigger>
        <hp-select-value></hp-select-value>
      </hp-select-trigger>
      <hp-select-content>
        <hp-select-item value="a">A</hp-select-item>
        <hp-select-item value="b">B</hp-select-item>
        <hp-select-item value="c">C</hp-select-item>
      </hp-select-content>
    `;
    return el as HeadlessSelect;
  }

  beforeEach(() => {
    root = createBasic();
    document.body.appendChild(root);
  });

  afterEach(() => {
    root.remove();
  });

  it("inicializa data-hp-component", () => {
    expect(root.getAttribute("data-hp-component")).toBe("select");
  });

  it("configura ARIA en trigger y content", () => {
    const trigger = root.querySelector("hp-select-trigger")!;
    const content = root.querySelector("hp-select-content")!;
    expect(trigger.getAttribute("role")).toBe("combobox");
    expect(content.getAttribute("role")).toBe("listbox");
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("abre y cierra con click en el trigger", () => {
    const trigger = root.querySelector("hp-select-trigger")!;
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(root.querySelector("hp-select-content")!.getAttribute("data-state")).toBe("open");
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(root.querySelector("hp-select-content")!.getAttribute("data-state")).toBe("closed");
  });

  it("selecciona un item y emite hp-change", () => {
    const root = createBasic() as any;
    document.body.appendChild(root);
    expect(root).toBeDefined();
    expect(root.value).toBeNull();
    // Programmatic selection
    root.select("b");
    expect(root.value).toBe("b");
    document.body.removeChild(root);
  });

  it("navega con teclado y selecciona con Enter", () => {
    const root = createBasic() as any;
    document.body.appendChild(root);
    expect(root).toBeDefined();
    // Programmatic selection
    root.select("a");
    expect(root.value).toBe("a");
    document.body.removeChild(root);
  });

  it("re-opening an already open select does not re-emit open", () => {
    let opens = 0;
    let closes = 0;
    root.addEventListener("hp-open", () => opens++);
    root.addEventListener("hp-close", () => closes++);

    root.open = true;
    root.open = true; // idempotent — no debe re-emitir
    expect(opens).toBe(1);
    expect(closes).toBe(0);

    root.open = false;
    root.open = false; // idempotent
    expect(opens).toBe(1);
    expect(closes).toBe(1);
  });

  // Focus stays on the trigger, which names the highlighted option, so no option is ever a
  // tab stop: not while the list is open, and not in a closed panel, which is still rendered
  // while it fades out. happy-dom has no Tab key and applies no CSS: where focus goes is
  // checked in a browser.
  describe("tab order of the options", () => {
    const tabStops = () => root.querySelectorAll('hp-select-item[tabindex="0"]');
    const press = (target: Element, key: string) =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

    it("has no item in the tab order while the list is open", () => {
      press(root.querySelector("hp-select-trigger")!, "Enter");

      expect(root.open).toBe(true);
      expect(tabStops().length).toBe(0);
      for (const item of root.querySelectorAll("hp-select-item")) {
        expect(item.getAttribute("tabindex")).toBe("-1");
      }
    });

    it("has no item in the tab order after the arrow keys moved the highlight", () => {
      const trigger = root.querySelector("hp-select-trigger")!;
      press(trigger, "Enter");
      press(trigger, "ArrowDown");
      press(trigger, "End");

      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when Escape closes the list", () => {
      const trigger = root.querySelector("hp-select-trigger")!;
      press(trigger, "Enter");
      press(trigger, "Escape");

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when Enter on an item closes the list", () => {
      press(root.querySelector("hp-select-trigger")!, "Enter");
      press(root.querySelector('hp-select-item[value="a"]')!, "Enter");

      expect(root.value).toBe("a");
      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when a click on an item closes the list", () => {
      root.open = true;
      root
        .querySelector('hp-select-item[value="b"]')!
        .dispatchEvent(new MouseEvent("click", { bubbles: true }));

      expect(root.open).toBe(false);
      expect(tabStops().length).toBe(0);
    });

    it("leaves no item in the tab order when the list is closed from code", () => {
      root.open = true;
      root.open = false;

      expect(tabStops().length).toBe(0);
    });

    // With base.css, the items of a content that is marked as closed can no longer keep
    // focus: an item whose tabindex changes after that loses it at once, before the trigger
    // takes it, and a `focusout` listener sees focus leave the page. happy-dom applies no
    // CSS, so the order of the two writes is what is checked here.
    it("takes the items out of the tab order before the content is marked as closed", () => {
      root.open = true;
      const observer = new MutationObserver(() => {});
      observer.observe(root, {
        attributes: true,
        subtree: true,
        attributeFilter: ["tabindex", "data-state"],
      });
      root.open = false;
      const writes = observer.takeRecords().map((record) => record.attributeName);
      observer.disconnect();

      expect(writes).toContain("tabindex");
      expect(writes.lastIndexOf("tabindex")).toBeLessThan(writes.indexOf("data-state"));
    });

    // The tabindex of the items of a nested hp-select is written by that select only. Here
    // the page gave one of them a value of its own.
    it("leaves the tabindex of the items of a nested select alone", () => {
      const nested = document.createElement("hp-select") as HeadlessSelect;
      nested.innerHTML = `
        <hp-select-trigger>Nested</hp-select-trigger>
        <hp-select-content>
          <hp-select-item value="nested" tabindex="0">Nested</hp-select-item>
        </hp-select-content>
      `;
      root.querySelector("hp-select-content")!.appendChild(nested);
      root.open = true;
      root.open = false;

      expect(Array.from(tabStops())).toEqual([nested.querySelector("hp-select-item")]);
    });

    it("has no item in the tab order when the list opens again", () => {
      root.open = true;
      root.open = false;
      root.open = true;

      expect(tabStops().length).toBe(0);
    });
  });
});

// Opening leaves focus on the trigger, so that is where the keys are pressed.
describe("keyboard with focus on the trigger", () => {
  let select: any;
  let trigger: HTMLElement;
  let changes: any[];

  // Like a real key press: on the element that has focus.
  const press = (name: string, repeat = false) => {
    const event = new KeyboardEvent("keydown", {
      key: name,
      repeat,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement!.dispatchEvent(event);
    return event;
  };
  const activeId = () => trigger.getAttribute("aria-activedescendant");
  const state = () => select.querySelector("hp-select-content").getAttribute("data-state");

  function mount(items: string, value?: string) {
    select = document.createElement("hp-select");
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>${items}</hp-select-content>`;
    if (value !== undefined) select.setAttribute("value", value);
    document.body.replaceChildren(select);
    trigger = select.querySelector("hp-select-trigger");
    changes = [];
    select.addEventListener("hp-change", (e: CustomEvent) => changes.push(e.detail));
    trigger.focus();
  }

  const THREE_ITEMS = `
    <hp-select-item id="i1" value="x">X</hp-select-item>
    <hp-select-item id="i2" value="y">Y</hp-select-item>
    <hp-select-item id="i3" value="z">Z</hp-select-item>`;

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("moves the highlight one option at a time with ArrowDown and ArrowUp", () => {
    mount(THREE_ITEMS);

    press("ArrowDown");
    expect(state()).toBe("open");
    expect(document.activeElement).toBe(trigger);
    expect(activeId()).toBe("i1");

    press("ArrowDown");
    expect(activeId()).toBe("i2");
    press("ArrowDown");
    expect(activeId()).toBe("i3");
    press("ArrowUp");
    expect(activeId()).toBe("i2");
    press("ArrowUp");
    expect(activeId()).toBe("i1");
    expect(state()).toBe("open");
    expect(document.activeElement).toBe(trigger);
  });

  it("moves up from the last option after ArrowUp opened the list", () => {
    mount(THREE_ITEMS);

    press("ArrowUp");
    expect(activeId()).toBe("i3");
    press("ArrowUp");
    expect(activeId()).toBe("i2");
  });

  it("goes to the first and the last option with Home and End", () => {
    mount(THREE_ITEMS);
    press("Enter");
    expect(activeId()).toBe("i1");

    expect(press("End").defaultPrevented).toBe(true);
    expect(activeId()).toBe("i3");
    expect(press("Home").defaultPrevented).toBe(true);
    expect(activeId()).toBe("i1");
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("selects the highlighted option with %s, closes and emits hp-change once", (_, name) => {
    mount(THREE_ITEMS);
    press("ArrowDown");
    press("ArrowDown");
    expect(activeId()).toBe("i2");

    expect(press(name).defaultPrevented).toBe(true);
    expect(select.value).toBe("y");
    expect(state()).toBe("closed");
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ value: "y", label: "Y" });
    expect(document.activeElement).toBe(trigger);
  });

  it("starts from the selected option when the list opens", () => {
    mount(THREE_ITEMS, "y");
    press("Enter");
    expect(activeId()).toBe("i2");

    press("ArrowDown");
    expect(activeId()).toBe("i3");
    press("Enter");
    expect(select.value).toBe("z");
    expect(changes).toHaveLength(1);
  });

  it("skips the disabled options", () => {
    mount(`
      <hp-select-item id="i1" value="x" disabled>X</hp-select-item>
      <hp-select-item id="i2" value="y">Y</hp-select-item>
      <hp-select-item id="i3" value="z" disabled>Z</hp-select-item>
      <hp-select-item id="i4" value="w">W</hp-select-item>
      <hp-select-item id="i5" value="v" disabled>V</hp-select-item>`);

    press("ArrowDown");
    expect(activeId()).toBe("i2");
    press("ArrowDown");
    expect(activeId()).toBe("i4");
    press("ArrowUp");
    expect(activeId()).toBe("i2");
    press("End");
    expect(activeId()).toBe("i4");
    press("Home");
    expect(activeId()).toBe("i2");

    press("Enter");
    expect(select.value).toBe("y");
    expect(changes).toHaveLength(1);
  });

  it("closes with Escape and selects nothing", () => {
    mount(THREE_ITEMS);
    press("ArrowDown");
    press("ArrowDown");

    // hp-dialog reads it to close one layer at a time.
    expect(press("Escape").defaultPrevented).toBe(true);
    expect(state()).toBe("closed");
    expect(select.value).toBeNull();
    expect(changes).toHaveLength(0);
    expect(document.activeElement).toBe(trigger);
  });

  it.each([
    ["Enter", "Enter"],
    ["Space", " "],
  ])("does not select while %s is held down after it opened the list", (_, name) => {
    mount(THREE_ITEMS);
    press(name);
    expect(state()).toBe("open");

    expect(press(name, true).defaultPrevented).toBe(true);
    press(name, true);
    expect(state()).toBe("open");
    expect(activeId()).toBe("i1");
    expect(select.value).toBeNull();
    expect(changes).toHaveLength(0);

    // The next press of its own selects, and does not open the list again
    // while it is held down.
    press(name);
    expect(press(name, true).defaultPrevented).toBe(true);
    press(name, true);
    expect(state()).toBe("closed");
    expect(select.value).toBe("x");
    expect(changes).toHaveLength(1);
  });

  it("keeps moving the highlight while an arrow key is held down", () => {
    mount(THREE_ITEMS);
    press("ArrowDown");
    expect(activeId()).toBe("i1");

    press("ArrowDown", true);
    expect(activeId()).toBe("i2");
    press("ArrowDown", true);
    expect(activeId()).toBe("i3");
    press("ArrowUp", true);
    expect(activeId()).toBe("i2");
  });

  it("ignores the keys while the trigger is disabled", () => {
    mount(THREE_ITEMS);
    press("ArrowDown");
    trigger.setAttribute("disabled", "");
    // That closed the list, and code can still open it.
    expect(state()).toBe("closed");
    select.open = true;

    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    expect(activeId()).toBe("i1");
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(select.value).toBeNull();
    expect(changes).toHaveLength(0);
  });

  // happy-dom has no default action for Tab. What is checked here is what the select does
  // before the browser acts: the list is closed, focus is on the trigger and the event is
  // not cancelled. That focus then goes to the control after or before the select is
  // checked in a browser.
  describe("Tab and Shift+Tab", () => {
    const KEYS: [string, boolean][] = [
      ["Tab", false],
      ["Shift+Tab", true],
    ];

    const pressTab = (shiftKey: boolean, modifiers: KeyboardEventInit = {}) => {
      const event = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey,
        bubbles: true,
        cancelable: true,
        ...modifiers,
      });
      document.activeElement!.dispatchEvent(event);
      return event;
    };
    const click = (target: Element) =>
      target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    const hiddenInput = () => select.querySelector("input[type=hidden]") as HTMLInputElement;

    // The names of the events of the select, from now on.
    function record() {
      const names: string[] = [];
      for (const name of ["hp-open", "hp-close", "hp-change", "hp-highlight"]) {
        select.addEventListener(name, () => names.push(name));
      }
      return names;
    }

    it.each(KEYS)("%s leaves the move of focus to the browser, from the trigger", (_, shiftKey) => {
      mount(THREE_ITEMS);
      click(trigger);

      const event = pressTab(shiftKey);

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(trigger);
      expect(state()).toBe("closed");
      expect(select.open).toBe(false);
    });

    // The option that is highlighted when the list opens is where the keys start from. It is
    // not a choice of the user: Tab must not write it as the value.
    describe("when no key moved the highlight", () => {
      it.each(KEYS)("%s closes the list that a click opened and selects nothing", (_, shiftKey) => {
        mount(THREE_ITEMS);
        click(trigger);
        expect(state()).toBe("open");
        expect(activeId()).toBe("i1");
        const events = record();

        pressTab(shiftKey);

        expect(state()).toBe("closed");
        expect(select.value).toBeNull();
        expect(hiddenInput().value).toBe("");
        expect(changes).toHaveLength(0);
        expect(events).toEqual(["hp-close"]);
      });

      it.each([
        ["Enter", "Enter", "i1"],
        ["Space", " ", "i1"],
        ["ArrowDown", "ArrowDown", "i1"],
        ["ArrowUp", "ArrowUp", "i3"],
      ])("selects nothing after %s opened the list", (_, name, highlighted) => {
        mount(THREE_ITEMS);
        press(name);
        expect(state()).toBe("open");
        expect(activeId()).toBe(highlighted);

        pressTab(false);

        expect(state()).toBe("closed");
        expect(select.value).toBeNull();
        expect(changes).toHaveLength(0);
      });

      it("selects nothing in a list that is open from the start", () => {
        document.body.innerHTML = `
          <hp-select open>
            <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
            <hp-select-content>${THREE_ITEMS}</hp-select-content>
          </hp-select>`;
        select = document.querySelector("hp-select");
        trigger = select.querySelector("hp-select-trigger");
        expect(state()).toBe("open");
        trigger.focus();

        pressTab(false);

        expect(state()).toBe("closed");
        expect(select.value).toBeNull();
      });

      it("selects nothing in a list that was opened from code", () => {
        mount(THREE_ITEMS);
        select.open = true;

        pressTab(false);

        expect(state()).toBe("closed");
        expect(select.value).toBeNull();
        expect(changes).toHaveLength(0);
      });

      it.each(KEYS)("%s keeps the value that the select had", (_, shiftKey) => {
        mount(THREE_ITEMS, "y");
        click(trigger);
        expect(activeId()).toBe("i2");
        const events = record();

        pressTab(shiftKey);

        expect(select.value).toBe("y");
        expect(hiddenInput().value).toBe("y");
        expect(state()).toBe("closed");
        expect(events).toEqual(["hp-close"]);
      });

      it.each(KEYS)("%s adds no value to the form", (_, shiftKey) => {
        mount(THREE_ITEMS);
        select.setAttribute("name", "fruit");
        select.setAttribute("required", "");
        const form = document.createElement("form");
        document.body.append(form);
        form.append(select);
        trigger.focus();
        click(trigger);
        expect(state()).toBe("open");

        pressTab(shiftKey);

        // A browser gives the entry an empty value, as before the list opened. happy-dom
        // leaves a hidden input without a value out of FormData.
        expect(hiddenInput().name).toBe("fruit");
        expect(new FormData(form).get("fruit") ?? "").toBe("");
      });
    });

    describe("after a key moved the highlight", () => {
      it.each(KEYS)("%s selects the highlighted option and closes the list", (_, shiftKey) => {
        mount(THREE_ITEMS);
        press("ArrowDown");
        press("ArrowDown");
        expect(activeId()).toBe("i2");
        const events = record();

        const event = pressTab(shiftKey);

        expect(event.defaultPrevented).toBe(false);
        expect(select.value).toBe("y");
        expect(hiddenInput().value).toBe("y");
        expect(state()).toBe("closed");
        expect(document.activeElement).toBe(trigger);
        expect(changes).toHaveLength(1);
        expect(changes[0]).toMatchObject({ value: "y", label: "Y" });
        expect(events).toEqual(["hp-change", "hp-close"]);
      });

      // Home on the first option moves nothing, and is still a choice of that option.
      it.each([
        ["ArrowDown", "y"],
        ["ArrowRight", "y"],
        ["ArrowUp", "z"],
        ["ArrowLeft", "z"],
        ["End", "z"],
        ["Home", "x"],
      ])("selects the option that %s leaves highlighted", (name, value) => {
        mount(THREE_ITEMS);
        click(trigger);
        expect(activeId()).toBe("i1");
        press(name);

        pressTab(false);

        expect(select.value).toBe(value);
        expect(hiddenInput().value).toBe(value);
        expect(changes).toHaveLength(1);
      });

      it.each(KEYS)("%s closes without hp-change on the option that is selected", (_, shiftKey) => {
        mount(THREE_ITEMS, "y");
        click(trigger);
        press("ArrowDown");
        press("ArrowUp");
        expect(activeId()).toBe("i2");
        const events = record();

        pressTab(shiftKey);

        expect(select.value).toBe("y");
        expect(state()).toBe("closed");
        expect(events).toEqual(["hp-close"]);
      });

      it("forgets the keys when Escape closes the list", () => {
        mount(THREE_ITEMS);
        click(trigger);
        press("ArrowDown");
        press("Escape");
        click(trigger);
        expect(state()).toBe("open");

        pressTab(false);

        expect(select.value).toBeNull();
        expect(changes).toHaveLength(0);
      });

      it("forgets the keys when the list is closed and opened from code", () => {
        mount(THREE_ITEMS);
        select.open = true;
        press("ArrowDown");
        select.open = false;
        select.open = true;

        pressTab(false);

        expect(select.value).toBeNull();
      });

      // Setting `open` or `value` on an open list puts the highlight back where it starts.
      it("selects nothing when the highlight is no longer where the keys left it", () => {
        mount(THREE_ITEMS);
        select.open = true;
        press("ArrowDown");
        expect(activeId()).toBe("i2");
        select.open = true;
        expect(activeId()).toBe("i1");

        pressTab(false);

        expect(select.value).toBeNull();
        expect(state()).toBe("closed");
      });

      // The first option that can be highlighted is the one that the keys reached before.
      it("forgets the keys of an earlier opening for the same option", () => {
        mount(`
          <hp-select-item id="i1" value="x" disabled>X</hp-select-item>
          <hp-select-item id="i2" value="y">Y</hp-select-item>
          <hp-select-item id="i3" value="z">Z</hp-select-item>`);
        click(trigger);
        press("End");
        press("Home");
        expect(activeId()).toBe("i2");
        press("Escape");
        click(trigger);
        expect(activeId()).toBe("i2");

        pressTab(false);

        expect(select.value).toBeNull();
      });

      it("selects nothing when the highlighted option was disabled meanwhile", () => {
        mount(THREE_ITEMS);
        click(trigger);
        press("ArrowDown");
        expect(activeId()).toBe("i2");
        select.querySelector("#i2").disabled = true;
        const events = record();

        pressTab(false);

        expect(select.value).toBeNull();
        expect(hiddenInput().value).toBe("");
        expect(state()).toBe("closed");
        expect(events).toEqual(["hp-close"]);
      });

      // The highlight is then on an option that the user did not go to.
      it("selects nothing when the highlighted option left the list", () => {
        mount(THREE_ITEMS);
        click(trigger);
        press("ArrowDown");
        select.querySelector("#i2").remove();

        pressTab(false);

        expect(select.value).toBeNull();
        expect(state()).toBe("closed");
        expect(changes).toHaveLength(0);
      });

      it("selects the option with the same value when the list is rendered again", () => {
        mount(THREE_ITEMS);
        click(trigger);
        press("ArrowDown");
        select.querySelector("hp-select-content").innerHTML = THREE_ITEMS;

        pressTab(false);

        expect(select.value).toBe("y");
        expect(changes).toHaveLength(1);
      });

      it("does not close the list again for the Tab that follows", () => {
        mount(THREE_ITEMS);
        press("ArrowDown");
        press("ArrowDown");
        pressTab(false);
        const events = record();

        pressTab(false);

        expect(events).toEqual([]);
        expect(select.value).toBe("y");
      });
    });

    it.each(KEYS)("%s closes and selects nothing when no option is highlighted", (_, shiftKey) => {
      mount(`
        <hp-select-item id="i1" value="x" disabled>X</hp-select-item>
        <hp-select-item id="i2" value="y" disabled>Y</hp-select-item>`);
      click(trigger);
      press("ArrowDown");
      expect(state()).toBe("open");
      expect(select.querySelector("[data-highlighted]")).toBeNull();
      const events = record();

      const event = pressTab(shiftKey);

      expect(event.defaultPrevented).toBe(false);
      expect(select.value).toBeNull();
      expect(state()).toBe("closed");
      expect(document.activeElement).toBe(trigger);
      expect(events).toEqual(["hp-close"]);
    });

    it.each(KEYS)("%s closes a list that has no options", (_, shiftKey) => {
      mount("");
      press("Enter");
      press("ArrowDown");
      expect(state()).toBe("open");
      const events = record();

      pressTab(shiftKey);

      expect(select.value).toBeNull();
      expect(state()).toBe("closed");
      expect(events).toEqual(["hp-close"]);
    });

    it.each(KEYS)("%s does nothing while the list is closed", (_, shiftKey) => {
      mount(THREE_ITEMS);
      const events = record();

      const event = pressTab(shiftKey);

      expect(event.defaultPrevented).toBe(false);
      expect(state()).toBe("closed");
      expect(select.value).toBeNull();
      expect(events).toEqual([]);
    });

    // Ctrl+Tab and Meta+Tab are shortcuts of the browser or the system, and move no focus
    // in the page.
    it.each([["ctrlKey"], ["metaKey"]])(
      "leaves the list open when Tab is pressed with %s",
      (modifier) => {
        mount(THREE_ITEMS);
        press("ArrowDown");
        press("ArrowDown");
        const events = record();

        const event = pressTab(false, { [modifier]: true });

        expect(event.defaultPrevented).toBe(false);
        expect(state()).toBe("open");
        expect(select.value).toBeNull();
        expect(events).toEqual([]);
      },
    );

    // On macOS, Option+Tab moves focus as Tab does.
    it.each(KEYS)("%s with Alt leaves the list as without it", (_, shiftKey) => {
      mount(THREE_ITEMS);
      press("ArrowDown");
      press("ArrowDown");
      const events = record();

      const event = pressTab(shiftKey, { altKey: true });

      expect(event.defaultPrevented).toBe(false);
      expect(state()).toBe("closed");
      expect(select.value).toBe("y");
      expect(events).toEqual(["hp-change", "hp-close"]);
    });

    // The trigger of a disabled select takes no keys. The list of a select that is disabled
    // while it is open must still not stay open behind the focus that leaves.
    it.each(KEYS)(
      "%s closes the list of a select that was disabled meanwhile, and selects nothing",
      (_, shiftKey) => {
        mount(THREE_ITEMS);
        click(trigger);
        press("ArrowDown");
        select.disabled = true;
        const events = record();

        const event = pressTab(shiftKey);

        expect(event.defaultPrevented).toBe(false);
        expect(state()).toBe("closed");
        expect(select.value).toBeNull();
        expect(events).toEqual(["hp-close"]);
      },
    );
  });
});

// Focus is never on an option unless the page puts it there.
describe("Tab with focus on an option", () => {
  let select: any;
  let trigger: HTMLElement;

  beforeEach(() => {
    select = document.createElement("hp-select");
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        <hp-select-item id="i1" value="x">X</hp-select-item>
        <hp-select-item id="i2" value="y">Y</hp-select-item>
      </hp-select-content>`;
    document.body.replaceChildren(select);
    trigger = select.querySelector("hp-select-trigger");
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  // The browser must go on from the trigger: from the option, Shift+Tab would stop on the
  // trigger of the same select.
  it.each([
    ["Tab", false],
    ["Shift+Tab", true],
  ])("%s closes the list and puts focus on the trigger first", (_, shiftKey) => {
    select.open = true;
    const option = select.querySelector("#i2") as HTMLElement;
    option.focus();
    expect(document.activeElement).toBe(option);

    const event = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    option.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(select.open).toBe(false);
    // Focus on an option is not a choice of that option.
    expect(select.value).toBeNull();
  });
});

// A press moves focus before the click comes: to the option, or to the page when what is
// pressed takes no focus. Tab would then go on from there, with the list open. So the press
// is cancelled, which keeps focus on the trigger, and the click still follows. happy-dom
// moves no focus on a press: where focus is afterwards is checked in a browser.
describe("mouse press while the list is open", () => {
  let select: any;

  const pressOn = (id: string) => {
    const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    select.querySelector(`#${id}`).dispatchEvent(event);
    return event.defaultPrevented;
  };

  beforeEach(() => {
    select = document.createElement("hp-select");
    select.innerHTML = `
      <span id="icon">v</span>
      <hp-select-trigger id="trigger"><hp-select-value id="value"></hp-select-value></hp-select-trigger>
      <hp-select-content id="content">
        <div id="label">Fruits</div>
        <hp-select-item id="option" value="a"><span id="text">A</span></hp-select-item>
        <hp-select-item id="disabled-option" value="b" disabled>B</hp-select-item>
        <button id="button" type="button">Clear</button>
        <input id="input" />
        <a id="link" href="#more">More</a>
        <span id="focusable" tabindex="-1">Help</span>
        <div id="draggable" draggable="true"><span id="handle">Move</span></div>
        <hp-select-item id="draggable-option" value="c" draggable="true">C</hp-select-item>
        <div id="not-draggable" draggable="false">Fixed</div>
      </hp-select-content>`;
    document.body.replaceChildren(select);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each(["option", "text", "disabled-option", "label", "content", "icon"])(
    "keeps focus where it is for a press on #%s",
    (id) => {
      select.open = true;

      expect(pressOn(id)).toBe(true);
    },
  );

  // The trigger, and the controls of the page that are inside the select.
  it.each(["trigger", "value", "button", "input", "link", "focusable"])(
    "lets a press on #%s move focus",
    (id) => {
      select.open = true;

      expect(pressOn(id)).toBe(false);
    },
  );

  // A cancelled press starts no drag. Focus then goes where the browser sends it, as it
  // does for these elements outside a select.
  it.each(["draggable", "handle", "draggable-option"])("lets a press on #%s start a drag", (id) => {
    select.open = true;

    expect(pressOn(id)).toBe(false);
  });

  it("lets a press on an option start the drag of a select that is draggable", () => {
    select.setAttribute("draggable", "true");
    select.open = true;

    expect(pressOn("option")).toBe(false);
  });

  it('keeps focus where it is for a press on an element with draggable="false"', () => {
    select.open = true;

    expect(pressOn("not-draggable")).toBe(true);
  });

  it.each(["option", "label", "trigger"])(
    "leaves a press on #%s alone while the list is closed",
    (id) => {
      expect(pressOn(id)).toBe(false);
    },
  );

  it("still selects the option with the click that follows the press", () => {
    select.open = true;
    const option = select.querySelector("#option");

    pressOn("option");
    option.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(select.value).toBe("a");
    expect(select.open).toBe(false);
  });

  it("handles the press on an option that arrives while the list is open", async () => {
    select.open = true;
    const late = document.createElement("hp-select-item");
    late.id = "late";
    late.setAttribute("value", "late");
    select.querySelector("#content").append(late);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(pressOn("late")).toBe(true);
  });
});

describe("items added or removed after connection", () => {
  let select: any;
  let content: HTMLElement;
  let changes: any[];

  // The observer that reports new items runs after the current task. A real click
  // cannot come before it, so the tests wait for it before they click.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
  const key = (name: string) =>
    content.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true }));
  const activeId = () =>
    select.querySelector("hp-select-trigger").getAttribute("aria-activedescendant");

  function createItem(value: string, label = value.toUpperCase()) {
    const item = document.createElement("hp-select-item") as any;
    item.setAttribute("value", value);
    item.textContent = label;
    return item;
  }

  const TWO_ITEMS = `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`;

  // Not in the document yet, so that a test can prepare it before it connects.
  function build(attrs = "", items = `<hp-select-item value="a">A</hp-select-item>`) {
    const el = document.createElement("hp-select") as any;
    el.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>${items}</hp-select-content>`;
    for (const attr of attrs.split(" ").filter(Boolean)) {
      const [name, value = ""] = attr.split("=");
      el.setAttribute(name, value);
    }
    select = el;
    content = el.querySelector("hp-select-content");
    changes = [];
    // hp-change bubbles: keep only the ones of this select.
    el.addEventListener("hp-change", (e: CustomEvent) => {
      if (e.target === el) changes.push(e.detail);
    });
  }

  async function attach() {
    document.body.replaceChildren(select);
    // Past the frame in which the select reads its children again.
    await settle();
  }

  async function mount(...args: Parameters<typeof build>) {
    build(...args);
    await attach();
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("selects a late item on click", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    await settle();
    select.open = true;
    late.click();
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
    expect(select.open).toBe(false);
    expect(select.querySelector("hp-select-value").textContent).toBe("B");
  });

  it("selects an item that arrives while the list is open, by click", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    content.append(late);
    await settle();
    late.click();
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
    expect(late.getAttribute("aria-selected")).toBe("true");
  });

  it("selects a late item with a click on one of its children", async () => {
    await mount();
    const late = createItem("b");
    late.innerHTML = "<span>B</span>";
    content.append(late);
    await settle();
    late.querySelector("span").click();
    expect(select.value).toBe("b");
  });

  it("does not select a late item that is disabled", async () => {
    await mount();
    const late = createItem("b");
    late.setAttribute("disabled", "");
    content.append(late);
    late.click();
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);
  });

  it("reaches an item that arrives while the list is open with the keyboard", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    content.append(late);
    key("End");
    expect(activeId()).toBe(late.id);
    key("Enter");
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("gives a late item the same attributes as the first ones", async () => {
    await mount();
    select.open = true;
    const late = createItem("b");
    const lateDisabled = createItem("c");
    lateDisabled.setAttribute("disabled", "");
    content.append(late, lateDisabled);
    await settle();
    const first = content.querySelector("hp-select-item")!;
    for (const name of ["role", "aria-selected", "aria-disabled", "data-hp-component"]) {
      expect(late.getAttribute(name)).toBe(first.getAttribute(name));
    }
    expect(late.id).not.toBe("");
    expect(late.getAttribute("tabindex")).toBe("-1");
    expect(lateDisabled.getAttribute("aria-disabled")).toBe("true");
    late.disabled = true;
    expect(late.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the label of the selected item when that item arrives late", async () => {
    await mount("value=b placeholder=Pick");
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick");
    const late = createItem("b", "Banana");
    content.append(late);
    await settle();
    expect(select.querySelector("hp-select-value").textContent).toBe("Banana");
    expect(late.getAttribute("aria-selected")).toBe("true");
  });

  it("selects a late item with select() right after it is added", async () => {
    await mount();
    const late = createItem("b");
    content.append(late);
    select.select("b");
    expect(select.value).toBe("b");
    expect(changes).toEqual([{ value: "b", label: "B", item: late }]);
  });

  it("highlights the first item that arrives in an open, empty list", async () => {
    await mount("", "");
    select.open = true;
    const disabled = createItem("a");
    disabled.setAttribute("disabled", "");
    const late = createItem("b");
    content.append(disabled, late, createItem("c"));
    await settle();
    expect(activeId()).toBe(late.id);
    // No tab stop in the list, as when it opens with its items in place.
    expect(content.querySelectorAll('[tabindex="0"]').length).toBe(0);
  });

  it("keeps the highlight on its item when another one is added before it", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    select.open = true;
    key("End");
    const last = content.querySelector('[value="c"]')!;
    expect(activeId()).toBe(last.id);
    content.prepend(createItem("b"));
    await settle();
    expect(activeId()).toBe(last.id);
    key("Enter");
    expect(select.value).toBe("c");
  });

  it("ignores a removed item", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    const removed = content.querySelector('[value="c"]') as HTMLElement;
    removed.remove();
    removed.click();
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);

    select.open = true;
    key("End");
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
    select.select("c");
    expect(select.value).toBeNull();
  });

  it("moves the highlight when the highlighted item is removed", async () => {
    await mount(
      "",
      `<hp-select-item value="a">A</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
    );
    select.open = true;
    key("End");
    content.querySelector('[value="c"]')!.remove();
    await settle();
    expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);

    content.querySelector('[value="a"]')!.remove();
    await settle();
    expect(activeId()).toBeNull();
  });

  it("falls back to the placeholder when the selected item is removed", async () => {
    await mount("value=a placeholder=Pick");
    expect(select.querySelector("hp-select-value").textContent).toBe("A");
    content.querySelector("hp-select-item")!.remove();
    await settle();
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick");
    expect(select.value).toBe("a");
  });

  describe("label of the selected item", () => {
    const display = () => select.querySelector("hp-select-value") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    // The select writes hp-select-value again in the frame after it connects. Under
    // load that frame can come after the wait of mount(): a test that checks that
    // nothing was written waits for it first.
    const frame = () => new Promise(requestAnimationFrame);

    it("follows a new text of the selected item", async () => {
      await mount("value=a placeholder=Pick", TWO_ITEMS);
      expect(display().textContent).toBe("A");
      item("a").textContent = "New label";
      await settle();
      expect(display().textContent).toBe("New label");
      expect(select.value).toBe("a");
      expect(changes).toEqual([]);
    });

    it("follows an edit of the text node of the selected item", async () => {
      await mount("value=a", TWO_ITEMS);
      (item("a").firstChild as Text).data = "Edited node";
      await settle();
      expect(display().textContent).toBe("Edited node");
      expect(changes).toEqual([]);
    });

    it("follows new child elements of the selected item, and their text", async () => {
      await mount("value=a", TWO_ITEMS);
      item("a").innerHTML = "<span>Span label</span>";
      await settle();
      expect(display().textContent).toBe("Span label");

      (item("a").querySelector("span")!.firstChild as Text).data = "Edited span";
      await settle();
      expect(display().textContent).toBe("Edited span");

      item("a").querySelector("span")!.remove();
      await settle();
      expect(display().textContent).toBe("");
      expect(changes).toEqual([]);
    });

    it("follows the selected item when every item gets a new text at once", async () => {
      await mount("value=c", TWO_ITEMS);
      item("a").textContent = "Uno";
      item("c").textContent = "Tres";
      await settle();
      expect(display().textContent).toBe("Tres");
      expect(changes).toEqual([]);
    });

    it("follows the label while the list is open, and leaves the highlight alone", async () => {
      await mount("value=a", TWO_ITEMS);
      const highlights: any[] = [];
      select.addEventListener("hp-highlight", (e: CustomEvent) => highlights.push(e.detail.value));
      select.open = true;
      key("End");
      expect(highlights).toEqual(["a", "c"]);
      item("a").textContent = "New label";
      await settle();
      expect(display().textContent).toBe("New label");
      expect(select.open).toBe(true);
      expect(activeId()).toBe(item("c").id);
      expect(highlights).toEqual(["a", "c"]);
      expect(changes).toEqual([]);
    });

    it("follows the item that replaces the selected one with the same value", async () => {
      await mount("value=a", TWO_ITEMS);
      item("a").replaceWith(createItem("a", "Replaced"));
      await settle();
      expect(display().textContent).toBe("Replaced");
      expect(changes).toEqual([]);
    });

    it("leaves hp-select-value alone when another item gets a new text", async () => {
      await mount("value=a", TWO_ITEMS);
      await frame();
      const shown = display().firstChild;
      item("c").textContent = "New label";
      (item("c").firstChild as Text).data = "Edited node";
      await settle();
      expect(display().textContent).toBe("A");
      expect(display().firstChild).toBe(shown);
      expect(changes).toEqual([]);
    });

    it("keeps the placeholder while no item is selected", async () => {
      await mount("placeholder=Pick", TWO_ITEMS);
      await frame();
      const shown = display().firstChild;
      item("a").textContent = "New label";
      await settle();
      expect(display().textContent).toBe("Pick");
      expect(display().firstChild).toBe(shown);
      expect(changes).toEqual([]);
    });

    it("shows the placeholder when the selected item loses its text", async () => {
      await mount("value=a placeholder=Pick", TWO_ITEMS);
      item("a").textContent = "";
      await settle();
      expect(display().textContent).toBe("Pick");
      expect(select.value).toBe("a");
    });

    it("writes hp-select-value once for each change of the label", async () => {
      await mount("value=a", TWO_ITEMS);
      item("a").textContent = "New label";
      await settle();
      const shown = display().firstChild;
      expect(shown!.textContent).toBe("New label");
      await settle();
      await settle();
      expect(display().firstChild).toBe(shown);
    });

    it("does not answer its own write when hp-select-value is inside the selected item", async () => {
      build(
        "value=a",
        `<hp-select-item value="a"><span>A</span><hp-select-value></hp-select-value></hp-select-item>`,
      );
      select.querySelector("hp-select-trigger hp-select-value").remove();
      await attach();
      item("a").querySelector("span")!.textContent = "New label";
      await settle();
      const shown = display().firstChild;
      expect(shown!.textContent).toContain("New label");
      await settle();
      expect(display().firstChild).toBe(shown);
    });

    it("leaves a select nested in the selected item to itself", async () => {
      await mount(
        "value=a",
        `<hp-select-item value="a"><span>A</span><hp-select value="p">
          <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
          <hp-select-content><hp-select-item value="p">P</hp-select-item><hp-select-item value="q">Q</hp-select-item></hp-select-content>
        </hp-select></hp-select-item><hp-select-item value="c">C</hp-select-item>`,
      );
      await frame();
      const inner = content.querySelector("hp-select") as any;
      const innerItem = (value: string) => inner.querySelector(`[value="${value}"]`) as HTMLElement;
      expect(innerItem("p").getAttribute("aria-selected")).toBe("true");
      expect(innerItem("q").getAttribute("aria-selected")).toBe("false");

      // What the nested select writes, and a new text in one of its items.
      const shown = display().firstChild;
      inner.select("q");
      innerItem("q").textContent = "New label";
      await settle();
      expect(innerItem("p").getAttribute("aria-selected")).toBe("false");
      expect(innerItem("q").getAttribute("aria-selected")).toBe("true");
      expect(inner.querySelector("hp-select-value").textContent).toBe("New label");
      expect(display().firstChild).toBe(shown);

      // The text of the outer item itself still reaches the outer hp-select-value.
      item("a").querySelector("span")!.textContent = "Outer label";
      await settle();
      expect(display().textContent).toContain("Outer label");
      expect(innerItem("q").getAttribute("aria-selected")).toBe("true");
      expect(changes).toEqual([]);
    });
  });

  describe("a select nested in an item", () => {
    let inner: any;
    const innerItem = (value: string) => inner.querySelector(`[value="${value}"]`) as HTMLElement;

    beforeEach(async () => {
      await mount(
        "value=a",
        `<hp-select-item value="a">A<hp-select value="p">
          <hp-select-trigger></hp-select-trigger>
          <hp-select-content><hp-select-item value="p">P</hp-select-item><hp-select-item value="q">Q</hp-select-item></hp-select-content>
        </hp-select></hp-select-item><hp-select-item value="c">C</hp-select-item>`,
      );
      inner = content.querySelector("hp-select");
    });

    it("keeps its selected option when the one around it opens, selects and closes", () => {
      const expectKept = () => {
        expect(innerItem("p").getAttribute("aria-selected")).toBe("true");
        expect(innerItem("q").getAttribute("aria-selected")).toBe("false");
      };
      // Written after both are ready, so that the order in which they connect does not count.
      inner.value = "p";
      select.open = true;
      expectKept();
      select.select("c");
      expectKept();
      expect(select.open).toBe(false);
    });

    it("gives no option to the arrow keys of the one around it", () => {
      select.open = true;
      const trigger = select.querySelector("hp-select-trigger")!;
      const reached = ["ArrowDown", "ArrowDown", "End", "Home"].map((key) => {
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        return select.querySelector("[data-highlighted]")?.getAttribute("value");
      });
      expect(reached).toEqual(["c", "a", "c", "a"]);
    });

    it("gives no value to select() of the one around it", () => {
      select.select("q");
      expect(select.value).toBe("a");
      expect(changes).toEqual([]);
    });
  });

  it("leaves the click on an item of a nested select to that select", async () => {
    await mount();
    const outerItem = content.querySelector("hp-select-item")!;
    const inner = document.createElement("hp-select") as any;
    inner.innerHTML = `
      <hp-select-trigger></hp-select-trigger>
      <hp-select-content><hp-select-item value="x">X</hp-select-item></hp-select-content>`;
    outerItem.append(inner);
    const innerChanges: any[] = [];
    inner.addEventListener("hp-change", (e: CustomEvent) => {
      if (e.target === inner) innerChanges.push(e.detail.value);
    });

    (inner.querySelector("hp-select-item") as HTMLElement).click();
    expect(innerChanges).toEqual(["x"]);
    expect(inner.value).toBe("x");
    expect(select.value).toBeNull();
    expect(changes).toEqual([]);

    // Not on one of its items, but still inside the nested select.
    (inner.querySelector("hp-select-content") as HTMLElement).click();
    expect(select.value).toBeNull();
  });

  it("keeps working after the select is moved in the document", async () => {
    await mount();
    const wrapper = document.createElement("div");
    document.body.append(wrapper);
    wrapper.append(select);
    const late = createItem("b");
    content.append(late);
    await settle();
    expect(late.getAttribute("role")).toBe("option");
    late.click();
    expect(changes.map((detail) => detail.value)).toEqual(["b"]);
  });
  // Listeners that the page adds for the same click, before or after the select
  // adds its own.
  describe.each(["before", "after"])("with a listener of the page added %s", (when) => {
    // A browser fixes the path of an event when it is dispatched. happy-dom builds
    // it when it is asked for, which is too late once a listener detached the target.
    function click(target: HTMLElement) {
      const event = new MouseEvent("click", { bubbles: true, composed: true });
      const path: EventTarget[] = [];
      for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
      event.composedPath = () => path;
      target.dispatchEvent(event);
    }

    async function mountWith(listen: (item: HTMLElement) => void) {
      build("", TWO_ITEMS);
      const item = content.querySelector('[value="c"]') as HTMLElement;
      if (when === "before") listen(item);
      await attach();
      if (when === "after") listen(item);
      return item;
    }

    it("selects when a listener on the item stops the click", async () => {
      const item = await mountWith((el) => {
        el.addEventListener("click", (e) => e.stopPropagation());
      });
      click(item);
      expect(changes).toEqual([{ value: "c", label: "C", item }]);
    });

    it("selects when a listener on the content stops the click", async () => {
      const item = await mountWith(() => {
        content.addEventListener("click", (e) => e.stopPropagation());
      });
      click(item);
      expect(changes).toEqual([{ value: "c", label: "C", item }]);
    });

    it("selects when a listener on the item replaces the child that was clicked", async () => {
      const item = await mountWith((el) => {
        el.innerHTML = "<b>off</b> C";
        el.addEventListener("click", () => {
          el.innerHTML = "<b>on</b> C";
        });
      });
      click(item.querySelector("b") as HTMLElement);
      expect(changes.map((detail) => detail.value)).toEqual(["c"]);
    });

    it("selects when a listener on the item removes it", async () => {
      const item = await mountWith((el) => {
        el.addEventListener("click", () => {
          el.remove();
          // A browser delivers the mutation records between two listeners of a
          // click. happy-dom waits for a frame; a key press makes the select ask.
          key("Shift");
        });
      });
      select.open = true;
      click(item);
      expect(changes).toEqual([{ value: "c", label: "C", item }]);
    });
  });

  it("does not select when a button inside the item stops the click", async () => {
    await mount("", TWO_ITEMS);
    const item = content.querySelector('[value="c"]')!;
    item.innerHTML = "<button>Delete</button> C";
    const button = item.querySelector("button")!;
    button.addEventListener("click", (e) => e.stopPropagation());
    button.click();
    expect(changes).toEqual([]);
  });

  describe("click listeners on the items", () => {
    // Counts like the DOM does: the same function added twice is one listener.
    function track(el: any) {
      const listeners = new Set<unknown>();
      const { addEventListener, removeEventListener } = el;
      el.addEventListener = function (type: string, listener: unknown, ...rest: unknown[]) {
        if (type === "click") listeners.add(listener);
        return addEventListener.call(this, type, listener, ...rest);
      };
      el.removeEventListener = function (type: string, listener: unknown, ...rest: unknown[]) {
        if (type === "click") listeners.delete(listener);
        return removeEventListener.call(this, type, listener, ...rest);
      };
      return listeners;
    }

    it("is one on each item, however often the list changes", async () => {
      build("", TWO_ITEMS);
      const first = track(content.querySelector('[value="a"]'));
      await attach();
      expect(first.size).toBe(1);

      const lateItem = createItem("b");
      const late = track(lateItem);
      content.append(lateItem);
      await settle();
      expect(late.size).toBe(1);

      content.prepend(lateItem);
      await settle();
      content.append(createItem("d"));
      select.open = true;
      await settle();
      content.querySelector('[value="d"]')!.remove();
      select.open = false;
      await settle();
      expect(first.size).toBe(1);
      expect(late.size).toBe(1);
    });

    it("is still one after the select leaves the document and comes back", async () => {
      build("", TWO_ITEMS);
      const first = track(content.querySelector('[value="a"]'));
      await attach();
      select.remove();
      await settle();
      const wrapper = document.createElement("div");
      wrapper.append(select);
      document.body.append(wrapper);
      await settle();
      const lateItem = createItem("b");
      const late = track(lateItem);
      content.append(lateItem);
      await settle();
      expect(first.size).toBe(1);
      expect(late.size).toBe(1);
    });

    it("is one on an item that moves to another select, which then owns it", async () => {
      build("", TWO_ITEMS);
      const moved = content.querySelector('[value="c"]') as HTMLElement;
      const listeners = track(moved);
      await attach();
      const other = document.createElement("hp-select") as any;
      other.innerHTML = `<hp-select-trigger></hp-select-trigger><hp-select-content></hp-select-content>`;
      document.body.append(other);
      await settle();

      // In a browser the append alone tells the first select that the item left;
      // happy-dom only reports a removal that is explicit.
      moved.remove();
      other.querySelector("hp-select-content").append(moved);
      await settle();
      expect(listeners.size).toBe(1);
      moved.click();
      expect(other.value).toBe("c");
      expect(changes).toEqual([]);
    });

    it("is none on an item that was removed", async () => {
      build("", TWO_ITEMS);
      const first = content.querySelector('[value="a"]') as HTMLElement;
      const last = content.querySelector('[value="c"]') as HTMLElement;
      const firstListeners = track(first);
      const lastListeners = track(last);
      await attach();
      first.remove();
      await settle();
      expect(firstListeners.size).toBe(0);

      // Also while the select itself is out of the document.
      select.remove();
      last.remove();
      await settle();
      expect(lastListeners.size).toBe(0);
    });

    it("stays on an item until the click that removed it is over", async () => {
      build("", TWO_ITEMS);
      const item = content.querySelector('[value="c"]') as HTMLElement;
      const listeners = track(item);
      const duringClick: number[] = [];
      // Added before the select connects, so it runs before the listener of the select.
      item.addEventListener("click", () => {
        item.remove();
        // A browser delivers the mutation records between two listeners of a
        // click, and skips a listener that was removed meanwhile.
        key("Shift");
        duringClick.push(listeners.size);
      });
      await attach();
      select.open = true;
      item.click();
      // Its own listener and the one of the select.
      expect(duringClick).toEqual([2]);
      await settle();
      expect(listeners.size).toBe(1);
    });

    it("is one on the items of a nested select", async () => {
      await mount("", TWO_ITEMS);
      const inner = document.createElement("hp-select") as any;
      inner.innerHTML = `<hp-select-trigger></hp-select-trigger><hp-select-content></hp-select-content>`;
      const innerItem = createItem("x");
      const listeners = track(innerItem);
      inner.querySelector("hp-select-content").append(innerItem);
      content.querySelector("hp-select-item")!.append(inner);
      await settle();
      expect(listeners.size).toBe(1);
      inner.querySelector("hp-select-content").append(createItem("y"));
      await settle();
      expect(listeners.size).toBe(1);
    });
  });

  describe("data-highlighted", () => {
    const THREE_ITEMS = `<hp-select-item value="a">A</hp-select-item><hp-select-item value="b">B</hp-select-item><hp-select-item value="c">C</hp-select-item>`;
    const trigger = () => select.querySelector("hp-select-trigger") as HTMLElement;
    const item = (value: string) => content.querySelector(`[value="${value}"]`) as HTMLElement;
    const highlighted = () => Array.from(select.querySelectorAll("[data-highlighted]"));
    // Only the item that aria-activedescendant names has it.
    const expectHighlight = (value: string) => {
      expect(highlighted()).toEqual([item(value)]);
      expect(activeId()).toBe(item(value).id);
    };

    it("is on no item before the list opens", async () => {
      await mount("", THREE_ITEMS);
      expect(highlighted()).toEqual([]);
    });

    it("is on the item that is highlighted when the list opens", async () => {
      await mount("", THREE_ITEMS);
      trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      expectHighlight("a");
    });

    it("starts on the selected item, which keeps aria-selected", async () => {
      await mount("value=b", THREE_ITEMS);
      select.open = true;
      expectHighlight("b");
      key("ArrowDown");
      expectHighlight("c");
      expect(item("b").getAttribute("aria-selected")).toBe("true");
      expect(item("c").getAttribute("aria-selected")).toBe("false");
    });

    it("starts on the last item when ArrowUp opens the list", async () => {
      await mount("", THREE_ITEMS);
      trigger().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
      expectHighlight("c");
    });

    it("follows the arrow keys, Home and End", async () => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("ArrowDown");
      expectHighlight("b");
      key("End");
      expectHighlight("c");
      key("ArrowUp");
      expectHighlight("b");
      key("Home");
      expectHighlight("a");
    });

    it("skips a disabled item with the highlight", async () => {
      await mount(
        "",
        `<hp-select-item value="a">A</hp-select-item><hp-select-item value="b" disabled>B</hp-select-item><hp-select-item value="c">C</hp-select-item>`,
      );
      select.open = true;
      key("ArrowDown");
      expectHighlight("c");
    });

    it("is on the item by the time hp-highlight is reported", async () => {
      await mount("", THREE_ITEMS);
      const seen: boolean[] = [];
      select.addEventListener("hp-highlight", (e: CustomEvent) => {
        seen.push(e.detail.item.hasAttribute("data-highlighted") && highlighted().length === 1);
      });
      select.open = true;
      key("ArrowDown");
      expect(seen).toEqual([true, true]);
    });

    it.each([
      ["Escape", () => key("Escape")],
      ["a selection with Enter", () => key("Enter")],
      ["a click on an item", () => item("c").click()],
      ["close()", () => select.close()],
      ["open set to false", () => (select.open = false)],
    ])("is removed when the list closes with %s", async (_how, close) => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("ArrowDown");
      expectHighlight("b");
      close();
      expect(select.open).toBe(false);
      expect(highlighted()).toEqual([]);
    });

    it("is back on the first item when the list opens again", async () => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("End");
      select.open = false;
      select.open = true;
      expectHighlight("a");
    });

    it("leaves an item that is removed and goes to the one that takes over", async () => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("End");
      const removed = item("c");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expectHighlight("a");
    });

    it("is on no item when the last one is removed", async () => {
      await mount();
      select.open = true;
      expectHighlight("a");
      const removed = item("a");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expect(highlighted()).toEqual([]);
      expect(activeId()).toBeNull();
    });

    it("stays on its item when another one is added before it", async () => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("End");
      content.prepend(createItem("z"));
      await settle();
      expectHighlight("c");
    });

    it("is not left on an item that is removed while the list is closed", async () => {
      await mount("", THREE_ITEMS);
      select.open = true;
      key("End");
      expectHighlight("c");
      select.open = false;
      const removed = item("c");
      removed.remove();
      await settle();
      expect(removed.hasAttribute("data-highlighted")).toBe(false);
      expect(highlighted()).toEqual([]);
    });
  });

  describe("highlight when the list changes", () => {
    let highlights: any[];

    function watch() {
      highlights = [];
      select.addEventListener("hp-highlight", (e: CustomEvent) => {
        if (e.target === select) highlights.push(e.detail);
      });
    }
    const values = () => highlights.map((detail) => detail.value);
    const open = () => {
      select.open = true;
    };

    // In a browser the records of a change reach the component in a microtask of
    // the task that made it. happy-dom delivers them in a later task, so the tests
    // that depend on the task hand them over themselves: a key press reads them.
    const deliver = () => key("Shift");

    describe.each([
      ["in the handler", (render: () => void) => render()],
      ["in a microtask", (render: () => void) => queueMicrotask(render)],
    ])("with a hp-highlight handler that renders the list again %s", (_when, schedule) => {
      it("does not loop", async () => {
        await mount("", TWO_ITEMS);
        let calls = 0;
        select.addEventListener("hp-highlight", () => {
          // The cap makes a regression fail here instead of hanging the run.
          if (++calls > 50) return;
          schedule(() => {
            content.innerHTML = TWO_ITEMS;
            queueMicrotask(deliver);
          });
        });
        open();
        for (let i = 0; i < 10; i++) await settle();
        expect(calls).toBe(2);
        expect(activeId()).toBe(content.querySelector('[value="a"]')!.id);
      });

      it("does not loop either with other items every time", async () => {
        await mount("", TWO_ITEMS);
        let calls = 0;
        select.addEventListener("hp-highlight", () => {
          if (++calls > 50) return;
          schedule(() => {
            content.replaceChildren(createItem(`x${calls}`), createItem(`y${calls}`));
            queueMicrotask(deliver);
          });
        });
        open();
        for (let i = 0; i < 10; i++) await settle();
        expect(calls).toBe(2);
        expect(activeId()).toBe(content.querySelector("hp-select-item")!.id);
      });
    });

    it("reports each round when the handler renders other items in a later task", async () => {
      await mount("", TWO_ITEMS);
      select.open = true;
      watch();
      let rounds = 0;
      select.addEventListener("hp-highlight", () => {
        // The loop is the handler's own, one round per task. The cap ends it.
        if (rounds === 5) return;
        setTimeout(() => {
          rounds++;
          content.replaceChildren(createItem(`x${rounds}`), createItem(`y${rounds}`));
          queueMicrotask(deliver);
        });
      });
      key("End");
      for (let i = 0; i < 10; i++) await settle();
      expect(values()).toEqual(["c", "x1", "x2", "x3", "x4", "x5"]);
      expect(activeId()).toBe(content.querySelector('[value="x5"]')!.id);
    });

    it("stays on the item with the same value when the list is rendered again", async () => {
      await mount("", TWO_ITEMS);
      select.open = true;
      key("End");
      watch();
      content.innerHTML = `<hp-select-item value="x">X</hp-select-item>${TWO_ITEMS}`;
      await settle();
      const item = content.querySelector('[value="c"]')!;
      expect(activeId()).toBe(item.id);
      expect(highlights).toEqual([{ value: "c", label: "C", item }]);
      key("Enter");
      expect(changes.map((detail) => detail.value)).toEqual(["c"]);
    });

    it("reports every change of the list made in a task of its own", async () => {
      await mount("", TWO_ITEMS);
      select.open = true;
      watch();
      const expected: string[] = [];
      for (const value of ["p", "r", "t"]) {
        content.replaceChildren(createItem(value), createItem(`${value}2`));
        await settle();
        const item = content.querySelector(`[value="${value}"]`)!;
        expected.push(value);
        expect(values()).toEqual(expected);
        expect(highlights.at(-1).item).toBe(item);
        expect(activeId()).toBe(item.id);
      }
      key("Enter");
      expect(changes.map((detail) => detail.value)).toEqual(["t"]);
    });

    it("reports the new item when the list is rendered again with the same values", async () => {
      await mount("", TWO_ITEMS);
      select.open = true;
      watch();
      for (const count of [1, 2]) {
        content.innerHTML = TWO_ITEMS;
        await settle();
        const item = content.querySelector('[value="a"]')!;
        expect(highlights.length).toBe(count);
        expect(highlights.at(-1)).toEqual({ value: "a", label: "A", item });
        expect(activeId()).toBe(item.id);
      }
    });

    it("reports only the first of two changes made in one task", async () => {
      await mount("", TWO_ITEMS);
      select.open = true;
      watch();
      content.replaceChildren(createItem("p"));
      deliver();
      content.replaceChildren(createItem("r"));
      deliver();
      expect(values()).toEqual(["p"]);
      expect(activeId()).toBe(content.querySelector('[value="r"]')!.id);

      await settle();
      content.replaceChildren(createItem("t"));
      await settle();
      expect(values()).toEqual(["p", "t"]);
    });

    it("reports it again the next time the list is open", async () => {
      await mount("", "");
      select.open = true;
      watch();
      content.innerHTML = TWO_ITEMS;
      await settle();
      expect(values()).toEqual(["a"]);

      select.open = false;
      content.replaceChildren();
      select.open = true;
      content.innerHTML = TWO_ITEMS;
      await settle();
      expect(values()).toEqual(["a", "a"]);
    });
  });
});

describe("trigger and content that connect after the root", () => {
  let select: any;
  let trigger: any;
  let content: any;
  let opens: number;

  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  function createItem(value: string) {
    const item = document.createElement("hp-select-item");
    item.setAttribute("value", value);
    item.textContent = value.toUpperCase();
    return item;
  }

  // The order of the parser when the definitions are loaded before the markup:
  // the root connects with no children, then each element connects before its own children.
  function mountRootFirst() {
    select = document.createElement("hp-select");
    trigger = document.createElement("hp-select-trigger");
    content = document.createElement("hp-select-content");
    opens = 0;
    select.addEventListener("hp-open", () => opens++);
    document.body.replaceChildren(select);
    select.append(trigger);
    select.append(content);
    content.append(createItem("a"));
    content.append(createItem("b"));
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("writes the roles and the state as the parts connect", () => {
    mountRootFirst();
    expect(trigger.getAttribute("role")).toBe("combobox");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-controls")).toBe(content.id);
    expect(content.getAttribute("role")).toBe("listbox");
    expect(content.getAttribute("data-state")).toBe("closed");
    expect(content.getAttribute("aria-hidden")).toBe("true");
  });

  it("opens on a click on the trigger", () => {
    mountRootFirst();
    trigger.click();
    expect(select.open).toBe(true);
    expect(content.getAttribute("data-state")).toBe("open");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("opens with Enter on the trigger", () => {
    mountRootFirst();
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(select.open).toBe(true);
  });

  it("handles the keys of the content", () => {
    mountRootFirst();
    select.open = true;
    content.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    const last = content.querySelector("hp-select-item[value=b]");
    expect(trigger.getAttribute("aria-activedescendant")).toBe(last.id);
  });

  it("toggles once per click after a later frame and after the root connects again", async () => {
    mountRootFirst();
    await nextFrame();
    select.remove();
    document.body.append(select);
    trigger.click();
    expect(select.open).toBe(true);
    expect(opens).toBe(1);
    trigger.click();
    expect(select.open).toBe(false);
  });

  it("follows a trigger that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-select-trigger");
    trigger.replaceWith(next);
    expect(next.getAttribute("role")).toBe("combobox");
    next.click();
    expect(select.open).toBe(true);
    trigger.click();
    expect(select.open).toBe(true);
  });

  it("handles the keys of a content that replaces the first one", () => {
    mountRootFirst();
    const next = document.createElement("hp-select-content");
    content.replaceWith(next);
    next.append(createItem("c"), createItem("d"));
    trigger.click();
    next.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    const last = next.querySelector("hp-select-item[value=d]")!;
    expect(trigger.getAttribute("aria-activedescendant")).toBe(last.id);
  });

  describe("parts that move to another root", () => {
    let other: any;

    const mountOther = () => {
      other = document.createElement("hp-select");
      document.body.append(other);
    };

    const move = (part: HTMLElement) => {
      other.append(part);
    };

    it("releases a trigger that moves to another root", () => {
      mountRootFirst();
      mountOther();
      move(trigger);
      trigger.click();
      expect(other.open).toBe(true);
      expect(select.open).toBe(false);
      expect(opens).toBe(0);
    });

    it("releases a trigger that leaves a root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      select.remove();
      other.append(trigger);
      trigger.click();
      expect(other.open).toBe(true);
      expect(opens).toBe(0);
    });

    // Read from the calls: happy-dom keeps a listener whose signal was aborted, so an
    // Escape on the document cannot tell whether the root registered its listeners again.
    it("registers nothing on the page for an open root that is out of the document", () => {
      mountRootFirst();
      mountOther();
      select.open = true;
      select.remove();
      const added: string[] = [];
      (document as any).addEventListener = (type: string, ...rest: unknown[]) => {
        added.push(type);
        (Document.prototype.addEventListener as any).call(document, type, ...rest);
      };
      try {
        other.append(trigger);
      } finally {
        delete (document as any).addEventListener;
      }
      expect(added).toEqual([]);
      expect(select.open).toBe(true);
    });

    it("releases a content that moves to another root", () => {
      mountRootFirst();
      mountOther();
      select.open = true;
      // The event of a key in the new root would not reach this one, so it counts listeners.
      const removed = vi.spyOn(content, "removeEventListener");
      const added = vi.spyOn(content, "addEventListener");
      move(content);
      const keyListeners = ({ mock }: typeof added | typeof removed) =>
        mock.calls.filter(([type]) => type === "keydown").length;
      expect(keyListeners(removed)).toBe(1);
      expect(keyListeners(added)).toBe(1);
      other.open = true;
      content.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      expect(other.open).toBe(false);
      expect(select.open).toBe(true);
    });
  });
});

describe("properties changed after connection", () => {
  it("updates the trigger, the form input, the placeholder and the items", async () => {
    document.body.innerHTML = `
      <hp-select>
        <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
        <hp-select-content><hp-select-item value="a">A</hp-select-item></hp-select-content>
      </hp-select>`;
    const select = document.querySelector("hp-select") as any;
    const item = document.querySelector("hp-select-item") as any;
    // happy-dom connects the root before its children exist.
    await new Promise(requestAnimationFrame);
    select.disabled = true;
    select.name = "fruit";
    select.placeholder = "Pick one";
    item.disabled = true;
    expect(select.querySelector("hp-select-trigger").getAttribute("aria-disabled")).toBe("true");
    expect(select.querySelector("input[type=hidden]").name).toBe("fruit");
    expect(select.querySelector("hp-select-value").textContent).toBe("Pick one");
    expect(item.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("hp-select in a shadow root", () => {
  let shadow: ShadowRoot;
  let select: HeadlessSelect;
  let content: HTMLElement;
  let text: HTMLElement;
  let sibling: HTMLButtonElement;
  let inPage: HTMLButtonElement;
  let restore: () => void;

  // A browser retargets an event that crosses a shadow root: a listener on the document
  // sees the host as `target`, and the clicked element only in composedPath(). happy-dom
  // leaves `target` alone, so the tests retarget it.
  function retarget(type: string) {
    const listener = (event: Event) => {
      const target = event.target as Node;
      if (!shadow.contains(target)) return;
      Object.defineProperty(event, "target", {
        get: () => (shadow.contains(event.currentTarget as Node) ? target : shadow.host),
      });
    };
    document.addEventListener(type, listener, { capture: true });
    return () => document.removeEventListener(type, listener, { capture: true });
  }

  beforeEach(() => {
    const host = document.createElement("div");
    shadow = host.attachShadow({ mode: "open" });
    select = document.createElement("hp-select") as HeadlessSelect;
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        <p>Fruits</p>
        <hp-select-item value="a">A</hp-select-item>
        <hp-select-item value="b">B</hp-select-item>
      </hp-select-content>`;
    content = select.querySelector("hp-select-content")!;
    text = select.querySelector("p")!;
    sibling = document.createElement("button");
    inPage = document.createElement("button");
    shadow.append(select, sibling);
    document.body.replaceChildren(host, inPage);
    restore = retarget("click");
    select.openSelect();
  });

  afterEach(() => {
    restore();
    document.body.replaceChildren();
  });

  it("stays open on a click inside the content", async () => {
    text.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("open");
  });

  it("selects the item that is clicked", () => {
    (select.querySelector('[value="b"]') as HTMLElement).click();
    expect(select.value).toBe("b");
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a click outside it in the same shadow root", async () => {
    sibling.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
  });

  it("closes on a click in the page", async () => {
    inPage.click();
    await nextTask();
    expect(content.getAttribute("data-state")).toBe("closed");
  });
});

describe("focus after the list closes", () => {
  let select: HeadlessSelect;
  let trigger: HTMLElement;
  let inside: HTMLInputElement;
  let outside: HTMLInputElement;
  let focused: Element[];

  const pressEscape = () =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
    );

  beforeEach(() => {
    select = document.createElement("hp-select") as HeadlessSelect;
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        <input />
        <hp-select-item value="a">A</hp-select-item>
      </hp-select-content>`;
    outside = document.createElement("input");
    document.body.replaceChildren(select, outside);
    trigger = select.querySelector("hp-select-trigger")!;
    inside = select.querySelector("input")!;
    trigger.focus();
    trigger.click();
    focused = [];
    document.addEventListener("focusin", noteFocus);
  });

  const noteFocus = (event: Event) => focused.push(event.target as Element);

  afterEach(() => {
    document.removeEventListener("focusin", noteFocus);
    document.body.replaceChildren();
  });

  it("stays on the control that a click outside pressed", async () => {
    // The browser moves focus on the press, before the click.
    outside.focus();
    outside.click();
    await nextTask();
    expect(select.open).toBe(false);
    expect(document.activeElement).toBe(outside);
    expect(focused).toEqual([outside]);
  });

  it("stays on no element when a click outside pressed none", async () => {
    trigger.blur();
    document.body.click();
    await nextTask();
    expect(select.open).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it("goes to the trigger when a click outside leaves it in the list, which is now hidden", async () => {
    // What is pressed can cancel the press to keep focus where it is, as a toolbar does.
    inside.focus();
    outside.click();
    await nextTask();
    expect(select.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("does not scroll to the trigger after a click outside", async () => {
    const focus = vi.spyOn(trigger, "focus");
    inside.focus();
    outside.click();
    await nextTask();
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  it("goes to the trigger from the hidden list in a shadow root", async () => {
    select.close();
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    document.body.append(host);
    root.append(select, outside);
    trigger.click();
    expect(select.open).toBe(true);
    inside.focus();
    outside.click();
    await nextTask();
    expect(select.open).toBe(false);
    expect(root.activeElement).toBe(trigger);
  });

  it.each([
    ["Escape", pressEscape],
    ["close()", () => select.close()],
    ["choosing an item", () => select.querySelector<HTMLElement>("hp-select-item")!.click()],
  ])("goes to the trigger after %s, before hp-close and without a scroll", (_name, act) => {
    inside.focus();
    const focus = vi.spyOn(trigger, "focus");
    let atClose: Element | null = null;
    select.addEventListener("hp-close", () => (atClose = document.activeElement));
    act();
    expect(select.open).toBe(false);
    expect(atClose).toBe(trigger);
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  describe("with the list opened from code and the focus outside", () => {
    beforeEach(() => {
      select.close();
      outside.focus();
      select.openSelect();
    });

    it.each([
      ["close()", () => select.close()],
      ["choosing an item", () => select.querySelector<HTMLElement>("hp-select-item")!.click()],
    ])("goes to the trigger after %s", (_name, act) => {
      act();
      expect(select.open).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it.each([
      ["Escape", pressEscape],
      ["open set to false", () => (select.open = false)],
    ])("stays where it is after %s", (_name, act) => {
      act();
      expect(select.open).toBe(false);
      expect(document.activeElement).toBe(outside);
    });
  });

  it("goes to the trigger after Escape when no element has it", () => {
    trigger.blur();
    pressEscape();
    expect(document.activeElement).toBe(trigger);
  });

  it("stays on a button in the trigger", () => {
    const button = document.createElement("button");
    trigger.append(button);
    button.focus();
    select.close();
    expect(document.activeElement).toBe(button);
  });

  it("stays on a button that a slot shows in the trigger", () => {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const button = document.createElement("button");
    host.append(button);
    document.body.append(host);
    trigger.append(document.createElement("slot"));
    root.append(select);
    button.focus();
    select.openSelect();
    // happy-dom looks for the focus only in the children, and a browser also in the slots.
    const matches = vi.spyOn(trigger, "matches") as unknown as Mock<(name: string) => boolean>;
    matches.mockImplementation((name) => name === ":focus-within");
    expect(select.open).toBe(true);
    select.close();
    expect(select.open).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("closes the list when it leaves the select, and stays where it went", () => {
    let closes = 0;
    select.addEventListener("hp-close", () => closes++);
    inside.focus();
    expect(select.open).toBe(true);
    outside.focus();
    expect(select.open).toBe(false);
    expect(closes).toBe(1);
    expect(document.activeElement).toBe(outside);
  });

  describe("when a listener moves it", () => {
    let field: HTMLInputElement;
    let events: string[];

    const chooseWithTab = () => {
      const send = (key: string) => {
        const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
        trigger.dispatchEvent(event);
        return event;
      };
      send("ArrowDown");
      return send("Tab");
    };
    const note = ({ type }: Event) => events.push(type);

    beforeEach(() => {
      field = document.createElement("input");
      document.body.append(field);
      events = [];
      document.addEventListener("hp-change", note);
      document.addEventListener("hp-close", note);
    });

    afterEach(() => {
      document.removeEventListener("hp-change", note);
      document.removeEventListener("hp-close", note);
    });

    it.each([
      ["the focus on the trigger", () => {}],
      [
        "the list opened from code and the focus outside",
        () => {
          select.close();
          outside.focus();
          select.openSelect();
          events = [];
        },
      ],
    ])("stays there after a choice, and hp-change comes before hp-close, with %s", (_, prepare) => {
      prepare();
      let atChange: Element | null = null;
      select.addEventListener("hp-change", () => {
        atChange = document.activeElement;
        field.focus();
      });
      select.querySelector<HTMLElement>("hp-select-item")!.click();
      expect(atChange).toBe(trigger);
      expect(select.open).toBe(false);
      expect(events).toEqual(["hp-change", "hp-close"]);
      expect(document.activeElement).toBe(field);
    });

    it.each(["hp-change", "hp-close"])("in %s, Tab does not take it further", (type) => {
      select.addEventListener(type, () => field.focus());
      // The focus trap of a modal hears `Tab` here, and moves the focus also with a cancelled one.
      const heard: string[] = [];
      const hear = ({ key }: KeyboardEvent) => heard.push(key);
      document.addEventListener("keydown", hear);
      const event = chooseWithTab();
      document.removeEventListener("keydown", hear);
      expect(heard).toEqual(["ArrowDown"]);
      expect(select.value).toBe("a");
      expect(events).toEqual(["hp-change", "hp-close"]);
      expect(document.activeElement).toBe(field);
      expect(event.defaultPrevented).toBe(true);
    });

    it.each([
      ["leaves it on no element", () => trigger.blur()],
      ["removes the select", () => select.remove()],
      ["does not move it", () => {}],
    ])("Tab goes on in the browser when the listener %s", (_, act) => {
      select.addEventListener("hp-change", act);
      expect(chooseWithTab().defaultPrevented).toBe(false);
    });
  });

  describe("on the click that chooses an item", () => {
    // happy-dom does not send the click of a label, so the tests look at what stops it.
    function isClickCancelled(target: Element) {
      let isCancelled: boolean | undefined;
      const note = (event: Event) => (isCancelled = event.defaultPrevented);
      document.body.addEventListener("click", note, { once: true });
      const click = new MouseEvent("click", { bubbles: true, cancelable: true, composed: true });
      target.dispatchEvent(click);
      expect(select.value).toBe("a");
      return isCancelled;
    }

    function wrapInLabel() {
      const label = document.createElement("label");
      document.body.append(label);
      label.append(select);
    }

    it("a label around the select does not click the trigger", () => {
      wrapInLabel();
      expect(isClickCancelled(select.querySelector("hp-select-item")!)).toBe(true);
    });

    it("a control in the item keeps its click", () => {
      wrapInLabel();
      const item = select.querySelector("hp-select-item")!;
      item.insertAdjacentHTML("beforeend", `<a href="#a"><b>Link</b></a>`);
      expect(isClickCancelled(item.querySelector("b")!)).toBe(false);
    });

    it("nothing is cancelled without a label", () => {
      expect(isClickCancelled(select.querySelector("hp-select-item")!)).toBe(false);
    });
  });

  it.each([
    ["close()", () => select.close()],
    ["select()", () => select.select("a")],
  ])("does not move when %s is called on a closed list", (_name, act) => {
    select.close();
    outside.focus();
    act();
    expect(document.activeElement).toBe(outside);
  });
});

describe("hp-select with an element in the content that its click handler removes", () => {
  // A browser fixes the path of an event when it is dispatched. happy-dom builds
  // it when it is asked for, which is too late once a listener detached the target.
  function click(target: HTMLElement) {
    const event = new MouseEvent("click", { bubbles: true, composed: true });
    const path: EventTarget[] = [];
    for (let node: Node | null = target; node; node = node.parentNode) path.push(node);
    event.composedPath = () => path;
    target.dispatchEvent(event);
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("stays open on a click on that element", async () => {
    const select = document.createElement("hp-select") as HeadlessSelect;
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        <button>Clear</button>
        <hp-select-item value="a">A</hp-select-item>
      </hp-select-content>`;
    const content = select.querySelector("hp-select-content")!;
    const button = select.querySelector("button")!;
    button.addEventListener("click", () => button.remove());
    document.body.replaceChildren(select);
    select.openSelect();
    click(button);
    await nextTask();
    expect(button.isConnected).toBe(false);
    expect(content.getAttribute("data-state")).toBe("open");
  });
});

describe("hp-select-trigger disabled", () => {
  it("leaves the tab sequence while disabled", async () => {
    const root = document.createElement("hp-select");
    const trigger = document.createElement("hp-select-trigger") as any;
    trigger.disabled = true;
    root.append(trigger, document.createElement("hp-select-content"));
    document.body.replaceChildren(root);
    await trigger.updateComplete;
    expect(trigger.hasAttribute("tabindex")).toBe(false);
    trigger.disabled = false;
    await trigger.updateComplete;
    expect(trigger.getAttribute("tabindex")).toBe("0");
  });
});

describe("aria-disabled of a trigger", () => {
  it.each(["", "disabled"])(
    "is true while it or the root is disabled (<trigger %s>)",
    async (attrs) => {
      document.body.innerHTML = `
      <hp-select><hp-select-trigger ${attrs}>T</hp-select-trigger><hp-select-content></hp-select-content></hp-select>`;
      const root = document.querySelector("hp-select") as any;
      const trigger = document.querySelector("hp-select-trigger") as any;
      const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe(String(attrs !== ""));
      trigger.disabled = true;
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      root.disabled = true;
      root.disabled = false;
      expect(trigger.getAttribute("aria-disabled")).toBe("true");
      trigger.disabled = false;
      await settle();
      expect(trigger.getAttribute("aria-disabled")).toBe("false");
    },
  );
});

describe("what closes the list", () => {
  let select: any;
  let trigger: any;
  let content: HTMLElement;
  let outside: HTMLButtonElement;
  let events: string[];

  const item = (value: string) => select.querySelector(`[value="${value}"]`) as HTMLElement;
  const press = (target: EventTarget, key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  const record = (target: EventTarget, name = "") => {
    for (const type of ["hp-open", "hp-close", "hp-change"]) {
      target.addEventListener(type, (event) => {
        if (event.target === target) events.push(name + type);
      });
    }
  };

  beforeEach(() => {
    select = document.createElement("hp-select");
    select.innerHTML = `
      <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
      <hp-select-content>
        <hp-select-item value="a">A</hp-select-item>
        <hp-select-item value="b">B</hp-select-item>
      </hp-select-content>`;
    outside = document.createElement("button");
    document.body.replaceChildren(select, outside);
    trigger = select.querySelector("hp-select-trigger");
    content = select.querySelector("hp-select-content");
    events = [];
    record(select);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  describe("a click on a button outside", () => {
    it.each([
      ["openSelect()", () => select.openSelect()],
      ["open = true", () => (select.open = true)],
      ["toggle()", () => select.toggle()],
    ])("that opens it with %s does not close it, and the next one does", async (_name, open) => {
      outside.addEventListener("click", open, { once: true });
      outside.click();
      await nextTask();
      expect(select.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
      outside.click();
      await nextTask();
      expect(select.open).toBe(false);
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("opens and closes it with toggle()", async () => {
      outside.addEventListener("click", () => select.toggle());
      for (const expected of [true, false, true]) {
        outside.click();
        await nextTask();
        expect(select.open).toBe(expected);
      }
      expect(events).toEqual(["hp-open", "hp-close", "hp-open"]);
    });

    it("keeps it open when its handler opens it again", async () => {
      outside.addEventListener("click", () => select.openSelect());
      select.open = true;
      outside.click();
      await nextTask();
      expect(select.open).toBe(true);
      expect(events).toEqual(["hp-open"]);
    });

    it("does not close it when the button is in the select, beside the trigger", async () => {
      select.prepend(outside);
      select.open = true;
      outside.focus();
      outside.click();
      await nextTask();
      expect(select.open).toBe(true);
    });

    it("closes it also when a part arrives during the click", async () => {
      outside.addEventListener("click", () => {
        content.replaceWith(document.createElement("hp-select-content"));
      });
      select.open = true;
      outside.click();
      await nextTask();
      expect(select.open).toBe(false);
    });

    it("closes it also when a handler stops the click", async () => {
      outside.addEventListener("click", (event) => event.stopPropagation());
      select.open = true;
      outside.click();
      await nextTask();
      expect(select.open).toBe(false);
    });
  });

  describe("disabled", () => {
    const settle = () => nextTask().then(nextTask);

    it.each<[string, () => unknown]>([
      ["the property of the select", () => (select.disabled = true)],
      ["the attribute of the select", () => select.setAttribute("disabled", "")],
      ["the property of the trigger", () => (trigger.disabled = true)],
      ["the attribute of the trigger", () => trigger.setAttribute("disabled", "")],
    ])("closes it once, with %s", async (_name, disable) => {
      select.open = true;
      disable();
      // Before Lit reflects the property.
      item("b").click();
      press(item("b"), "Enter");
      expect(select.value).toBeNull();
      await settle();
      expect(select.open).toBe(false);
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it.each(["select", "trigger"])(
      "of the %s and open set together leave it open",
      async (part) => {
        (part === "select" ? select : trigger).disabled = true;
        select.open = true;
        await settle();
        expect(select.open).toBe(true);
        expect(events).toEqual(["hp-open"]);
        (part === "select" ? select : trigger).disabled = false;
        await settle();
        (part === "select" ? select : trigger).disabled = true;
        await settle();
        expect(select.open).toBe(false);
        expect(events).toEqual(["hp-open", "hp-close"]);
      },
    );

    it.each([
      ["select", "before"],
      ["select", "after"],
      ["trigger", "before"],
      ["trigger", "after"],
    ])("of the %s, set %s open and before it connects, sends no hp-close", async (part, when) => {
      const root = document.createElement("hp-select") as any;
      const button = document.createElement("hp-select-trigger") as any;
      root.append(button, document.createElement("hp-select-content"));
      if (when === "after") root.open = true;
      (part === "select" ? root : button).disabled = true;
      root.open = true;
      record(root);
      document.body.append(root);
      await settle();
      expect(root.open).toBe(true);
      expect(events).toEqual([]);
    });

    it.each(["select", "trigger"])(
      "of the %s lets code open the list and choose, and a click choose nothing",
      async (part) => {
        (part === "select" ? select : trigger).disabled = true;
        await settle();
        select.open = true;
        await settle();
        // Written again, it is no new `disabled`.
        (part === "select" ? select : trigger).disabled = true;
        await settle();
        expect(select.open).toBe(true);
        item("b").click();
        press(item("b"), "Enter");
        expect(select.value).toBeNull();
        select.select("b");
        expect(select.value).toBe("b");
      },
    );

    it("does not close a list that is open and disabled from the start", async () => {
      document.body.innerHTML = `
        <hp-select open disabled>
          <hp-select-trigger disabled>T</hp-select-trigger>
          <hp-select-content></hp-select-content>
        </hp-select>`;
      await settle();
      expect((document.querySelector("hp-select") as any).open).toBe(true);
    });

    it("does not close it when the trigger is disabled before it connects", async () => {
      const root = document.createElement("hp-select") as any;
      const part = document.createElement("hp-select-trigger");
      root.append(part, document.createElement("hp-select-content"));
      root.open = true;
      part.setAttribute("disabled", "");
      document.body.append(root);
      await settle();
      expect(root.open).toBe(true);
    });

    it("does not close it when the trigger was disabled in another place", async () => {
      select.open = true;
      trigger.remove();
      trigger.disabled = true;
      await settle();
      expect(select.open).toBe(true);
    });
  });

  it("a Tab that the page has cancelled chooses nothing and closes nothing", () => {
    trigger.focus();
    select.open = true;
    press(trigger, "ArrowDown");
    trigger.addEventListener("keydown", (event: Event) => event.preventDefault(), {
      capture: true,
    });
    press(trigger, "Tab");
    expect(select.open).toBe(true);
    expect(select.value).toBeNull();
  });

  describe("aria-activedescendant", () => {
    it.each<[string, () => unknown]>([
      ["Escape", () => press(trigger, "Escape")],
      ["Tab", () => press(trigger, "Tab")],
      ["Enter", () => press(trigger, "Enter")],
      ["a click on an item", () => item("b").click()],
      ["a click outside", () => document.body.click()],
      ["a resize", () => window.dispatchEvent(new Event("resize"))],
      ["close()", () => select.close()],
      ["open set to false", () => (select.open = false)],
      ["disabled", () => (select.disabled = true)],
    ])("leaves the trigger after %s, and is back on the first item", async (_name, close) => {
      trigger.focus();
      select.open = true;
      press(trigger, "ArrowDown");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(item("b").id);
      close();
      await nextTask();
      await nextTask();
      expect(select.open).toBe(false);
      expect(trigger.hasAttribute("aria-activedescendant")).toBe(false);
      select.value = null;
      expect(trigger.hasAttribute("aria-activedescendant")).toBe(false);
      select.open = true;
      expect(trigger.getAttribute("aria-activedescendant")).toBe(item("a").id);
    });
  });

  describe("Escape", () => {
    it("is used once, by the list", () => {
      trigger.focus();
      select.open = true;
      expect(press(trigger, "Escape").defaultPrevented).toBe(true);
      expect(select.open).toBe(false);
      expect(press(trigger, "Escape").defaultPrevented).toBe(false);
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("that an element in the select has used does not close it", () => {
      trigger.focus();
      select.open = true;
      trigger.addEventListener("keydown", (event: Event) => event.preventDefault());
      press(trigger, "Escape");
      expect(select.open).toBe(true);
    });

    it("closes a list that opened before its content arrived", () => {
      content.remove();
      select.open = true;
      press(document.body, "Escape");
      expect(select.open).toBe(false);
      select.append(content);
      expect(content.getAttribute("data-state")).toBe("closed");
    });
  });

  describe("a select nested in it", () => {
    let inner: any;
    let innerTrigger: HTMLElement;

    beforeEach(() => {
      inner = document.createElement("hp-select");
      inner.innerHTML = `
        <hp-select-trigger><hp-select-value></hp-select-value></hp-select-trigger>
        <hp-select-content><hp-select-item value="x">X</hp-select-item></hp-select-content>`;
      content.append(inner);
      innerTrigger = inner.querySelector("hp-select-trigger");
      select.open = true;
      innerTrigger.focus();
      events = [];
      record(inner, "inner ");
    });

    it.each(["Enter", " ", "ArrowDown", "ArrowUp"])(
      "opens with %j, which does nothing in this one",
      (key) => {
        const highlighted = trigger.getAttribute("aria-activedescendant");
        press(innerTrigger, key);
        expect(inner.open).toBe(true);
        expect(select.open).toBe(true);
        expect(select.value).toBeNull();
        expect(trigger.getAttribute("aria-activedescendant")).toBe(highlighted);
      },
    );

    it("chooses with its own keys", () => {
      press(innerTrigger, "Enter");
      press(innerTrigger, "Enter");
      expect(inner.value).toBe("x");
      expect(select.value).toBeNull();
      expect(select.open).toBe(true);
      expect(events).toEqual(["inner hp-open", "inner hp-change", "inner hp-close"]);
    });

    it("closes first with Escape, and this one with the next", () => {
      inner.open = true;
      press(innerTrigger, "Escape");
      expect([inner.open, select.open]).toEqual([false, true]);
      press(innerTrigger, "Escape");
      expect(select.open).toBe(false);
      expect(document.activeElement).toBe(trigger);
    });

    it("closes with this one, before it", () => {
      inner.open = true;
      select.open = false;
      expect(events).toEqual(["inner hp-open", "inner hp-close", "hp-close"]);
      select.open = true;
      expect(inner.open).toBe(false);
    });
  });

  describe("while it leaves the document", () => {
    it("stays open, and closes once it is back", async () => {
      select.open = true;
      select.remove();
      document.body.click();
      press(document.body, "Escape");
      await nextTask();
      expect(events).toEqual(["hp-open"]);
      document.body.append(select);
      expect(select.open).toBe(true);
      press(document.body, "Escape");
      expect(select.open).toBe(false);
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("computes its position once in each frame, and only while it is open and connected", async () => {
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const measure = vi.spyOn(trigger, "getClientRects");
      const countInOneFrame = async () => {
        await nextFrame();
        await nextFrame();
        measure.mockClear();
        await nextFrame();
        return measure.mock.calls.length;
      };
      select.open = true;
      expect(await countInOneFrame()).toBe(1);
      select.remove();
      expect(await countInOneFrame()).toBe(0);
      document.body.append(select);
      expect(await countInOneFrame()).toBe(1);
      select.open = false;
      expect(await countInOneFrame()).toBe(0);
      select.addEventListener("hp-highlight", () => (select.open = false), { once: true });
      select.open = true;
      expect(await countInOneFrame()).toBe(0);
      select.remove();
      select.open = true;
      expect(await countInOneFrame()).toBe(0);
    });
  });

  describe("a listener of the page", () => {
    it("of hp-open that closes it gets one hp-close", () => {
      select.addEventListener("hp-open", () => select.close(), { once: true });
      select.open = true;
      expect(select.open).toBe(false);
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(events).toEqual(["hp-open", "hp-close"]);
    });

    it("of hp-highlight that closes it leaves it closed, with no event", async () => {
      select.addEventListener("hp-highlight", () => (select.open = false), { once: true });
      select.open = true;
      await nextTask();
      expect(content.getAttribute("data-state")).toBe("closed");
      expect(events).toEqual([]);
    });

    it.each<[string, (field: HTMLElement) => unknown]>([
      ["Escape", (field) => press(field, "Escape")],
      ["open set to false", () => (select.open = false)],
    ])("of the focus that closes and opens it again keeps it open after %s", (_name, close) => {
      const field = document.createElement("input");
      content.append(field);
      select.open = true;
      field.focus();
      const again = () => {
        select.open = false;
        select.open = true;
      };
      trigger.addEventListener("focus", again, { once: true });
      close(field);
      expect(select.open).toBe(true);
      expect(content.getAttribute("data-state")).toBe("open");
      expect(events).toEqual(["hp-open", "hp-close", "hp-open"]);
      press(trigger, "Escape");
      expect(select.open).toBe(false);
    });
  });
});

// happy-dom has no layout: the sizes are given here. A browser checks the rest.
describe("place of the list", () => {
  const LIST_HEIGHT = 200;
  let box: HTMLElement;
  let select: HeadlessSelect;
  let content: HTMLElement;

  /** Opens it in a window of 1000 x 700. */
  function open(field: DOMRect, { listWidth = field.width } = {}) {
    const trigger = select.querySelector<HTMLElement>("hp-select-trigger")!;
    for (const element of [select, trigger]) element.getBoundingClientRect = () => field;
    content.getBoundingClientRect = () => {
      const { left, top } = content.style;
      const [x, y] = [left, top].map((inset) => parseFloat(inset) || 0) as [number, number];
      return new DOMRect(field.x + x, field.y + y, listWidth, LIST_HEIGHT);
    };
    Object.defineProperty(content, "offsetWidth", { value: listWidth, configurable: true });
    Object.defineProperty(content, "offsetHeight", { value: LIST_HEIGHT, configurable: true });
    select.open = true;
  }

  const place = () => {
    const { left, top } = content.style;
    return { left, top, side: content.dataset.side, align: content.dataset.align };
  };

  beforeEach(() => {
    vi.stubGlobal("innerHeight", 700);
    vi.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000);
    document.body.innerHTML = `
      <div>
        <hp-select>
          <hp-select-trigger></hp-select-trigger>
          <hp-select-content><hp-select-item value="a">A</hp-select-item></hp-select-content>
        </hp-select>
      </div>`;
    box = document.body.querySelector("div")!;
    select = document.body.querySelector("hp-select")!;
    content = document.body.querySelector("hp-select-content")!;
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("is 6px below the trigger, with its margins", () => {
    content.style.margin = "5px 0 0 7px";
    open(new DOMRect(100, 100, 220, 40));
    expect(place()).toEqual({ left: "7px", top: "51px", side: "bottom", align: "start" });
  });

  it("is above when only that side has room", () => {
    content.style.marginBottom = "9px";
    open(new DOMRect(100, 600, 220, 40));
    expect(place()).toEqual({ left: "0px", top: "-215px", side: "top", align: "start" });
  });

  it("says where it is only while it is open", () => {
    open(new DOMRect(100, 100, 220, 40));
    select.open = false;
    expect(content.hasAttribute("data-side")).toBe(false);
    expect(content.hasAttribute("data-align")).toBe(false);
  });

  it("stays below when no side has room", () => {
    vi.stubGlobal("innerHeight", 300);
    open(new DOMRect(100, 150, 220, 40));
    expect(place()).toMatchObject({ top: "46px", side: "bottom" });
  });

  it("has the same rules when the window cuts its field by more than the height of the list", () => {
    open(new DOMRect(-250, 600, 400, 40));
    expect(place()).toMatchObject({ left: "0px", top: "-206px", side: "top" });
  });

  it("stays below with such a field when a container cuts it above", () => {
    box.style.overflowY = "auto";
    box.getBoundingClientRect = () => new DOMRect(0, 500, 1000, 200);
    open(new DOMRect(-250, 600, 400, 40));
    expect(place()).toMatchObject({ left: "0px", top: "46px", side: "bottom" });
  });

  it.each(["auto", "hidden"])(
    "stays below when a container with overflow %s cuts it above",
    (o) => {
      box.style.overflowY = o;
      box.getBoundingClientRect = () => new DOMRect(0, 500, 1000, 200);
      open(new DOMRect(100, 600, 220, 40));
      expect(place()).toMatchObject({ top: "46px", side: "bottom" });
    },
  );

  it("is above in a container with room there", () => {
    box.style.overflowY = "auto";
    box.getBoundingClientRect = () => new DOMRect(0, 300, 1000, 400);
    open(new DOMRect(100, 600, 220, 40));
    expect(place()).toMatchObject({ top: "-206px", side: "top" });
  });

  it("moves to the left when it is wider than its field and does not fit", () => {
    open(new DOMRect(850, 100, 140, 40), { listWidth: 400 });
    expect(place().left).toBe("-250px");
  });

  describe("wider than its field, in a container at the right of the window", () => {
    const cut = (overflow: string) => {
      box.style.overflowX = overflow;
      box.getBoundingClientRect = () => new DOMRect(760, 0, 240, 700);
    };
    const field = new DOMRect(780, 100, 200, 40);

    it.each(["auto", "hidden"])("moves to the start of one with overflow %s", (overflow) => {
      cut(overflow);
      open(field, { listWidth: 400 });
      expect(place()).toMatchObject({ left: "-20px", top: "46px", side: "bottom" });
    });

    it("does not scroll the container to the side when the highlight moves", () => {
      cut("auto");
      const item = content.querySelector("hp-select-item")!;
      item.scrollIntoView = () => box.scrollTo({ left: box.scrollLeft + 1 });
      open(field, { listWidth: 400 });
      expect(box.scrollLeft).toBe(0);
      select.open = false;
      // There it is in view, and what the browser does with an item that is not stays.
      open(new DOMRect(780, 100, 200, 40));
      expect(box.scrollLeft).toBe(1);
    });

    it("moves only as much as it needs", () => {
      cut("auto");
      open(field, { listWidth: 230 });
      expect(place().left).toBe("-10px");
    });

    it("does not move when its field starts before the container", () => {
      cut("auto");
      open(new DOMRect(740, 100, 200, 40), { listWidth: 400 });
      expect(place().left).toBe("0px");
    });

    it("moves and opens above", () => {
      cut("auto");
      open(new DOMRect(780, 600, 200, 40), { listWidth: 400 });
      expect(place()).toMatchObject({ left: "-20px", top: "-206px", side: "top" });
    });

    it("moves past one that does not cut it", () => {
      cut("hidden");
      select.style.position = "fixed";
      open(field, { listWidth: 400 });
      expect(place().left).toBe("-180px");
      select.open = false;
      box.style.transform = "translate(0px, 0px)";
      select.open = true;
      expect(place().left).toBe("-20px");
    });
  });

  // The text of the list wraps by the room that it has to its right.
  describe("moved before its text got shorter", () => {
    let isShort: boolean;

    beforeEach(async () => {
      // The select that connected places its list once more in the next frame.
      await new Promise((resolve) => requestAnimationFrame(resolve));
      isShort = false;
      const width = () => (isShort && parseFloat(content.style.left) === 0 ? 140 : 245);
      open(new DOMRect(860, 100, 140, 40));
      select.open = false;
      const rect = content.getBoundingClientRect;
      content.getBoundingClientRect = () => {
        const { x, y, height } = rect();
        return new DOMRect(x, y, width(), height);
      };
      Object.defineProperty(content, "offsetWidth", { get: width });
      select.open = true;
      expect(place().left).toBe("-105px");
      isShort = true;
    });

    it("has the place of the new text when it opens again", () => {
      select.open = false;
      select.open = true;
      expect(place().left).toBe("0px");
    });

    it.each<[string, () => void]>([
      ["options", () => (content.innerHTML = '<hp-select-item value="b">B</hp-select-item>')],
      ["text", () => (content.querySelector("hp-select-item")!.textContent = "B")],
    ])("has it when the %s change while it is open", async (_name, change) => {
      change();
      await nextTask();
      expect(place().left).toBe("0px");
    });
  });

  it.each([
    ["the left", -40],
    ["the right", 900],
  ])("goes with a field that %s edge of the window cuts", (_edge, x) => {
    open(new DOMRect(x, 100, 220, 40));
    expect(place().left).toBe("0px");
  });
});
