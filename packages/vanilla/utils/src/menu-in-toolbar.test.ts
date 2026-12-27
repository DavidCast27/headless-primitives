/// <reference types="vite/client" />
import { afterEach, describe, expect, it } from "vitest";

const loaders = import.meta.glob<unknown>("../../*/src/index.ts");
for (const path of Object.keys(loaders)) if (!path.includes("/utils/")) await loaders[path]();

// hp-toolbar has the trigger and the items of the menu as its own items, and moves
// focus between them with the arrow keys, Home and End.
describe("hp-dropdown-menu inside hp-toolbar", () => {
  let selected: string[];

  async function mount(orientation: string) {
    // Connected with its parts inside, as a page that is parsed after the components
    // are defined has them.
    const toolbar = document.createElement("hp-toolbar");
    toolbar.setAttribute("orientation", orientation);
    toolbar.innerHTML = `
        <button id="a">A</button>
        <hp-dropdown-menu>
          <hp-dropdown-menu-trigger>Menu</hp-dropdown-menu-trigger>
          <hp-dropdown-menu-content>
            <hp-dropdown-menu-item value="x">X</hp-dropdown-menu-item>
            <hp-dropdown-menu-item value="y">Y</hp-dropdown-menu-item>
            <hp-dropdown-menu-item value="z">Z</hp-dropdown-menu-item>
          </hp-dropdown-menu-content>
        </hp-dropdown-menu>
        <button id="b">B</button>`;
    document.body.append(toolbar);
    await new Promise(requestAnimationFrame);
    selected = [];
    document.addEventListener("hp-select", onSelect);
    const trigger = document.querySelector<HTMLElement>("hp-dropdown-menu-trigger")!;
    trigger.focus();
    return trigger;
  }

  const onSelect = (e: Event) => selected.push((e as CustomEvent).detail.value);
  const menu = () => document.querySelector<HTMLElement & { open: boolean }>("hp-dropdown-menu")!;
  const item = (value: string) => document.querySelector<HTMLElement>(`[value="${value}"]`)!;
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  const highlighted = (trigger: HTMLElement) =>
    document
      .getElementById(trigger.getAttribute("aria-activedescendant") ?? "")
      ?.getAttribute("value");

  afterEach(() => {
    document.removeEventListener("hp-select", onSelect);
    document.body.innerHTML = "";
  });

  it.each([
    ["vertical", "ArrowDown", "ArrowUp"],
    ["horizontal", "ArrowRight", "ArrowLeft"],
  ])(
    "leaves the keys of the open menu to the menu in a %s toolbar",
    async (orientation, next, previous) => {
      const trigger = await mount(orientation);
      press("Enter");
      expect(menu().open).toBe(true);

      press(next);
      expect(highlighted(trigger)).toBe("y");
      expect(document.activeElement).toBe(trigger);

      press(next);
      expect(highlighted(trigger)).toBe("z");
      press(previous);
      expect(highlighted(trigger)).toBe("y");
      press("End");
      expect(highlighted(trigger)).toBe("z");
      press("Home");
      expect(highlighted(trigger)).toBe("x");
      expect(document.activeElement).toBe(trigger);

      press(next);
      press("Enter");
      expect(selected).toEqual(["y"]);
      expect(menu().open).toBe(false);
      expect(document.activeElement).toBe(trigger);
    },
  );

  it("still moves between the items of the toolbar while the menu is closed", async () => {
    const trigger = await mount("horizontal");

    press("ArrowLeft");
    expect(document.activeElement).toBe(document.getElementById("a"));
    press("ArrowRight");
    expect(document.activeElement).toBe(trigger);
    press("End");
    expect(document.activeElement).toBe(document.getElementById("b"));
    expect(menu().open).toBe(false);
  });

  it("still moves focus into the menu that an arrow key of the toolbar opens", async () => {
    const trigger = await mount("vertical");

    press("ArrowDown");
    expect(menu().open).toBe(true);
    expect(highlighted(trigger)).toBe("x");
    expect(document.activeElement).toBe(item("x"));

    press("ArrowDown");
    expect(highlighted(trigger)).toBe("y");
    expect(document.activeElement).toBe(item("y"));

    press("Enter");
    expect(selected).toEqual(["y"]);
  });
});
