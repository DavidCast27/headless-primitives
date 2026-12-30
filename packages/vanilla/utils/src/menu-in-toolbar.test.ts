/// <reference types="vite/client" />
import { afterEach, describe, expect, it, vi } from "vitest";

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
  afterEach(() => {
    document.removeEventListener("hp-select", onSelect);
    document.body.innerHTML = "";
  });

  it.each(["vertical", "horizontal"])(
    "leaves the keys of the open menu to the menu in a %s toolbar",
    async (orientation) => {
      const trigger = await mount(orientation);
      press("Enter");
      expect(menu().open).toBe(true);
      expect(document.activeElement).toBe(item("x"));

      const moves = [
        ["ArrowDown", "y"],
        ["ArrowDown", "z"],
        ["ArrowUp", "y"],
        // Left and right are for submenus: here they do nothing.
        ["ArrowRight", "y"],
        ["ArrowLeft", "y"],
        ["End", "z"],
        ["Home", "x"],
        ["ArrowDown", "y"],
      ];
      for (const [key, value] of moves) {
        press(key);
        expect(document.activeElement, key).toBe(item(value));
      }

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

  // The toolbar must not move focus from the trigger with the key that opened the menu.
  it.each([
    ["ArrowDown", "x"],
    ["ArrowUp", "z"],
  ])("opens the menu of a vertical toolbar with %s", async (key, value) => {
    await mount("vertical");

    press(key);
    expect(menu().open).toBe(true);
    expect(document.activeElement).toBe(item(value));

    press("Enter");
    expect(selected).toEqual([value]);
  });

  describe("tab stop after the menu closes", () => {
    const pressOn = (target: Element) =>
      target.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, composed: true }));

    it.each<[string, () => void]>([
      ["Escape", () => press("Escape")],
      ["Tab", () => press("Tab")],
      ["Enter on an item", () => press("Enter")],
      ["a click on an item", () => item("y").click()],
      ["a press outside", () => pressOn(document.body)],
      ["a resize", () => window.dispatchEvent(new Event("resize"))],
      ["open set to false", () => void (menu().open = false)],
    ])("is on the trigger with %s", async (_, close) => {
      const trigger = await mount("horizontal");
      press("Enter");
      press("ArrowDown");
      close();
      expect(menu().open).toBe(false);

      // The toolbar checks its tab stop once per frame.
      await vi.waitFor(() =>
        expect([...document.querySelectorAll('hp-toolbar [tabindex="0"]')]).toEqual([trigger]),
      );
    });
  });
});
